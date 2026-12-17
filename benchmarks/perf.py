import argparse
import csv
import sys
import time
import uuid
from pathlib import Path

import numpy as np
from qdrant_client import models

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.split_dataset import load_queries
from src.clients.qdrant import get_qdrant_client
from src.config.settings import get_settings
from src.embeddings.embedder import get_embedder
from src.ingestion.doda_loader import load_doda
from src.preprocessing.cleaner import clean_text

DEFAULT_DODA_DIR = PROJECT_ROOT / "data" / "raw" / "doda"
DEFAULT_TEST_PATH = PROJECT_ROOT / "data" / "processed" / "test.jsonl"
DEFAULT_OUTPUT_CSV = PROJECT_ROOT / "benchmarks" / "results" / "perf.csv"


def _percentile(values: list[float], p: float) -> float:
    return float(np.percentile(np.array(values, dtype=np.float64), p))


def _benchmark_scale(
    n_points: int,
    quantized: bool,
    base_vectors: list[list[float]],
    query_vectors: list[list[float]],
    vector_size: int,
    batch_size: int = 256,
) -> tuple[dict[str, object], list[list[str]]]:
    """Index n_points into a temporary Qdrant collection, measure latency, and clean up."""
    client = get_qdrant_client()
    suffix = "int8" if quantized else "fp32"
    temp_name = f"tmp_perf_{n_points}_{suffix}_{uuid.uuid4().hex[:6]}"

    quant_config = (
        models.ScalarQuantization(
            scalar=models.ScalarQuantizationConfig(
                type=models.ScalarType.INT8,
                always_ram=True,
            )
        )
        if quantized
        else None
    )

    top5_ids_per_query: list[list[str]] = []
    try:
        client.create_collection(
            collection_name=temp_name,
            vectors_config=models.VectorParams(
                size=vector_size,
                distance=models.Distance.COSINE,
            ),
            quantization_config=quant_config,
        )

        t0 = time.perf_counter()
        n_base = len(base_vectors)
        for start in range(0, n_points, batch_size):
            end = min(start + batch_size, n_points)
            points = [
                models.PointStruct(
                    id=idx + 1,
                    vector=base_vectors[idx % n_base],
                    payload={"idx": idx},
                )
                for idx in range(start, end)
            ]
            client.upsert(collection_name=temp_name, points=points, wait=True)
        indexing_s = round(time.perf_counter() - t0, 3)

        latencies_ms: list[float] = []
        for qv in query_vectors:
            qt0 = time.perf_counter()
            res = client.query_points(
                collection_name=temp_name,
                query=qv,
                limit=5,
                with_payload=False,
            )
            latencies_ms.append((time.perf_counter() - qt0) * 1000.0)
            top5_ids_per_query.append([str(p.id) for p in res.points])

        bytes_per_dim = 1 if quantized else 4
        est_vector_ram_mb = round((n_points * vector_size * bytes_per_dim) / (1024 * 1024), 3)

        row: dict[str, object] = {
            "num_points": n_points,
            "quantization": "int8_always_ram" if quantized else "none_fp32",
            "indexing_s": indexing_s,
            "p50_ms": round(_percentile(latencies_ms, 50), 2),
            "p95_ms": round(_percentile(latencies_ms, 95), 2),
            "est_vector_ram_mb": est_vector_ram_mb,
            "recall_at_5_vs_fp32": 1.0,
        }
        return row, top5_ids_per_query
    finally:
        if client.collection_exists(temp_name):
            client.delete_collection(temp_name)


def main() -> None:
    parser = argparse.ArgumentParser(description="Benchmark Qdrant indexing, latency, and int8 quantization.")
    parser.add_argument(
        "--scales",
        type=int,
        nargs="+",
        default=[1000, 10000],
        help="Point counts to benchmark (e.g. 1000 10000 100000).",
    )
    parser.add_argument("--embed-pool", type=int, default=1000, help="Unique DODa sentences to embed.")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_CSV)
    args = parser.parse_args()

    settings = get_settings()
    embedder = get_embedder(settings.EMBEDDING_MODEL)
    vector_size = embedder.vector_size

    doda_entries = load_doda(DEFAULT_DODA_DIR)
    sentences = [
        clean_text(e.darija_latin)
        for e in doda_entries
        if e.file_name.startswith("sentences/") and e.darija_latin
    ][: args.embed_pool]
    if not sentences:
        raise RuntimeError("No DODa sentences found for distractor benchmark.")

    print(f"Embedding {len(sentences)} DODa distractor sentences (dim={vector_size})...")
    base_vectors = embedder.embed(sentences)

    test_queries = load_queries(DEFAULT_TEST_PATH)
    query_texts = [clean_text(q.query) for q in test_queries] * 5  # repeat for stable p50/p95
    query_vectors = embedder.embed(query_texts[:30])

    rows: list[dict[str, object]] = []
    for scale in args.scales:
        fp32_row, fp32_top5 = _benchmark_scale(
            n_points=scale,
            quantized=False,
            base_vectors=base_vectors,
            query_vectors=query_vectors,
            vector_size=vector_size,
        )
        rows.append(fp32_row)

        int8_row, int8_top5 = _benchmark_scale(
            n_points=scale,
            quantized=True,
            base_vectors=base_vectors,
            query_vectors=query_vectors,
            vector_size=vector_size,
        )
        # Measure recall@5 overlap between int8 quantized and fp32 baseline
        overlaps = [
            len(set(a) & set(b)) / max(1, len(a))
            for a, b in zip(fp32_top5, int8_top5)
        ]
        int8_row["recall_at_5_vs_fp32"] = round(sum(overlaps) / len(overlaps), 4)
        rows.append(int8_row)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "num_points",
        "quantization",
        "indexing_s",
        "p50_ms",
        "p95_ms",
        "est_vector_ram_mb",
        "recall_at_5_vs_fp32",
    ]
    with args.output.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f"Wrote {len(rows)} rows to {args.output}")
    for r in rows:
        print(
            f"scale={r['num_points']:<6} | quant={r['quantization']:<16} | "
            f"index={r['indexing_s']}s | p50={r['p50_ms']}ms | p95={r['p95_ms']}ms | "
            f"ram~={r['est_vector_ram_mb']}MB | recall@5={r['recall_at_5_vs_fp32']}"
        )


if __name__ == "__main__":
    main()
