import sys
from collections import Counter, defaultdict
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.ingestion.doda_loader import load_doda

DODA_DIR = PROJECT_ROOT / "data" / "raw" / "doda"
ARABIZI_DIGITS = ("2", "3", "5", "7", "8", "9")


def main() -> None:
    """Print DODa statistics: rows per file, Latin/Arabic shares, Arabizi digit counts."""
    entries = load_doda(DODA_DIR)
    total = len(entries)
    if total == 0:
        print("No DODa entries found.")
        return

    per_file: Counter[str] = Counter()
    with_latin = 0
    with_arabic = 0
    digit_counts: dict[str, int] = defaultdict(int)

    for entry in entries:
        per_file[entry.file_name] += 1
        if entry.darija_latin:
            with_latin += 1
            for d in ARABIZI_DIGITS:
                digit_counts[d] += entry.darija_latin.count(d)
        if entry.darija_arabic:
            with_arabic += 1

    print(f"Total DODa entries: {total} across {len(per_file)} files")
    print(f"Share with Latin form : {with_latin / total:.2%} ({with_latin}/{total})")
    print(f"Share with Arabic form: {with_arabic / total:.2%} ({with_arabic}/{total})")
    print("\nArabizi digit occurrences in Latin forms:")
    for d in ARABIZI_DIGITS:
        print(f"  digit '{d}': {digit_counts[d]}")

    print("\nRows per file (top 15 by count):")
    for fname, count in per_file.most_common(15):
        print(f"  {fname}: {count}")


if __name__ == "__main__":
    main()
