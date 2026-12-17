import argparse
import json
import sys
from pathlib import Path

from tqdm import tqdm

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.create_collection import ensure_collection
from scripts.split_dataset import load_queries
from src.clients.qdrant import get_qdrant_client
from src.config.settings import get_settings
from src.embeddings.embedder import get_embedder
from src.ingestion.doda_loader import load_doda
from src.ingestion.indexer import IndexDocument, upsert_documents
from src.preprocessing.cleaner import clean_text
from src.schemas import KnowledgeEntry

DEFAULT_KB_PATH = PROJECT_ROOT / "data" / "raw" / "knowledge_base.sample.json"
DEFAULT_TRAIN_PATH = PROJECT_ROOT / "data" / "processed" / "train.jsonl"
DEFAULT_DODA_DIR = PROJECT_ROOT / "data" / "raw" / "doda"


def load_knowledge_base(kb_path: Path) -> list[KnowledgeEntry]:
    """Load KnowledgeEntry records from a UTF-8 JSON file."""
    with kb_path.open("r", encoding="utf-8") as f:
        raw = json.load(f)
    return [KnowledgeEntry.model_validate(item) for item in raw]


def build_documents(
    kb_entries: list[KnowledgeEntry],
    train_queries_path: Path,
) -> list[IndexDocument]:
    """Convert knowledge entries and train queries into IndexDocument objects."""
    kb_by_id = {entry.problem_id: entry for entry in kb_entries}
    docs: list[IndexDocument] = []

    for entry in kb_entries:
        docs.append(
            IndexDocument(
                text=clean_text(entry.problem_fr),
                solution=entry.solution,
                category=entry.category,
                problem_id=entry.problem_id,
                type="knowledge",
                script="latin",
            )
        )

    if train_queries_path.exists():
        for q in load_queries(train_queries_path):
            kb_entry = kb_by_id.get(q.problem_id)
            docs.append(
                IndexDocument(
                    text=clean_text(q.query),
                    solution=kb_entry.solution if kb_entry else "",
                    category=kb_entry.category if kb_entry else "unknown",
                    problem_id=q.problem_id,
                    type="query",
                    script=q.script,
                )
            )
    return docs


def ingest_doda_distractors(limit: int = 1000) -> int:
    """Ingest DODa sentences into a separate 'doda_distractors' collection."""
    settings = get_settings()
    embedder = get_embedder(settings.EMBEDDING_MODEL)
    client = get_qdrant_client(settings)

    ensure_collection(
        collection_name="doda_distractors",
        vector_size=embedder.vector_size,
        recreate=False,
        create_indexes=False,
    )

    entries = load_doda(DEFAULT_DODA_DIR)
    sentence_entries = [
        e for e in entries if e.file_name.startswith("sentences/") and e.darija_latin
    ][:limit]

    docs = [
        IndexDocument(
            text=clean_text(e.darija_latin),
            solution="",
            category=e.category,
            problem_id=e.id,
            type="query",
            script="latin",
        )
        for e in sentence_entries
    ]

    with tqdm(total=len(docs), desc="Ingesting DODa distractors", unit="doc") as pbar:
        return upsert_documents(
            client=client,
            collection_name="doda_distractors",
            documents=docs,
            embedder=embedder,
            batch_size=settings.INGEST_BATCH_SIZE,
            on_batch=pbar.update,
        )


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest knowledge base and train queries into Qdrant.")
    parser.add_argument("--kb", type=Path, default=DEFAULT_KB_PATH)
    parser.add_argument("--train", type=Path, default=DEFAULT_TRAIN_PATH)
    parser.add_argument(
        "--doda-distractors",
        action="store_true",
        help="Also ingest DODa sentences into a separate 'doda_distractors' collection.",
    )
    parser.add_argument("--distractor-limit", type=int, default=1000)
    args = parser.parse_args()

    settings = get_settings()
    embedder = get_embedder(settings.EMBEDDING_MODEL)
    client = get_qdrant_client(settings)

    kb_entries = load_knowledge_base(args.kb)
    docs = build_documents(kb_entries, args.train)

    with tqdm(total=len(docs), desc=f"Ingesting into {settings.COLLECTION_NAME}", unit="doc") as pbar:
        count = upsert_documents(
            client=client,
            collection_name=settings.COLLECTION_NAME,
            documents=docs,
            embedder=embedder,
            batch_size=settings.INGEST_BATCH_SIZE,
            on_batch=pbar.update,
        )

    total_points = client.count(collection_name=settings.COLLECTION_NAME, exact=True).count
    print(f"Upserted {count} documents. Collection '{settings.COLLECTION_NAME}' now has {total_points} points.")

    if args.doda_distractors:
        dist_count = ingest_doda_distractors(limit=args.distractor_limit)
        print(f"Upserted {dist_count} distractor documents into 'doda_distractors'.")


if __name__ == "__main__":
    main()
