/*
 * Offline Indic <-> Perso-Arabic script converter (no dependencies, no network).
 *
 * This is a JavaScript port of the rule-based converter in the Python
 * library (indo_arabic_transliteration/), using the exact same character
 * tables (js/mapping.js, generated from the library's data/*.csv files):
 *
 *   Hindi (Devanagari)  <-> Urdu (Perso-Arabic)   HindustaniTransliterator
 *   Gujarati            <-> Urdu (Perso-Arabic)   same Hindi mapping, via Devanagari
 *   Gujarati            <-> Hindi (Devanagari)    direct script conversion
 *
 * Gujarati uses the same character mapping as Hindi: its letters, vowel
 * signs, virama, nukta and digits mirror Devanagari code point for code
 * point (Unicode offset +0x180), so Gujarati text is converted to/from
 * Devanagari with the script table and then run through the Hindi rules.
 *
 * Public API (global `IndicConverter`):
 *   convert(text, fromCode, toCode)   e.g. convert('હૈદરાબાદ', 'gu-IN', 'ur-PK')
 *   scriptConvert                     alias of convert
 * Codes: 'hi-IN' / 'hi', 'gu-IN' / 'gu', 'ur-PK' / 'ur'.
 */
(function (global) {
  'use strict';

  var DATA = global.IndicData;
  if (!DATA) {
    throw new Error('IndicData is missing: load js/mapping.js before js/converter.js');
  }

  function nfd(text) {
    return text.normalize('NFD');
  }

  // Python's re \b is Unicode-aware; JS \b is ASCII-only, so word
  // characters are matched with Unicode property escapes instead.
  var WORD_CHAR = /[\p{L}\p{M}\p{N}_]/u;

  function isWordChar(ch) {
    return !!ch && WORD_CHAR.test(ch);
  }

  function sortEntries(map) {
    var entries = Array.isArray(map)
      ? map.map(function (pair) { return [pair[0], pair[1]]; })
      : Object.keys(map).map(function (key) { return [key, map[key]]; });
    // Longest keys first (Array.prototype.sort is stable, like Python's).
    entries.sort(function (a, b) { return b[0].length - a[0].length; });
    return entries.filter(function (entry) { return entry[0] !== ''; });
  }

  function buildIndex(entries) {
    var index = Object.create(null);
    entries.forEach(function (entry) {
      var first = entry[0].charAt(0);
      if (!index[first]) index[first] = [];
      index[first].push(entry);
    });
    return index;
  }

  /*
   * Port of the Python StringTranslator: greedy longest-match string
   * replacement, optionally only at word starts (matchInitialOnly) or
   * word ends (matchFinalOnly), with reverse (back-) translation.
   */
  function StringTranslator(map, options) {
    options = options || {};
    this.matchInitialOnly = !!options.matchInitialOnly;
    this.matchFinalOnly = !!options.matchFinalOnly;
    this.entries = sortEntries(map);
    this.index = buildIndex(this.entries);
    this.reverseEntries = this._buildReverse(this.entries);
    this.reverseIndex = buildIndex(this.reverseEntries);
  }

  StringTranslator.prototype._buildReverse = function (entries) {
    var reverse = {};
    entries.forEach(function (entry) { reverse[entry[1]] = entry[0]; });
    return sortEntries(reverse);
  };

  StringTranslator.prototype.setReverseMapping = function (from, to) {
    var reverse = {};
    this.reverseEntries.forEach(function (entry) { reverse[entry[0]] = entry[1]; });
    reverse[from] = to;
    this.reverseEntries = sortEntries(reverse);
    this.reverseIndex = buildIndex(this.reverseEntries);
  };

  StringTranslator.prototype._apply = function (text, index) {
    if (!text) return text;
    var out = '';
    var i = 0;
    while (i < text.length) {
      var candidates = index[text[i]];
      var matched = null;
      if (candidates && !(this.matchInitialOnly && i > 0 && isWordChar(text[i - 1]))) {
        for (var c = 0; c < candidates.length; c++) {
          var key = candidates[c][0];
          if (text.indexOf(key, i) === i) {
            if (this.matchFinalOnly) {
              var after = i + key.length;
              if (after < text.length && isWordChar(text[after])) continue;
            }
            matched = candidates[c];
            break;
          }
        }
      }
      if (matched) {
        out += matched[1];
        i += matched[0].length;
      } else {
        out += text[i];
        i += 1;
      }
    }
    return out;
  };

  StringTranslator.prototype.translate = function (text) {
    return this._apply(text, this.index);
  };

  StringTranslator.prototype.reverseTranslate = function (text) {
    return this._apply(text, this.reverseIndex);
  };

  // ------------------------------------------------------------------
  // Build the translator tables (mirrors base.py + hindustani.py)
  // ------------------------------------------------------------------

  function buildTranslators() {
    var initial = {};
    var final = {};
    var cleanup = {};
    var pass1 = {};
    var pass2 = {};
    var hamza = {};
    var hamzaCombo = {};

    DATA.numerals.concat(DATA.punctuations).forEach(function (pair) {
      pass1[pair[0]] = pair[1];
    });
    DATA.initialVowels.forEach(function (pair) {
      initial[pair[0]] = pair[1];
      cleanup[pair[0]] = pair[1];
    });
    DATA.finalVowels.forEach(function (pair) {
      final[pair[0]] = pair[1];
      cleanup[pair[0]] = pair[1];
    });
    DATA.arabic.forEach(function (pair) {
      cleanup[pair[0]] = pair[1];
    });
    DATA.hamza.forEach(function (pair) { hamza[pair[0]] = pair[1]; });
    DATA.hamzaCombo.forEach(function (pair) { hamzaCombo[pair[0]] = pair[1]; });
    DATA.vowels.forEach(function (pair) { pass2[pair[0]] = pair[1]; });

    var consonants = [];
    DATA.consonants.forEach(function (triple) {
      var arabicLetter = triple[0];
      var devanagariLetter = triple[2];
      pass2[arabicLetter] = devanagariLetter;
      // Non-initial forms: Consonant+ا -> Consonant+ा
      pass2[arabicLetter + 'ا'] = devanagariLetter + 'ा';
      if (['ی', 'و', 'ھ'].indexOf(arabicLetter) < 0) {
        consonants.push(triple);
      }
      // Shadda (gemination): consonant + ّ -> consonant + ् + consonant
      var arabicShadda = arabicLetter + '\u0651';
      var devanagariShadda = devanagariLetter + '\u094D' + devanagariLetter;
      pass1[arabicShadda] = devanagariShadda;
      pass1[arabicShadda + 'ا'] = devanagariShadda + 'ा';
    });

    // Assume medial ی as ी and و as ो
    var postprocess = {};
    consonants.forEach(function (tripleI) {
      consonants.forEach(function (tripleJ) {
        var devI = tripleI[2];
        var devJ = tripleJ[2];
        postprocess[devI + 'य' + devJ] = devI + 'ी' + devJ;
        postprocess[devI + 'व' + devJ] = devI + 'ो' + devJ;
        postprocess[devI + 'यं' + devJ] = devI + 'ीं' + devJ;
        postprocess[devI + 'वं' + devJ] = devI + 'ों' + devJ;
      });
    });

    var translators = {
      initial: new StringTranslator(initial, { matchInitialOnly: true }),
      final: new StringTranslator(final, { matchFinalOnly: true }),
      pass1: new StringTranslator(pass1),
      pass2: new StringTranslator(pass2),
      cleanup: new StringTranslator(cleanup),
      hamza: new StringTranslator(hamza),
      hamzaCombo: new StringTranslator(hamzaCombo),
      postprocessor: new StringTranslator(postprocess),
    };

    // HindustaniTransliterator monkey-patch: force ह to map only to Urdu ہ.
    translators.pass2.setReverseMapping('ह', 'ہ');
    translators.pass2.setReverseMapping('हा', 'ہا');
    translators.pass1.setReverseMapping('ह्ह', 'ہّ');
    translators.pass1.setReverseMapping('ह्हा', 'ہّا');

    return translators;
  }

  var T = buildTranslators();

  // ------------------------------------------------------------------
  // Normalization (ports of the Python helpers in base.py / common.py)
  // ------------------------------------------------------------------

  // JS port of urduhack's normalize_characters(): Arabic keyboard and
  // presentation-form variants -> Urdu variants. (urduhack leaves أ/إ as
  // they are; the hamza tables handle them.)
  var ARABIC_CHAR_MAP = {
    '\u064A': '\u06CC', // ي -> ی
    '\u0649': '\u06CC', // ى -> ی
    '\u0643': '\u06A9', // ك -> ک
    '\u0647': '\u06C1', // ه -> ہ
    '\u0629': '\u06C3', // ة -> ۃ
    '\u0640': '',        // tatweel is dropped
  };
  // Arabic-Indic digits (٠-٩) -> Urdu digits (۰-۹)
  for (var digit = 0; digit < 10; digit++) {
    ARABIC_CHAR_MAP[String.fromCharCode(0x0660 + digit)] =
      String.fromCharCode(0x06F0 + digit);
  }

  function arabicNormalize(text) {
    // Drop short-vowel diacritics exactly like urduhack remove_diacritics
    // (shadda \u0651 is kept: the tables convert it to a geminate).
    text = text.replace(/[\u064B\u064D\u064E\u064F\u0650\u0670]/g, '');
    // Decompose Arabic presentation forms (FB50-FDEF, FE70-FEFF),
    // e.g. ﻻ -> لا, ﮔ -> گ.
    text = text.replace(/[\uFB50-\uFDEF\uFE70-\uFEFF]/g, function (ch) {
      return ch.normalize('NFKD');
    });
    Object.keys(ARABIC_CHAR_MAP).forEach(function (ch) {
      text = text.split(ch).join(ARABIC_CHAR_MAP[ch]);
    });
    // urduhack normalize_combine_characters (then NFC for composed hamzas)
    text = text.split('آ').join('آ')
               .split('أ').join('أ')
               .split('ۓ').join('ۓ')
               .normalize('NFC');
    text = text.replace(/,/g, '،').replace(/\?/g, '؟')
               .replace(/\u061B/g, ';').replace(/\u060D/g, '/').replace(/\u066A/g, '%');
    // Improper hamzas
    text = text.split('اے').join('ائے');
    text = text.replace(/(?<=[\u0600-\u06FF])یے/g, 'ئے');
    // If word starts with hamza, mostly a spacing error. Remove space.
    text = text.replace(/\s([ۓؤئ])/g, '$1');
    return text;
  }

  var DEVANAGARI_PREPROCESS_MAP = {
    'ँ': 'ं', 'ऋ': 'र', 'ॠ': 'र', 'ऌ': 'ल', 'ॡ': 'ल',
    'ृ': '्र', 'ॄ': '्र', 'ॢ': '्ल', 'ॣ': '्ल',
    'ऄ': 'अ', 'ऎ': 'ए', 'ऒ': 'ओ', 'ॆ': 'े', 'ॊ': 'ो',
    'ॲ': 'अ', 'ऑ': 'आ', 'ऍ': 'ए', 'ॅ': '', 'ॉ': 'ा',
    'ऩ': 'न', 'ऱ': 'र', 'ल़': 'ल', 'ऴ': 'ळ',
    'य़': 'य', 'व़': 'व',
    'थ़': 'थ', 'म़': 'म', '॰': '.',
  };
  var devanagariPreprocessor = new StringTranslator(DEVANAGARI_PREPROCESS_MAP);

  var DEVANAGARI_NUQTA_SIMPLIFY_MAP = {
    'क़': 'क', 'ख़': 'ख', 'ग़': 'ग', 'ड़': 'ड', 'ढ़': 'ढ', 'फ़': 'फ',
    'ज़़': 'ज़', 'ॹ': 'ज़', 'ॹ़': 'ज़', 'त़': 'त', 'स़': 'स', 'स़़': 'स',
    'ह़': 'ह', 'ह॒': 'ह',
    'ॻ': 'ग्ग', 'ॼ': 'ज्ज', 'ॾ': 'ड्ड', 'ॿ': 'ब्ब',
  };
  var devanagariNuqtaSimplifier = new StringTranslator(
    (function () {
      var map = {};
      Object.keys(DEVANAGARI_NUQTA_SIMPLIFY_MAP).forEach(function (key) {
        map[nfd(key)] = DEVANAGARI_NUQTA_SIMPLIFY_MAP[key];
      });
      return map;
    })()
  );

  var NON_INITIAL_VOWELS_ABJADIFY = {
    'ै': 'े', 'ौ': 'ो', 'ू': 'ो', 'उ': 'ओ', 'ऊ': 'ओ', 'ऐ': 'ए', 'औ': 'ओ',
  };

  function applyCharMap(text, charMap) {
    return text.replace(/[^\x00-\x7F]/g, function (ch) {
      return Object.prototype.hasOwnProperty.call(charMap, ch) ? charMap[ch] : ch;
    });
  }

  function devanagariInitialVowelsAbjadify(text) {
    var notDeva = '[^\\u0900-\\u0963\\u0972-\\u097F]';
    text = text.replace(new RegExp('((^|' + notDeva + '))इ', 'g'), '$1अ');
    text = text.replace(new RegExp('((^|' + notDeva + '))ई', 'g'), '$1ए');
    text = text.replace(new RegExp('((^|' + notDeva + '))उ', 'g'), '$1अ');
    text = text.replace(new RegExp('((^|' + notDeva + '))ऊ', 'g'), '$1ओ');
    text = text.replace(new RegExp('((^|' + notDeva + '))ऐ', 'g'), '$1ए');
    text = text.replace(new RegExp('((^|' + notDeva + '))औ', 'g'), '$1ओ');
    return text;
  }

  function devanagariNormalize(text, abjadifyInitialVowels) {
    if (abjadifyInitialVowels === undefined) abjadifyInitialVowels = true;
    // Approximates indicnlp's DevanagariNormalizer: NFD splits
    // precomposed nukta letters into base + nukta.
    text = nfd(text);
    if (abjadifyInitialVowels) {
      text = devanagariInitialVowelsAbjadify(text);
    }
    text = applyCharMap(text, NON_INITIAL_VOWELS_ABJADIFY);
    text = T.postprocessor.reverseTranslate(text);
    text = T.postprocessor.reverseTranslate(text);
    text = devanagariPreprocessor.translate(text);
    return text;
  }

  function devanagariRemoveShortVowels(text) {
    text = text.replace(/ि|ु/g, '');
    // Bari ye can be only in final position
    return text.replace(/े(?=[\u0900-\u0963\u0972-\u097F])/g, 'ी');
  }

  // ------------------------------------------------------------------
  // Hindustani: Hindi (Devanagari) <-> Urdu (Perso-Arabic)
  // ------------------------------------------------------------------

  function transliterateAmbiguousUrduWords(text) {
    var arabicLetter = '[\u0627-\u064A\u066E-\u06D3]';
    var before = '(?<!' + arabicLetter + ')';
    var after = '(?!' + arabicLetter + ')';
    text = text.replace(new RegExp(before + 'و' + after, 'g'), 'व');
    text = text.replace(new RegExp(before + 'کیں' + after, 'g'), 'कीं');
    text = text.replace(new RegExp(before + 'نہیں' + after, 'g'), 'नहीं');
    return text;
  }

  function urduToHindi(text, nativize) {
    text = arabicNormalize(text);
    text = transliterateAmbiguousUrduWords(text);
    text = T.initial.translate(text);
    // Convert hamza-combos first, then remaining hamza
    text = T.hamzaCombo.translate(text);
    text = T.hamza.translate(text);
    text = T.pass1.translate(text);
    text = T.final.translate(text);
    text = T.pass2.translate(text);
    text = T.cleanup.translate(text);
    text = T.postprocessor.translate(text);
    text = T.postprocessor.translate(text);
    if (nativize) {
      text = devanagariNuqtaSimplifier.translate(text);
    }
    return text;
  }

  var URDU_POSTPROCESS_MAP = { 'ݨ': 'ن', 'ࣇ': 'ل' };

  function hindiToUrdu(text, nativize) {
    text = devanagariNormalize(text);
    // Patch: ए is present in both hamza and initial vowels, so handle first
    text = text.replace(/((?:^|[^\u0900-\u0963\u0972-\u097F]))ए/g, '$1ای');
    // Convert Devanagari-hamza first, then hamza-combos
    text = T.hamza.reverseTranslate(text);
    text = T.hamzaCombo.reverseTranslate(text);
    text = T.pass1.reverseTranslate(text);
    text = devanagariRemoveShortVowels(text);
    text = text.split('ा').join('ا'); // avoid 'ा' boundary issues, as in Python
    text = T.final.reverseTranslate(text);
    text = text.split('ी').join('ی').split('ो').join('و').split('े').join('ے');
    text = T.initial.reverseTranslate(text);
    text = text.split('ओ').join('ؤ');
    text = T.pass2.reverseTranslate(text);
    text = T.cleanup.reverseTranslate(text);
    if (nativize) {
      text = applyCharMap(text, URDU_POSTPROCESS_MAP);
    }
    return text;
  }

  // ------------------------------------------------------------------
  // Gujarati: same character mapping as Hindi (script conversion only)
  // ------------------------------------------------------------------

  var scriptTranslator = new StringTranslator(DATA.devanagariToGujarati);

  function convertDevanagariToGujarati(text) {
    return scriptTranslator.translate(nfd(text));
  }

  function convertGujaratiToDevanagari(text) {
    return scriptTranslator.reverseTranslate(nfd(text));
  }

  function normalizeGujarati(text) {
    return nfd(text);
  }

  function gujaratiToHindi(text) {
    return convertGujaratiToDevanagari(normalizeGujarati(text));
  }

  function hindiToGujarati(text) {
    return normalizeGujarati(convertDevanagariToGujarati(text));
  }

  function gujaratiToUrdu(text, nativize) {
    return hindiToUrdu(gujaratiToHindi(text), nativize);
  }

  function urduToGujarati(text, nativize) {
    return normalizeGujarati(convertDevanagariToGujarati(urduToHindi(text, nativize)));
  }

  // ------------------------------------------------------------------
  // Public entry point
  // ------------------------------------------------------------------

  var CODE_ALIASES = {
    'hi': 'hi', 'hi-in': 'hi',
    'gu': 'gu', 'gu-in': 'gu',
    'ur': 'ur', 'ur-pk': 'ur',
  };

  function normalizeCode(code) {
    var key = String(code || '').toLowerCase();
    return Object.prototype.hasOwnProperty.call(CODE_ALIASES, key) ? CODE_ALIASES[key] : null;
  }

  function scriptConvert(text, fromScript, toScript, nativize) {
    var from = normalizeCode(fromScript);
    var to = normalizeCode(toScript);
    if (!from || !to || from === to) {
      if (from && to && from === to) return String(text);
      throw new Error('Unsupported conversion from ' + fromScript + ' to ' + toScript +
        '. Supported: hi-IN, gu-IN and ur-PK in any combination.');
    }
    text = String(text);
    if (from === 'hi' && to === 'ur') return hindiToUrdu(text, nativize);
    if (from === 'ur' && to === 'hi') return urduToHindi(text, nativize);
    if (from === 'gu' && to === 'ur') return gujaratiToUrdu(text, nativize);
    if (from === 'ur' && to === 'gu') return urduToGujarati(text, nativize);
    if (from === 'gu' && to === 'hi') return gujaratiToHindi(text);
    if (from === 'hi' && to === 'gu') return hindiToGujarati(text);
    throw new Error('Unsupported conversion from ' + fromScript + ' to ' + toScript);
  }

  global.IndicConverter = {
    StringTranslator: StringTranslator,
    arabicNormalize: arabicNormalize,
    devanagariNormalize: devanagariNormalize,
    hindiToUrdu: hindiToUrdu,
    urduToHindi: urduToHindi,
    gujaratiToUrdu: gujaratiToUrdu,
    urduToGujarati: urduToGujarati,
    gujaratiToHindi: gujaratiToHindi,
    hindiToGujarati: hindiToGujarati,
    convertDevanagariToGujarati: convertDevanagariToGujarati,
    convertGujaratiToDevanagari: convertGujaratiToDevanagari,
    normalizeGujarati: normalizeGujarati,
    scriptConvert: scriptConvert,
    convert: scriptConvert,
    data: DATA,
  };
})(typeof window !== 'undefined' ? window : globalThis);
