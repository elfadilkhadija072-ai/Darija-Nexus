import argparse
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from qdrant_client import models

from src.clients.qdrant import get_qdrant_client
from src.config.settings import get_settings
from src.embeddings.embedder import get_embedder


def ensure_collection(
    collection_name: str,
    vector_size: int,
    recreate: bool = False,
    create_indexes: bool = True,
) -> None:
    """Create a Qdrant collection with Cosine distance and keyword payload indexes."""
    client = get_qdrant_client()
    exists = client.collection_exists(collection_name)

    if exists and recreate:
        client.delete_collection(collection_name)
        exists = False
        print(f"Deleted existing collection '{collection_name}'.")

    if not exists:
        client.create_collection(
            collection_name=collection_name,
            vectors_config=models.VectorParams(
                size=vector_size,
                distance=models.Distance.COSINE,
            ),
        )
        print(
            f"Created collection '{collection_name}' "
            f"(vector_size={vector_size}, distance=COSINE)."
        )
    else:
        print(f"Collection '{collection_name}' already exists (skipping creation).")

    if create_indexes:
        for field_name in ("category", "script", "type"):
            client.create_payload_index(
                collection_name=collection_name,
                field_name=field_name,
                field_schema=models.PayloadSchemaType.KEYWORD,
            )
        print("Ensured keyword payload indexes on: category, script, type.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Create Qdrant collection for Darija Tech Support.")
    parser.add_argument("--recreate", action="store_true", help="Delete and recreate collection if it exists.")
    args = parser.parse_args()

    settings = get_settings()
    embedder = get_embedder(settings.EMBEDDING_MODEL)
    ensure_collection(
        collection_name=settings.COLLECTION_NAME,
        vector_size=embedder.vector_size,
        recreate=args.recreate,
    )


if __name__ == "__main__":
    main()
