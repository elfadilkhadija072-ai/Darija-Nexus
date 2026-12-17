import argparse
import csv
import math
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from rank_bm25 import BM25Okapi

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.ingest_all import load_knowledge_base
from scripts.split_dataset import load_queries
from src.embeddings.embedder import Embedder
from src.preprocessing.cleaner import clean_text
from src.schemas import KnowledgeEntry, UserQuery

DEFAULT_KB_PATH = PROJECT_ROOT / "data" / "raw" / "knowledge_base.sample.json"
DEFAULT_TEST_PATH = PROJECT_ROOT / "data" / "processed" / "test.jsonl"
DEFAULT_OUTPUT_CSV = PROJECT_ROOT / "benchmarks" / "results" / "quality.csv"

DEFAULT_DENSE_MODELS = [
    "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
    "intfloat/multilingual-e5-small",
]


def compute_metrics(ranked_problem_ids: list[str], target_problem_id: str) -> dict[str, float]:
    """Compute Recall@1/5/10, MRR, and nDCG@10 for a single query."""
    rank: int | None = None
    for idx, pid in enumerate(ranked_problem_ids, start=1):
        if pid == target_problem_id:
            rank = idx
            break

    r1 = 1.0 if rank is not None and rank <= 1 else 0.0
    r5 = 1.0 if rank is not None and rank <= 5 else 0.0
    r10 = 1.0 if rank is not None and rank <= 10 else 0.0
    mrr = (1.0 / rank) if rank is not None else 0.0
    ndcg10 = (1.0 / math.log2(rank + 1)) if (rank is not None and rank <= 10) else 0.0
    return {
        "recall_at_1": r1,
        "recall_at_5": r5,
        "recall_at_10": r10,
        "mrr": mrr,
        "ndcg_at_10": ndcg10,
    }


def aggregate_metrics(
    per_query: list[tuple[UserQuery, dict[str, float]]],
    model_label: str,
) -> list[dict[str, object]]:
    """Aggregate metrics overall ('all') and per script (latin/arabic/mixed)."""
    groups: dict[str, list[dict[str, float]]] = defaultdict(list)
    for q, m in per_query:
        groups["all"].append(m)
        groups[q.script].append(m)

    rows: list[dict[str, object]] = []
    for script_key in ("all", "latin", "arabic", "mixed"):
        items = groups.get(script_key, [])
        if not items:
            continue
        n = len(items)
        rows.append(
            {
                "model": model_label,
                "script": script_key,
                "num_queries": n,
                "recall_at_1": round(sum(x["recall_at_1"] for x in items) / n, 4),
                "recall_at_5": round(sum(x["recall_at_5"] for x in items) / n, 4),
                "recall_at_10": round(sum(x["recall_at_10"] for x in items) / n, 4),
                "mrr": round(sum(x["mrr"] for x in items) / n, 4),
                "ndcg_at_10": round(sum(x["ndcg_at_10"] for x in items) / n, 4),
            }
        )
    return rows


def evaluate_bm25(
    kb_entries: list[KnowledgeEntry],
    test_queries: list[UserQuery],
) -> list[dict[str, object]]:
    """Evaluate BM25 lexical baseline on test queries."""
    corpus_tokens = [clean_text(e.problem_fr).split() for e in kb_entries]
    kb_pids = [e.problem_id for e in kb_entries]
    bm25 = BM25Okapi(corpus_tokens)

    per_query: list[tuple[UserQuery, dict[str, float]]] = []
    for q in test_queries:
        scores = bm25.get_scores(clean_text(q.query).split())
        order = np.argsort(scores)[::-1]
        ranked_pids = [kb_pids[int(i)] for i in order]
        per_query.append((q, compute_metrics(ranked_pids, q.problem_id)))
    return aggregate_metrics(per_query, model_label="bm25")


def evaluate_dense(
    model_name_or_path: str,
    kb_entries: list[KnowledgeEntry],
    test_queries: list[UserQuery],
    model_label: str | None = None,
) -> list[dict[str, object]]:
    """Evaluate a SentenceTransformer dense model using cosine similarity."""
    embedder = Embedder(model_name=model_name_or_path)
    is_e5 = "e5" in model_name_or_path.lower()

    passage_texts = [
        f"passage: {clean_text(e.problem_fr)}" if is_e5 else clean_text(e.problem_fr)
        for e in kb_entries
    ]
    query_texts = [
        f"query: {clean_text(q.query)}" if is_e5 else clean_text(q.query)
        for q in test_queries
    ]

    kb_vecs = np.array(embedder.embed(passage_texts), dtype=np.float32)
    q_vecs = np.array(embedder.embed(query_texts), dtype=np.float32)
    kb_pids = [e.problem_id for e in kb_entries]

    # Vectors are L2-normalized, so dot product == cosine similarity
    sim_matrix = q_vecs @ kb_vecs.T

    per_query: list[tuple[UserQuery, dict[str, float]]] = []
    for idx, q in enumerate(test_queries):
        order = np.argsort(sim_matrix[idx])[::-1]
        ranked_pids = [kb_pids[int(i)] for i in order]
        per_query.append((q, compute_metrics(ranked_pids, q.problem_id)))

    label = model_label or model_name_or_path
    return aggregate_metrics(per_query, model_label=label)


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate retrieval quality on TEST queries.")
    parser.add_argument("--kb", type=Path, default=DEFAULT_KB_PATH)
    parser.add_argument("--test", type=Path, default=DEFAULT_TEST_PATH)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_CSV)
    parser.add_argument(
        "--extra-model",
        type=str,
        default=None,
        help="Optional extra local/HF model path (e.g. models/finetuned) to include.",
    )
    args = parser.parse_args()

    kb_entries = load_knowledge_base(args.kb)
    test_queries = load_queries(args.test)

    if len(test_queries) < 30:
        print(
            f"WARNING: Test set has only {len(test_queries)} queries (< 30). "
            "Metrics have high variance and are indicative only."
        )

    all_rows: list[dict[str, object]] = []
    all_rows.extend(evaluate_bm25(kb_entries, test_queries))

    for model_name in DEFAULT_DENSE_MODELS:
        all_rows.extend(evaluate_dense(model_name, kb_entries, test_queries))

    if args.extra_model:
        all_rows.extend(
            evaluate_dense(args.extra_model, kb_entries, test_queries, model_label=args.extra_model)
        )

    args.output.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "model",
        "script",
        "num_queries",
        "recall_at_1",
        "recall_at_5",
        "recall_at_10",
        "mrr",
        "ndcg_at_10",
    ]
    with args.output.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(all_rows)

    print(f"Wrote {len(all_rows)} rows to {args.output}")
    print(f"{'Model':<58} | {'Script':<6} | {'N':<2} | {'R@1':<6} | {'R@5':<6} | {'MRR':<6} | {'nDCG@10':<7}")
    print("-" * 105)
    for r in all_rows:
        print(
            f"{str(r['model']):<58} | {str(r['script']):<6} | {int(r['num_queries']):<2} | "
            f"{float(r['recall_at_1']):<6.4f} | {float(r['recall_at_5']):<6.4f} | "
            f"{float(r['mrr']):<6.4f} | {float(r['ndcg_at_10']):<7.4f}"
        )


if __name__ == "__main__":
    main()
