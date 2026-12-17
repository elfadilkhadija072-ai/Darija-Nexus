import re

_REPEATED_LETTERS_RE = re.compile(r"([^\W\d_])\1{2,}")
_WHITESPACE_RE = re.compile(r"\s+")


def clean_text(text: str) -> str:
    """Normalize Darija/French/Arabic text without removing Arabizi digits (3, 7, 9).

    Applies trimming, lowercasing, collapsing 3+ consecutive identical letters to 2,
    and normalizing whitespace. Pure function with no side effects.
    """
    cleaned = text.strip().lower()
    cleaned = _REPEATED_LETTERS_RE.sub(r"\1\1", cleaned)
    cleaned = _WHITESPACE_RE.sub(" ", cleaned).strip()
    return cleaned
