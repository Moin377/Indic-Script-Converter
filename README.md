# Indic-PersoArabic-Script-Converter

## Indo-Pakistani Transliteration

A python library to convert from Indian scripts to Pakistani scripts and vice-versa.

**Supported languages: Hindi, Gujarati and Urdu.** (Punjabi and Sindhi
support was removed; Gujarati was added — Gujarati uses the same character
mapping as Hindi, see below.)

### Currently supported methods

1. Rule-based conversion
   - Faster, but does not support short vowels
   - Will not be accurate, especially for Arabic-to-Indic

2. [Sangam Project's online transliteration](http://sangam.learnpunjabi.org/) API
   - Uses an online endpoint for the conversion
   - Produces much better results, but much slower
   - Only offers Hindi <-> Urdu (there is no Gujarati endpoint)

## Offline web app (HTML/CSS/JS)

A standalone, dependency-free web version lives in
[`indic-script-converter-offline/`](indic-script-converter-offline/README.md).
Just open `indic-script-converter-offline/index.html` in a browser — no
server, no build step, no network calls. That folder is self-contained and
can be pushed as its own separate GitHub repository (instructions in its
README). It offers the same conversions as this library:

- Hindi (Devanagari) <-> Urdu
- Gujarati <-> Urdu
- Hindi <-> Gujarati

## Usage

### Installation

Pre-requisites:
- Use Python 3.7+
- `pip install git+https://github.com/GokulNC/indic_nlp_library`

```
pip install indo-arabic-transliteration
```

### Using rule-based conversion

```py
from indo_arabic_transliteration.mapper import script_convert
script_convert(text: str, from_script: str, to_script: str)
```

### Using Sangam API

```py
from indo_arabic_transliteration.sangam_api import online_transliterate
online_transliterate(text: str, from_script: str, to_script: str)
```

## Languages

We use the standard [BCP 47 language tags](https://github.com/libyal/libfwnt/wiki/Language-Code-identifiers#0x0400---0x04ff) to refer to the language-script combinations.

### Hindi-Urdu (Hindustani)

|Language|Script|Code|
|--------|------|----|
|Hindi|Devanagari|hi-IN|
|Urdu|Perso-Arabic|ur-PK|

Example:
```py
# Rule-based (actual rule-based output)
script_convert("हैदराबाद", 'hi-IN', 'ur-PK') # ہیدراباد
script_convert("کتاب", 'ur-PK', 'hi-IN') # कताब (short vowels are not written in Urdu, so किताब cannot be recovered)

# Online-API
online_transliterate("حيدرآباد‎", 'ur-PK', 'hi-IN') # हैदराबाद‎
online_transliterate("हैदराबाद‎", 'hi-IN', 'ur-PK') # حیدرآباد‎
```

Notes & Resources:
- Both the nations share a common national language ([Hindustani](https://en.wikipedia.org/wiki/Hindustani_language)) but written in different scripts and also registered as different languages.
- Official Tools
  - [Software by Pakistani Center for Language Engineering](https://www.cle.org.pk/software/langproc/h2utransliterator.html)
  - [Online Tool by Indian Center for Development of Advanced Computing](https://gisttransserver.in/)
- [Devanagari to PersoArabic mapping](https://wikipedia.org/wiki/Hindi-Urdu_transliteration)
  - Note: This same rule-based function can be used for [Saraiki](https://en.wikipedia.org/wiki/Saraiki_alphabet#Arabic_script) and [Shina](https://en.wikipedia.org/wiki/Shina_language#Writing) languages also
    - TODO: Shina characters [here](https://omniglot.com/writing/shina.htm) seems to be bit different. So use with caution

### Gujarati

|Language|Script|Code|
|--------|------|----|
|Gujarati|Gujarati|gu-IN|
|Urdu|Perso-Arabic|ur-PK|

Gujarati character mapping is **the same as the Hindi character mapping**:
the Gujarati script mirrors Devanagari code point for code point (letters,
vowel signs, virama, nukta and digits, Unicode offset +0x180). Gujarati
text is therefore converted to Devanagari, run through the Hindi <-> Urdu
rules, and converted back — no separate Gujarati consonant table is needed.

Example:
```py
# Rule-based (actual rule-based output)
script_convert("ગુજરાત", 'gu-IN', 'ur-PK') # گجرات
script_convert("ગુજરાત", 'gu-IN', 'ur-PK') == script_convert("गुजरात", 'hi-IN', 'ur-PK') # True: same mapping
script_convert("گجرات", 'ur-PK', 'gu-IN') # ગજરાત
script_convert("नमस्ते दुनिया", 'hi-IN', 'gu-IN') # નમસ્તે દુનિયા
script_convert("નમસ્તે દુનિયા", 'gu-IN', 'hi-IN') # नमस्ते दुनिया
```

---

## Other Methods

### MachineLearning-based Transliteration

- Uses [LibIndicTrans library](https://github.com/libindic/indic-trans) for models
  - Install it by `pip install git+https://github.com/libindic/indic-trans`
- Currently supports Hindi-Urdu and Gujarati-Urdu languages

API:
```py
from indo_arabic_transliteration.ml_based import ml_transliterate
# Same interface as script_convert()
```

### Indic-to-Arabic with Diacritics

- Indic scripts are mostly phonetic. Use this to retain diacritics in PersoArabic
  - Currently only supports Hindustani (Hindi to Urdu) and Gujarati to Urdu
  - Uses [AksharaMukhi library](https://github.com/virtualvinodh/aksharamukha)

API:
```py
from indo_arabic_transliteration.lossless_converter import convert_with_diacritics
# Same interface as script_convert()
```

---

## Tests

```bash
python3 -m unittest tests.test_gujarati   # Python library
node indic-script-converter-offline/tests/converter.test.js   # offline web app
```

## Support

- For help in using the library, please use the GitHub Issues section.
- For script conversion errors from the online API, please write directly to the Sangam team. We are not related to them in anyway and this is not an official library.
