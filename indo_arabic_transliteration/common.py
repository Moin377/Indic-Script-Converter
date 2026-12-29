import re
import unicodedata
from .str_mapper import StringTranslator

# -----------------------------
# Existing Preprocessing Mappings
# -----------------------------

DEVANAGARI_PREPROCESS_MAP = {
    # Desanskritize
    'ँ': 'ं',
    'ऋ': 'र',
    'ॠ': 'र',
    'ऌ': 'ल',
    'ॡ': 'ल',
    'ृ': '्र',
    'ॄ': '्र',
    'ॢ': '्ल',
    'ॣ': '्ल',

    # Dekashmirize
    'ऄ': 'अ',
    'ऎ': 'ए',
    'ऒ': 'ओ',
    'ॆ': 'े',
    'ॊ': 'ो',

    # Delatinize
    'ॲ': 'अ',
    'ऑ': 'आ',
    'ऍ': 'ए',
    'ॅ': '',
    'ॉ': 'ा',

    # Dedravidize
    'ऩ': 'न',
    'ऱ': 'र',
    'ल़': 'ल',
    'ऴ': 'ळ',

    # De-bangalize
    'य़': 'य',
    'व़': 'व',  # W->V

    # Misc
    'थ़': 'थ',
    'म़': 'म',
    '॰': '.',
}
devanagari_preprocessor = StringTranslator(DEVANAGARI_PREPROCESS_MAP)

DEVANAGARI_SHORT_VOWELS_REMOVE_MAP = {
    # Abjadi-purifier
    'ि': '',
    'ु': '',
}
devanagari_short_vowels_remover = str.maketrans(DEVANAGARI_SHORT_VOWELS_REMOVE_MAP)

DEVANAGARI_NON_INITIAL_VOWELS_ABJADIFY = {
    'ै': 'े',
    'ौ': 'ो',
    'ू': 'ो',

    # Handle non-initial vowels missing in sheet
    'उ': 'ओ',
    'ऊ': 'ओ',
    'ऐ': 'ए',
    'औ': 'ओ',
}
devanagari_non_initial_vowels_abjadifier = str.maketrans(DEVANAGARI_NON_INITIAL_VOWELS_ABJADIFY)

DEVANAGARI_INITIAL_VOWELS_ABJADIFY = {
    'इ': 'अ',
    'ई': 'ए',
    'उ': 'अ',
    'ऊ': 'ओ',
    'ऐ': 'ए',
    'औ': 'ओ',
}
devanagari_initial_vowels_abjadifier = StringTranslator(DEVANAGARI_INITIAL_VOWELS_ABJADIFY,
                                                       match_initial_only=True,
                                                       support_back_translation=False)

def devanagari_initial_vowels_abjadify(text):
    text = re.sub('((^|[^\u0900-\u0963\u0972-\u097f]))इ', '\\1अ', text)
    text = re.sub('((^|[^\u0900-\u0963\u0972-\u097f]))ई', '\\1ए', text)
    text = re.sub('((^|[^\u0900-\u0963\u0972-\u097f]))उ', '\\1अ', text)
    text = re.sub('((^|[^\u0900-\u0963\u0972-\u097f]))ऊ', '\\1ओ', text)
    text = re.sub('((^|[^\u0900-\u0963\u0972-\u097f]))ऐ', '\\1ए', text)
    text = re.sub('((^|[^\u0900-\u0963\u0972-\u097f]))औ', '\\1ओ', text)
    return text

DEVANAGARI_NUQTA_CONSONANTS_SIMPLIFY_MAP = {
    # Unicode chars
    'क़': 'क',
    'ख़': 'ख',
    'ग़': 'ग',
    # 'ज़': 'ज',
    'ड़': 'ड',
    'ढ़': 'ढ',
    'फ़': 'फ',

    # Constructed chars
    'ज़़': 'ज़',
    'ॹ': 'ज़',
    'ॹ़': 'ज़',
    'त़': 'त',
    'स़': 'स',
    'स़़': 'स',
    'ह़': 'ह',
    'ह॒': 'ह',

    # Implosive to germination (approx)
    'ॻ': 'ग्ग',
    'ॼ': 'ज्ज',
    'ॾ': 'ड्ड',
    'ॿ': 'ब्ब',
}
devanagari_nuqta_consonants_simplifier = StringTranslator(DEVANAGARI_NUQTA_CONSONANTS_SIMPLIFY_MAP,
                                                         support_back_translation=False)

