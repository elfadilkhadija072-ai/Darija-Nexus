import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.clients.qdrant import get_qdrant_client


def main() -> None:
    """Connect to Qdrant and print the number of collections."""
    client = get_qdrant_client()
    response = client.get_collections()
    print(f"Connected to Qdrant. Number of collections: {len(response.collections)}")


if __name__ == "__main__":
    main()
