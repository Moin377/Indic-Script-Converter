from .hindustani import HindustaniTransliterator
from .gujarati import GujaratiTransliterator

hindi_urdu_converter = HindustaniTransliterator()
gujarati_converter = GujaratiTransliterator()

DELEGATES = {
    # Hindi (Devanagari) <-> Urdu (Perso-Arabic)
    ('hi-IN', 'ur-PK'): hindi_urdu_converter.transliterate_from_hindi_to_urdu,
    ('ur-PK', 'hi-IN'): hindi_urdu_converter.transliterate_from_urdu_to_hindi,

    # Gujarati <-> Urdu (same character mapping as Hindi, via Devanagari)
    ('gu-IN', 'ur-PK'): gujarati_converter.transliterate_from_gujarati_to_urdu,
    ('ur-PK', 'gu-IN'): gujarati_converter.transliterate_from_urdu_to_gujarati,

    # Hindi <-> Gujarati (direct script conversion, same character mapping)
    ('hi-IN', 'gu-IN'): gujarati_converter.transliterate_from_hindi_to_gujarati,
    ('gu-IN', 'hi-IN'): gujarati_converter.transliterate_from_gujarati_to_hindi,
}


def script_convert(text: str, from_script: str, to_script: str) -> str:
    """
    Convert the given `text` between required scripts.

    Supported conversions:
        'hi-IN' <-> 'ur-PK'   Hindi (Devanagari) <-> Urdu
        'gu-IN' <-> 'ur-PK'   Gujarati <-> Urdu
        'gu-IN' <-> 'hi-IN'   Gujarati <-> Hindi

    Args:
        text (str): Text to be converted
        from_script (str): Source language-script code (e.g. 'hi-IN', 'gu-IN', 'ur-PK')
        to_script (str): Target language-script code

    Returns:
        str: Converted text
    """
    if (from_script, to_script) not in DELEGATES:
        raise ValueError(f"Unsupported conversion from {from_script} to {to_script}")

    return DELEGATES[(from_script, to_script)](text)
