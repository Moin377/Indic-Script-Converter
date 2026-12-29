#!/usr/bin/env python3
"""
Regenerate ``js/mapping.js`` from the Python library's character tables.

Sources (the Hindi / Hindustani character mapping -- Gujarati uses the
*same* mapping, see below):

    indo_arabic_transliteration/data/*.csv
        row 1: Perso-Arabic letter
        row 2: Roman transliteration
        row 3: Devanagari (Hindi) letter

Gujarati mapping: Gujarati letters sit at the same positions in the
Gujarati Unicode block (U+0A80-U+0AFF) as Hindi letters in the Devanagari
block (U+0900-U+097F, offset +0x180). The Devanagari -> Gujarati table is
therefore derived by pairing code points whose Unicode names match
(e.g. "DEVANAGARI LETTER KA" <-> "GUJARATI LETTER KA"), exactly as
``indo_arabic_transliteration/common.py`` does at runtime.

Usage (from anywhere):

    python3 scripts/generate_mapping.py

Requires only the Python 3 standard library. The generated file is plain
JavaScript with no imports, so the web app works offline from file://.
"""

import csv
import json
import pathlib
import unicodedata

OFFLINE_DIR = pathlib.Path(__file__).resolve().parents[1]
DATA_DIR = OFFLINE_DIR.parent / "indo_arabic_transliteration" / "data"
OUTPUT_FILE = OFFLINE_DIR / "js" / "mapping.js"


def read_table(csv_name):
    """Return rows 1-3 of a mapping CSV (Arabic / Roman / Devanagari)."""
    with open(DATA_DIR / csv_name, encoding="utf-8", newline="") as handle:
        rows = list(csv.reader(handle))
    assert len(rows) >= 3, f"{csv_name}: expected 3 rows, got {len(rows)}"
    return rows[0], rows[1], rows[2]


def pairs(csv_name):
    """[[arabic, devanagari], ...] with the Devanagari side NFD-normalized."""
    arabic_row, _roman_row, devanagari_row = read_table(csv_name)
    result = []
    for arabic, devanagari in zip(arabic_row, devanagari_row):
        arabic, devanagari = arabic.strip(), devanagari.strip()
        if arabic:
            # NFD splits precomposed nukta letters (e.g. क़ U+0958) into
            # base + nukta, matching how text is normalized before lookup.
            result.append([arabic, unicodedata.normalize("NFD", devanagari)])
    return result


def consonants():
    """[[arabic, roman, devanagari], ...] -- the Hindustani consonant table."""
    arabic_row, roman_row, devanagari_row = read_table("hindustani_consonants.csv")
    result = []
    for arabic, roman, devanagari in zip(arabic_row, roman_row, devanagari_row):
        arabic, roman, devanagari = arabic.strip(), roman.strip(), devanagari.strip()
        if arabic:
            result.append([arabic, roman, unicodedata.normalize("NFD", devanagari)])
    return result


def devanagari_to_gujarati():
    """{devanagari: gujarati} for every code point present in both scripts."""
    mapping = {}
    for codepoint in range(0x0900, 0x0980):
        devanagari_char = chr(codepoint)
        try:
            devanagari_name = unicodedata.name(devanagari_char)
        except ValueError:
            continue
        if not devanagari_name.startswith("DEVANAGARI "):
            continue
        gujarati_char = chr(codepoint + 0x180)
        try:
            gujarati_name = unicodedata.name(gujarati_char)
        except ValueError:
            continue
        if not gujarati_name.startswith("GUJARATI "):
            continue
        # ऍ/ઍ and ऑ/ઑ are "... LETTER CANDRA ..." in Devanagari but
        # "... VOWEL CANDRA ..." in Gujarati; they still pair at +0x180.
        if codepoint not in (0x090D, 0x0911) and \
                devanagari_name[len("DEVANAGARI"):] != gujarati_name[len("GUJARATI"):]:
            continue
        mapping[devanagari_char] = gujarati_char
    mapping.update({"क्ष": "ક્ષ", "त्र": "ત્ર", "ज्ञ": "જ્ઞ", "શ્ર": "શ્ર"})
    return mapping


SECTIONS = [
    ("Consonants: [arabic, roman, devanagari] -- the Hindi mapping, reused for Gujarati",
     "consonants", consonants),
    ("Vowels and signs", "vowels", lambda: pairs("vowels.csv")),
    ("Initial vowels", "initialVowels", lambda: pairs("initial_vowels.csv")),
    ("Final vowels", "finalVowels", lambda: pairs("final_vowels.csv")),
    ("Hamza", "hamza", lambda: pairs("hamza.csv")),
    ("Hamza combos", "hamzaCombo", lambda: pairs("hamza_combo.csv")),
    ("Arabic cleanup letters", "arabic", lambda: pairs("arabic.csv")),
    ("Numerals", "numerals", lambda: pairs("numerals.csv")),
    ("Punctuations", "punctuations", lambda: pairs("punctuations.csv")),
    ("Devanagari (Hindi) -> Gujarati script, same character mapping",
     "devanagariToGujarati", devanagari_to_gujarati),
]


def main():
    lines = [
        "/*",
        " * GENERATED FILE -- do not edit by hand.",
        " * Regenerate with:  python3 scripts/generate_mapping.py",
        " * Source: indo_arabic_transliteration/data/*.csv (Hindi mapping).",
        " * Gujarati entries are derived from the Hindi entries: the Gujarati",
        " * script mirrors Devanagari code point for code point (+0x180).",
        " */",
        "(function (global) {",
        "  'use strict';",
        "  global.IndicData = {",
    ]
    for label, key, producer in SECTIONS:
        value = producer()
        lines.append(f"    // {label}")
        lines.append(f"    {key}: {json.dumps(value, ensure_ascii=False)},")
    lines.append("  };")
    lines.append("})(typeof window !== 'undefined' ? window : globalThis);")
    lines.append("")
    OUTPUT_FILE.write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote {OUTPUT_FILE} ({OUTPUT_FILE.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
