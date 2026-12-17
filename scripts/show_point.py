import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.clients.qdrant import get_qdrant_client
from src.config.settings import get_settings


def main() -> None:
    """Fetch and print one stored point (id, first 5 vector values, payload)."""
    settings = get_settings()
    client = get_qdrant_client(settings)
    records, _ = client.scroll(
        collection_name=settings.COLLECTION_NAME,
        limit=1,
        with_payload=True,
        with_vectors=True,
    )
    if not records:
        print(f"No points found in collection '{settings.COLLECTION_NAME}'.")
        return

    point = records[0]
    vector_preview = list(point.vector[:5]) if point.vector else []
    print(f"Point ID      : {point.id}")
    print(f"Vector (first5): {vector_preview}")
    print(f"Payload       : {point.payload}")


if __name__ == "__main__":
    main()
