import csv
import logging
from pathlib import Path
from typing import Literal

from pydantic import BaseModel

logger = logging.getLogger(__name__)

_LATIN_VARIANT_COLS = ("n1", "n2", "n3", "n4", "n5", "n6")
_IMAGENET_LATIN_COLS = ("specific1_darija", "specific2_darija", "general_darija")


class DodaEntry(BaseModel):
    """Unified record for a DODa lexical or sentence entry."""

    id: str
    darija_latin: str
    darija_arabic: str
    english: str
    category: str
    source: Literal["doda"] = "doda"
    file_name: str = ""


def _extract_entries_from_row(
    row: dict[str, str],
    header: list[str],
    rel_path: str,
    row_idx: int,
    category: str,
) -> list[DodaEntry]:
    """Normalize a single DODa CSV row into one or more DodaEntry records."""
    arabic = (row.get("darija_ar") or "").strip()
    english = (row.get("eng") or row.get("english") or "").strip()

    if "darija" in header:
        latin_forms = [(row.get("darija") or "").strip()]
    elif any(col in header for col in _LATIN_VARIANT_COLS):
        latin_forms = [
            (row.get(col) or "").strip()
            for col in _LATIN_VARIANT_COLS
            if col in header and (row.get(col) or "").strip()
        ]
        if not latin_forms:
            latin_forms = [""]
    elif "general_darija" in header:
        latin_forms = [
            (row.get(col) or "").strip()
            for col in _IMAGENET_LATIN_COLS
            if col in header and (row.get(col) or "").strip()
        ]
        if not latin_forms:
            latin_forms = [""]
    else:
        return []

    entries: list[DodaEntry] = []
    for var_idx, latin in enumerate(latin_forms):
        if not latin and not arabic:
            continue
        entries.append(
            DodaEntry(
                id=f"doda_{rel_path}_{row_idx}_{var_idx}",
                darija_latin=latin,
                darija_arabic=arabic,
                english=english,
                category=category,
                source="doda",
                file_name=rel_path,
            )
        )
    return entries


def load_doda(doda_dir: Path) -> list[DodaEntry]:
    """Load relevant DODa CSV files into a unified list of DodaEntry records."""
    if not doda_dir.exists():
        raise FileNotFoundError(f"DODa directory not found: {doda_dir}")

    entries: list[DodaEntry] = []
    csv_files = sorted(p for p in doda_dir.rglob("*.csv") if ".git" not in p.parts)

    for csv_path in csv_files:
        rel_path = csv_path.relative_to(doda_dir).as_posix()
        category = csv_path.stem
        with csv_path.open("r", encoding="utf-8-sig", errors="replace", newline="") as f:
            reader = csv.DictReader(f)
            if not reader.fieldnames:
                continue
            header = list(reader.fieldnames)
            # Only load CSVs that map Darija Latin/Arabic/English
            if not (
                "darija" in header
                or "darija_ar" in header
                or "general_darija" in header
            ):
                continue

            for row_idx, row in enumerate(reader):
                entries.extend(
                    _extract_entries_from_row(row, header, rel_path, row_idx, category)
                )

    logger.info("Loaded %d DODa entries from %s", len(entries), doda_dir)
    return entries