# -----------------------------
# Devanagari <-> Gujarati script mapping
# -----------------------------
#
# Gujarati uses the *same* character mapping as Hindi: every Hindi
# (Devanagari) letter, vowel sign, virama, nukta and digit has a Gujarati
# counterpart at the same position in its Unicode block
# (Devanagari U+0900-U+097F  ->  Gujarati U+0A80-U+0AFF, offset +0x180).
# The table below is built from the Unicode character names, so it covers
# exactly the code points that exist in *both* scripts (82 single-character
# pairs) plus the two CANDRA vowels whose names differ. Code points with no
# counterpart in the other script (e.g. the danda "।", which Gujarati text
# also writes as U+0964) are left untouched by the translators.
#
# Because Gujarati shares the Hindi mapping, Gujarati <-> Urdu conversion
# reuses the Hindustani (Hindi <-> Urdu) transliterator via Devanagari as a
# pivot -- see gujarati.py. No separate Gujarati consonant table is needed.

def _build_devanagari_to_gujarati_map():
    mapping = {}
    for codepoint in range(0x0900, 0x0980):
        devanagari_char = chr(codepoint)
        try:
            devanagari_name = unicodedata.name(devanagari_char)
        except ValueError:
            continue
        if not devanagari_name.startswith('DEVANAGARI '):
            continue
        gujarati_char = chr(codepoint + 0x180)
        try:
            gujarati_name = unicodedata.name(gujarati_char)
        except ValueError:
            continue
        if not gujarati_name.startswith('GUJARATI '):
            continue
        # ऍ/ઍ and ऑ/ઑ are named "... LETTER CANDRA ..." in Devanagari but
        # "... VOWEL CANDRA ..." in Gujarati; they still pair up at +0x180.
        if codepoint not in (0x090D, 0x0911) \
                and devanagari_name[len('DEVANAGARI'):] != gujarati_name[len('GUJARATI'):]:
            continue
        mapping[devanagari_char] = gujarati_char

    # Common conjuncts (also produced character-by-character, listed here so
    # the longest-match translator prefers the explicit ligature forms).
    mapping.update({
        'क्ष': 'ક્ષ', 'त्र': 'ત્ર', 'ज्ञ': 'જ્ઞ', 'श्र': 'શ્ર',
    })
    return mapping


DEVANAGARI_TO_GUJARATI_MAP = _build_devanagari_to_gujarati_map()
GUJARATI_TO_DEVANAGARI_MAP = {gujarati: devanagari
                              for devanagari, gujarati in DEVANAGARI_TO_GUJARATI_MAP.items()}

# Create translator objects for both directions
devanagari_to_gujarati_translator = StringTranslator(DEVANAGARI_TO_GUJARATI_MAP)
gujarati_to_devanagari_translator = StringTranslator(GUJARATI_TO_DEVANAGARI_MAP)


def convert_devanagari_to_gujarati(text):
    """
    Converts Devanagari script text into Gujarati script.
    Input is NFD-normalized first so precomposed nukta letters
    (e.g. क़ U+0958) become base + nukta and map cleanly (ક઼).
    """
    return devanagari_to_gujarati_translator.translate(unicodedata.normalize('NFD', text))


def convert_gujarati_to_devanagari(text):
    """
    Converts Gujarati script text into Devanagari script.
    """
    return gujarati_to_devanagari_translator.translate(unicodedata.normalize('NFD', text))


def normalize_gujarati(text):
    """
    Minimal Gujarati normalizer: canonical decomposition (NFD), which
    splits precomposed nukta letters into base letter + nukta sign and
    leaves every other character (including ૅ/ૉ, handled later by the
    Devanagari preprocessor during Urdu conversion) unchanged.
    """
    return unicodedata.normalize('NFD', text)


# Example usage:
if __name__ == "__main__":
    sample_devanagari = "नमस्ते दुनिया"
    gujarati_text = convert_devanagari_to_gujarati(sample_devanagari)
    print("Gujarati Output:", gujarati_text)
    print("Normalized Gujarati:", normalize_gujarati(gujarati_text))
    print("Back to Devanagari:", convert_gujarati_to_devanagari(gujarati_text))
