"""
Gujarati <-> Urdu (and Gujarati <-> Hindi) script conversion.

Gujarati character mapping is the *same* as the Hindi character mapping:
Hindi is written in Devanagari and Gujarati in the Gujarati script, whose
letters, vowel signs, virama, nukta and digits sit at the same positions
in their Unicode blocks (Devanagari U+0900-U+097F -> Gujarati
U+0A80-U+0AFF). Therefore no separate Gujarati consonant table exists --
this module

1. converts Gujarati <-> Devanagari with the script map in ``common.py``
   (``convert_gujarati_to_devanagari`` / ``convert_devanagari_to_gujarati``),
2. runs the Hindustani (Hindi <-> Urdu) transliterator on the Devanagari
   form.
"""
from .hindustani import HindustaniTransliterator
from .common import (convert_devanagari_to_gujarati,
                     convert_gujarati_to_devanagari,
                     normalize_gujarati)


class GujaratiTransliterator(HindustaniTransliterator):
    """Convert between Gujarati, Hindi (Devanagari) and Urdu (Perso-Arabic)."""

    def transliterate_from_gujarati_to_hindi(self, text):
        """Gujarati script -> Hindi (Devanagari), same character mapping."""
        return convert_gujarati_to_devanagari(normalize_gujarati(text))

    def transliterate_from_hindi_to_gujarati(self, text):
        """Hindi (Devanagari) -> Gujarati script, same character mapping."""
        return normalize_gujarati(convert_devanagari_to_gujarati(text))

    def transliterate_from_gujarati_to_urdu(self, text, nativize=False):
        """Gujarati script -> Urdu (Perso-Arabic), via Devanagari."""
        devanagari_text = self.transliterate_from_gujarati_to_hindi(text)
        return self.transliterate_from_hindi_to_urdu(devanagari_text, nativize=nativize)

    def transliterate_from_urdu_to_gujarati(self, text, nativize=False):
        """Urdu (Perso-Arabic) -> Gujarati script, via Devanagari."""
        devanagari_text = self.transliterate_from_urdu_to_hindi(text, nativize=nativize)
        return self.transliterate_from_hindi_to_gujarati(devanagari_text)

    def __call__(self, text, src_lang, dest_lang, nativize=False):
        # Accept both short codes ('hi', 'gu', 'ur') and BCP-47 codes
        # ('hi-IN', 'gu-IN', 'ur-PK').
        src = src_lang.split('-')[0]
        dest = dest_lang.split('-')[0]
        if src == 'gu' and dest == 'ur':
            return self.transliterate_from_gujarati_to_urdu(text, nativize)
        if src == 'ur' and dest == 'gu':
            return self.transliterate_from_urdu_to_gujarati(text, nativize)
        if src == 'gu' and dest == 'hi':
            return self.transliterate_from_gujarati_to_hindi(text)
        if src == 'hi' and dest == 'gu':
            return self.transliterate_from_hindi_to_gujarati(text)
        raise ValueError(f"Unsupported conversion from {src_lang} to {dest_lang}")


# Direct script-conversion helpers (no Hindustani transliterator needed).
def gujarati_to_hindi(text):
    return convert_gujarati_to_devanagari(normalize_gujarati(text))


def hindi_to_gujarati(text):
    return normalize_gujarati(convert_devanagari_to_gujarati(text))
