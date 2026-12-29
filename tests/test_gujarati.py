"""
Tests for Gujarati support (same character mapping as Hindi) and for the
removal of Punjabi and Sindhi.

The script-conversion tests use only the standard library. The
mapper-level tests need the package dependencies (pandas, urduhack,
indic-nlp-library) and are skipped when they are not installed.

Run with either of:
    python3 -m unittest tests.test_gujarati
    python3 -m unittest discover -s tests
"""
import unicodedata
import unittest

from indo_arabic_transliteration.common import (
    DEVANAGARI_TO_GUJARATI_MAP,
    convert_devanagari_to_gujarati,
    convert_gujarati_to_devanagari,
    normalize_gujarati,
)


def nfd(text):
    return unicodedata.normalize("NFD", text)


class TestDevanagariGujaratiScriptMap(unittest.TestCase):
    def test_map_covers_both_scripts(self):
        # 82 letters/signs shared by both blocks + the two CANDRA vowels
        # whose Unicode names differ, + 4 explicit conjunct entries.
        self.assertEqual(len(DEVANAGARI_TO_GUJARATI_MAP), 88)
        self.assertEqual(DEVANAGARI_TO_GUJARATI_MAP["क"], "ક")
        self.assertEqual(DEVANAGARI_TO_GUJARATI_MAP["अ"], "અ")
        self.assertEqual(DEVANAGARI_TO_GUJARATI_MAP["ा"], "ા")
        self.assertEqual(DEVANAGARI_TO_GUJARATI_MAP["्"], "્")  # virama (was missing before)
        self.assertEqual(DEVANAGARI_TO_GUJARATI_MAP["१"], "૧")
        self.assertEqual(DEVANAGARI_TO_GUJARATI_MAP["क्ष"], "ક્ષ")

    def test_hindi_to_gujarati(self):
        cases = {
            "नमस्ते दुनिया": "નમસ્તે દુનિયા",
            "हैदराबाद": "હૈદરાબાદ",
            "विद्यालय": "વિદ્યાલય",
            "क्षत्रिय": "ક્ષત્રિય",
            "१२३": "૧૨૩",
            "प्रेम": "પ્રેમ",
            "ॐ": "ૐ",
            "।": "।",  # danda is shared: Gujarati text also uses U+0964
        }
        for hindi, gujarati in cases.items():
            with self.subTest(hindi=hindi):
                self.assertEqual(nfd(convert_devanagari_to_gujarati(hindi)), nfd(gujarati))

    def test_gujarati_to_hindi(self):
        cases = {
            "અમદાવાદ": "अमदावाद",
            "નમસ્તે દુનિયા": "नमस्ते दुनिया",
            "સ્ટેશન": "स्टेशन",
            "૧૨૩": "१२३",
            "પ્રેમ": "प्रेम",
        }
        for gujarati, hindi in cases.items():
            with self.subTest(gujarati=gujarati):
                self.assertEqual(nfd(convert_gujarati_to_devanagari(gujarati)), nfd(hindi))

    def test_round_trip(self):
        for hindi in ["नमस्ते दुनिया", "हैदराबाद", "स्टेशन", "१२३", "विद्यालय"]:
            with self.subTest(hindi=hindi):
                gujarati = convert_devanagari_to_gujarati(hindi)
                self.assertEqual(nfd(convert_gujarati_to_devanagari(gujarati)), nfd(hindi))

    def test_nukta_letters_convert_via_decomposition(self):
        # Precomposed क़ (U+0958) must become Gujarati ક + nukta, not pass
        # through as Devanagari.
        result = convert_devanagari_to_gujarati("क़िला")
        self.assertEqual(nfd(result), nfd("ક઼િલા"))
        self.assertEqual(nfd(normalize_gujarati(result)), nfd("ક઼િલા"))

    def test_other_text_passes_through(self):
        self.assertEqual(convert_devanagari_to_gujarati("abc 123"), "abc 123")
        self.assertEqual(convert_gujarati_to_devanagari("abc 123"), "abc 123")


try:
    from indo_arabic_transliteration.mapper import script_convert
    HAS_DEPS = True
except Exception:  # pandas / urduhack / indicnlp not installed
    script_convert = None
    HAS_DEPS = False


@unittest.skipUnless(HAS_DEPS, "package dependencies (pandas, urduhack, indic-nlp-library) not installed")
class TestScriptConvertMapper(unittest.TestCase):
    def test_hindi_urdu(self):
        self.assertEqual(script_convert("हैदराबाद", "hi-IN", "ur-PK"), "ہیدراباد")
        # Short vowels are not written in Urdu, so they cannot be recovered:
        # کتاب comes back as कताब, not किताब.
        self.assertEqual(script_convert("کتاب", "ur-PK", "hi-IN"), "कताब")

    def test_gujarati_urdu_uses_hindi_mapping(self):
        # Same input in Gujarati script must give the same Urdu output as
        # the Hindi (Devanagari) spelling.
        self.assertEqual(script_convert("ગુજરાત", "gu-IN", "ur-PK"), "گجرات")
        self.assertEqual(
            script_convert("ગુજરાત", "gu-IN", "ur-PK"),
            script_convert("गुजरात", "hi-IN", "ur-PK"),
        )
        self.assertEqual(script_convert("گجرات", "ur-PK", "gu-IN"), "ગજરાત")
        self.assertEqual(script_convert("હૈદરાબાદ", "gu-IN", "ur-PK"), "ہیدراباد")

    def test_hindi_gujarati(self):
        self.assertEqual(script_convert("नमस्ते दुनिया", "hi-IN", "gu-IN"), "નમસ્તે દુનિયા")
        self.assertEqual(script_convert("નમસ્તે દુનિયા", "gu-IN", "hi-IN"), "नमस्ते दुनिया")

    def test_punjabi_and_sindhi_removed(self):
        for from_script, to_script in [
            ("pa-IN", "pa-PK"), ("pa-PK", "pa-IN"),
            ("sd-IN", "sd-PK"), ("sd-PK", "sd-IN"),
            ("pa-IN", "ur-PK"), ("sd-IN", "ur-PK"),
        ]:
            with self.subTest(pair=(from_script, to_script)):
                with self.assertRaises(ValueError):
                    script_convert("test", from_script, to_script)


if __name__ == "__main__":
    unittest.main()
