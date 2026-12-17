import argparse
import random
import sys
from collections import defaultdict
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.schemas import UserQuery

DEFAULT_INPUT = PROJECT_ROOT / "data" / "raw" / "queries.sample.jsonl"
DEFAULT_OUTPUT_DIR = PROJECT_ROOT / "data" / "processed"


def load_queries(input_path: Path) -> list[UserQuery]:
    """Load UserQuery records from a UTF-8 JSONL file."""
    queries: list[UserQuery] = []
    with input_path.open("r", encoding="utf-8") as f:
        for line in f:
            stripped = line.strip()
            if stripped:
                queries.append(UserQuery.model_validate_json(stripped))
    return queries


def split_queries_by_problem(
    queries: list[UserQuery],
    train_ratio: float = 0.70,
    val_ratio: float = 0.15,
    test_ratio: float = 0.15,
    seed: int = 42,
) -> tuple[list[UserQuery], list[UserQuery], list[UserQuery]]:
    """Split queries by problem_id into train/val/test without leakage.

    Any problem_id containing human-written queries is placed into the test
    split first. Remaining problem_ids are shuffled deterministically and
    assigned to fill test, val, and train according to the target ratios.
    """
    if not queries:
        return [], [], []

    by_problem: dict[str, list[UserQuery]] = defaultdict(list)
    human_problem_ids: set[str] = set()
    for q in queries:
        by_problem[q.problem_id].append(q)
        if q.source == "human":
            human_problem_ids.add(q.problem_id)

    all_pids = sorted(by_problem.keys())
    n_total = len(all_pids)
    target_test = max(1, round(n_total * test_ratio)) if n_total >= 3 else 0
    target_val = max(1, round(n_total * val_ratio)) if n_total >= 3 else 0

    test_pids = sorted(human_problem_ids)
    remaining_pids = [pid for pid in all_pids if pid not in human_problem_ids]
    rng = random.Random(seed)
    rng.shuffle(remaining_pids)

    need_test = max(0, target_test - len(test_pids))
    test_pids.extend(remaining_pids[:need_test])
    remaining_after_test = remaining_pids[need_test:]

    val_pids = remaining_after_test[:target_val]
    train_pids = remaining_after_test[target_val:]

    # Ensure train is never empty if there are remaining problem_ids
    if not train_pids and val_pids and n_total >= 3:
        train_pids.append(val_pids.pop())

    train = [q for pid in train_pids for q in by_problem[pid]]
    val = [q for pid in val_pids for q in by_problem[pid]]
    test = [q for pid in test_pids for q in by_problem[pid]]
    return train, val, test


def write_jsonl(queries: list[UserQuery], output_path: Path) -> None:
    """Write UserQuery records to a UTF-8 JSONL file."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8") as f:
        for q in queries:
            f.write(q.model_dump_json() + "\n")


def main() -> None:
    parser = argparse.ArgumentParser(description="Split queries dataset by problem_id.")
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    queries = load_queries(args.input)
    train, val, test = split_queries_by_problem(queries, seed=args.seed)

    write_jsonl(train, args.output_dir / "train.jsonl")
    write_jsonl(val, args.output_dir / "val.jsonl")
    write_jsonl(test, args.output_dir / "test.jsonl")

    print(
        f"Split {len(queries)} queries -> "
        f"train={len(train)}, val={len(val)}, test={len(test)} "
        f"in {args.output_dir}"
    )


if __name__ == "__main__":
    main()
