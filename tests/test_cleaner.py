from src.preprocessing.cleaner import clean_text


def test_clean_text_lowercase_trim_and_whitespace() -> None:
    raw = "   LWiFi   Kayt9ta3   BZF   "
    assert clean_text(raw) == "lwifi kayt9ta3 bzf"


def test_clean_text_collapses_three_or_more_repeated_letters() -> None:
    assert clean_text("salaaaam bzffff") == "salaam bzff"
    assert clean_text("connexion") == "connexion"


def test_clean_text_keeps_arabizi_digits_untouched() -> None:
    assert clean_text("3afakom 7el lmochkil 9bel 333") == "3afakom 7el lmochkil 9bel 333"


def test_clean_text_preserves_arabic_script() -> None:
    arabic = "  الويفي   كيتقطع بزااااف 3afakom  "
    assert clean_text(arabic) == "الويفي كيتقطع بزااف 3afakom"
