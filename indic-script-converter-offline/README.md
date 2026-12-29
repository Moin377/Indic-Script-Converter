# Indic Script Converter — Offline Web App

Convert between **Hindi (Devanagari)**, **Gujarati** and **Urdu
(Perso-Arabic)** entirely in your browser. Pure HTML + CSS + JavaScript:
no build step, no framework, no fonts to download, **no network calls** —
your text is never uploaded anywhere.

Gujarati uses the **same character mapping as Hindi** (the Gujarati script
mirrors Devanagari code point for code point), so Gujarati ↔ Urdu
conversion reuses the Hindi ↔ Urdu rules via Devanagari.

## Run it offline

Open the file directly — double-click **`index.html`** (works from
`file://`, no server needed), or serve the folder with any static server:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
# or: npx serve .
```

## Use this folder as its own GitHub repository

This folder is self-contained — it *is* the new repository. To publish it
as a separate repo:

```bash
cp -r indic-script-converter-offline /tmp/indic-script-converter-offline
cd /tmp/indic-script-converter-offline
git init
git add .
git commit -m "Indic Script Converter — Hindi, Gujarati, Urdu (offline)"
git branch -M main
git remote add origin https://github.com/<you>/<repo-name>.git
git push -u origin main
```

Then, optionally, enable **Settings → Pages → Deploy from branch `main`**
to host it on GitHub Pages. It also works perfectly without any hosting,
straight from the downloaded folder.

## Features

- All six directions: Hindi ↔ Gujarati, Hindi ↔ Urdu, Gujarati ↔ Urdu
- Live conversion as you type, swap-languages button, sample text per language
- Copy output / download as `.txt`
- Full character-mapping tables (Urdu · Roman · Hindi · Gujarati) generated
  from the same data the converter uses
- Correct RTL direction for Urdu text, light/dark mode, mobile friendly

## How it works

| File | Purpose |
|---|---|
| `index.html` | Page structure (no external assets) |
| `styles.css` | Styling, system font stack (local Noto fonts if installed) |
| `js/mapping.js` | Character tables — **generated**, see below |
| `js/converter.js` | JavaScript port of the Python rule-based converter |
| `js/app.js` | UI wiring (classic scripts, so `file://` works) |
| `scripts/generate_mapping.py` | Regenerates `js/mapping.js` from the Python library's `data/*.csv` tables |
| `tests/converter.test.js` | Node tests (no dependencies) |

The JavaScript converter is a faithful port of the Python library in the
parent repository (`indo_arabic_transliteration/`): identical mapping
tables and identical conversion steps for Hindi ↔ Urdu. Gujarati text is
first converted to Devanagari with the script table (88 entries:
letters, vowel signs, virama, nukta, digits, conjuncts) and then run
through the same Hindi rules. Output was verified to match the Python
converter case-for-case; the only intentional difference is nukta
letters (e.g. क़), which the JS version maps to the dedicated Arabic
letters ق / ز instead of leaving a stray Devanagari nukta in the output.

### Regenerating the mapping tables

`js/mapping.js` is generated from the Hindi mapping CSVs in the parent
repository. After changing a CSV, regenerate (Python 3 standard library
only):

```bash
python3 scripts/generate_mapping.py
```

## Tests

```bash
node tests/converter.test.js    # 44 checks, no dependencies
```

## Limitations (inherited from the rule-based approach)

- Short vowels (e.g. ि, ु) are not written in Urdu script, so writing Urdu
  drops them, and Urdu → Hindi/Gujarati cannot always recover them
  (کتاب → कताब, not किताब). This is inherent to the script, not a bug.
- Conversion is transliteration (sound-based), not translation.

## Languages

| Language | Script | Code |
|---|---|---|
| Hindi | Devanagari | `hi-IN` |
| Gujarati | Gujarati | `gu-IN` |
| Urdu | Perso-Arabic | `ur-PK` |

Punjabi and Sindhi are **not** included in this offline app.
