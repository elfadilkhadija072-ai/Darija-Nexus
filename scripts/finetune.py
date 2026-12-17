import argparse
import sys
from pathlib import Path

from sentence_transformers import InputExample, SentenceTransformer
from sentence_transformers.sentence_transformer.losses import MultipleNegativesRankingLoss
from torch.utils.data import DataLoader

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from benchmarks.evaluate import evaluate_dense
from scripts.ingest_all import load_knowledge_base
from scripts.split_dataset import load_queries
from src.config.settings import get_settings
from src.preprocessing.cleaner import clean_text

DEFAULT_KB_PATH = PROJECT_ROOT / "data" / "raw" / "knowledge_base.sample.json"
DEFAULT_TRAIN_PATH = PROJECT_ROOT / "data" / "processed" / "train.jsonl"
DEFAULT_TEST_PATH = PROJECT_ROOT / "data" / "processed" / "test.jsonl"
DEFAULT_OUTPUT_DIR = PROJECT_ROOT / "models" / "finetuned"


def main() -> None:
    parser = argparse.ArgumentParser(description="Fine-tune embedding model on TRAIN pairs only.")
    parser.add_argument("--base-model", type=str, default=get_settings().EMBEDDING_MODEL)
    parser.add_argument("--kb", type=Path, default=DEFAULT_KB_PATH)
    parser.add_argument("--train", type=Path, default=DEFAULT_TRAIN_PATH)
    parser.add_argument("--test", type=Path, default=DEFAULT_TEST_PATH)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=8)
    args = parser.parse_args()

    kb_entries = load_knowledge_base(args.kb)
    kb_by_id = {e.problem_id: e for e in kb_entries}
    train_queries = load_queries(args.train)
    test_queries = load_queries(args.test)

    train_examples: list[InputExample] = []
    for q in train_queries:
        kb_entry = kb_by_id.get(q.problem_id)
        if kb_entry is None:
            continue
        train_examples.append(
            InputExample(texts=[clean_text(q.query), clean_text(kb_entry.problem_fr)])
        )

    if not train_examples:
        raise RuntimeError("No training pairs found.")

    print(f"Fine-tuning '{args.base_model}' on {len(train_examples)} TRAIN pairs for {args.epochs} epochs...")
    model = SentenceTransformer(args.base_model)
    train_dataloader = DataLoader(train_examples, shuffle=True, batch_size=args.batch_size)
    train_loss = MultipleNegativesRankingLoss(model=model)

    args.output.mkdir(parents=True, exist_ok=True)
    model.fit(
        train_objectives=[(train_dataloader, train_loss)],
        epochs=args.epochs,
        warmup_steps=max(1, len(train_dataloader)),
        show_progress_bar=True,
    )
    model.save(str(args.output))
    print(f"Saved fine-tuned model to {args.output}")

    before_rows = evaluate_dense(args.base_model, kb_entries, test_queries, model_label="before_base")
    after_rows = evaluate_dense(str(args.output), kb_entries, test_queries, model_label="after_finetuned")

    print("\n=== Before vs After Fine-Tuning (untouched TEST set) ===")
    print(f"{'Stage':<16} | {'Script':<6} | {'N':<2} | {'R@1':<6} | {'R@5':<6} | {'MRR':<6} | {'nDCG@10':<7}")
    print("-" * 68)
    for r in before_rows + after_rows:
        print(
            f"{str(r['model']):<16} | {str(r['script']):<6} | {int(r['num_queries']):<2} | "
            f"{float(r['recall_at_1']):<6.4f} | {float(r['recall_at_5']):<6.4f} | "
            f"{float(r['mrr']):<6.4f} | {float(r['ndcg_at_10']):<7.4f}"
        )


if __name__ == "__main__":
    main()
