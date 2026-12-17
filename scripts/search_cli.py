import argparse
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.services.search_service import build_default_search_service


def main() -> None:
    parser = argparse.ArgumentParser(description="Search Darija Tech Support from CLI.")
    parser.add_argument("query", type=str, help="User query in Darija / French / Arabic")
    parser.add_argument("--limit", type=int, default=5, help="Number of results (1-20)")
    parser.add_argument("--category", type=str, default=None, help="Optional category filter")
    parser.add_argument("--script", type=str, default=None, help="Optional script filter")
    args = parser.parse_args()

    service = build_default_search_service()
    res = service.search(
        query=args.query,
        limit=args.limit,
        category=args.category,
        script=args.script,
    )

    print(
        f"Query clean: '{res.query_clean}' | "
        f"embed={res.embedding_ms}ms | qdrant={res.qdrant_ms}ms | total={res.total_ms}ms"
    )
    print("-" * 96)
    print(f"{'Rank':<4} | {'Score':<6} | {'Category':<12} | {'Script':<7} | {'Problem':<48}")
    print("-" * 96)
    for idx, item in enumerate(res.results, start=1):
        problem_short = (item.problem[:45] + "...") if len(item.problem) > 48 else item.problem
        print(
            f"{idx:<4} | {item.score:<6.4f} | {item.category:<12} | "
            f"{item.script:<7} | {problem_short}"
        )


if __name__ == "__main__":
    main()
