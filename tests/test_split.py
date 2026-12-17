from pathlib import Path

from scripts.split_dataset import load_queries, split_queries_by_problem
from src.schemas import UserQuery


def test_split_has_no_problem_id_leakage() -> None:
    sample_path = Path(__file__).resolve().parents[1] / "data" / "raw" / "queries.sample.jsonl"
    queries = load_queries(sample_path)
    train, val, test = split_queries_by_problem(queries, seed=42)

    train_pids = {q.problem_id for q in train}
    val_pids = {q.problem_id for q in val}
    test_pids = {q.problem_id for q in test}

    assert train_pids.isdisjoint(val_pids)
    assert train_pids.isdisjoint(test_pids)
    assert val_pids.isdisjoint(test_pids)
    assert len(train) + len(val) + len(test) == len(queries)
    assert len(train) > 0 and len(val) > 0 and len(test) > 0


def test_human_queries_go_to_test_first() -> None:
    queries = [
        UserQuery(
            id=f"q_{i}",
            query=f"query {i}",
            script="latin",
            language_mix="darija_latin",
            problem_id=f"prob_{i // 2}",
            source="human" if i < 2 else "synthetic",
            validated=i < 2,
        )
        for i in range(12)
    ]
    train, val, test = split_queries_by_problem(queries, seed=42)

    test_ids = {q.id for q in test}
    assert {"q_0", "q_1"}.issubset(test_ids)
    assert {q.problem_id for q in train}.isdisjoint({q.problem_id for q in test})
    assert {q.problem_id for q in val}.isdisjoint({q.problem_id for q in test})
