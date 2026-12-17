import json
import sys
from collections import defaultdict
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.ingestion.doda_loader import load_doda

DODA_DIR = PROJECT_ROOT / "data" / "raw" / "doda"
OUTPUT_PATH = PROJECT_ROOT / "data" / "processed" / "doda_lexicon.json"


def main() -> None:
    """Export Latin -> Arabic Darija lexicon from DODa to JSON."""
    entries = load_doda(DODA_DIR)
    lexicon: dict[str, set[str]] = defaultdict(set)

    for entry in entries:
        latin = entry.darija_latin.strip().lower()
        arabic = entry.darija_arabic.strip()
        if latin and arabic:
            lexicon[latin].add(arabic)

    serializable = {k: sorted(v) for k, v in sorted(lexicon.items())}
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("w", encoding="utf-8") as f:
        json.dump(serializable, f, ensure_ascii=False, indent=2)

    print(f"Exported {len(serializable)} Latin->Arabic entries to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
