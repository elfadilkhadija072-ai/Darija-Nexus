from pathlib import Path
import pytest

from src.ingestion.doda_loader import DodaEntry, load_doda

DODA_DIR = Path(__file__).resolve().parents[1] / "data" / "raw" / "doda"


@pytest.mark.skipif(
    not DODA_DIR.exists(),
    reason="data/raw/doda is absent; clone https://github.com/darija-open-dataset/dataset first.",
)
def test_load_doda_schema_and_non_empty() -> None:
    entries = load_doda(DODA_DIR)
    assert len(entries) > 0
    for entry in entries:
        assert isinstance(entry, DodaEntry)
        assert entry.source == "doda"
        assert entry.id
        assert entry.darija_latin or entry.darija_arabic
