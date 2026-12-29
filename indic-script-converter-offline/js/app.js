/*
 * UI wiring for the offline Indic Script Converter.
 * Plain classic script (no modules/fetch) so index.html works from file://.
 */
(function () {
  'use strict';

  var converter = window.IndicConverter;
  var data = window.IndicData;

  var LANGUAGES = {
    'hi-IN': { dir: 'ltr' },
    'gu-IN': { dir: 'ltr' },
    'ur-PK': { dir: 'rtl' },
  };

  var SAMPLES = {
    'hi-IN': 'नमस्ते दुनिया\nहैदराबाद भारत का एक बड़ा शहर है।\nकिताब, पानी, प्रेम',
    'gu-IN': 'નમસ્તે દુનિયા\nહૈદરાબાદ ભારતનું એક મોટું શહેર છે.\nકિતાબ, પાણી, પ્રેમ',
    'ur-PK': 'السلام علیکم دنیا\nحیدرآباد بھارت کا ایک بڑا شہر ہے۔\nکتاب، پانی، محبت',
  };

  var fromSelect = document.getElementById('from-lang');
  var toSelect = document.getElementById('to-lang');
  var inputText = document.getElementById('input-text');
  var outputText = document.getElementById('output-text');
  var status = document.getElementById('status');
  var swapBtn = document.getElementById('swap-btn');
  var copyBtn = document.getElementById('copy-btn');
  var downloadBtn = document.getElementById('download-btn');
  var clearBtn = document.getElementById('clear-btn');
  var sampleBtn = document.getElementById('sample-btn');

  function setDirection(textarea, code) {
    textarea.dir = (LANGUAGES[code] || {}).dir || 'ltr';
    textarea.lang = code;
  }

  function convert() {
    setDirection(inputText, fromSelect.value);
    setDirection(outputText, toSelect.value);
    var text = inputText.value;
    if (!text) {
      outputText.value = '';
      status.textContent = '';
      return;
    }
    try {
      outputText.value = converter.convert(text, fromSelect.value, toSelect.value);
      status.textContent = '';
    } catch (error) {
      outputText.value = '';
      status.textContent = error.message;
    }
  }

  // Keep "from" and "to" different: if the user picks the same language on
  // both sides, move the other select to this select's previous value.
  function guardSameLanguage(changed) {
    if (fromSelect.value === toSelect.value) {
      if (changed === fromSelect) {
        toSelect.value = changed.previousValue;
      } else {
        fromSelect.value = changed.previousValue;
      }
    }
  }

  [fromSelect, toSelect].forEach(function (select) {
    select.previousValue = select.value;
    select.addEventListener('change', function () {
      guardSameLanguage(select);
      select.previousValue = select.value;
      convert();
    });
  });

  swapBtn.addEventListener('click', function () {
    var oldFrom = fromSelect.value;
    fromSelect.value = toSelect.value;
    toSelect.value = oldFrom;
    fromSelect.previousValue = fromSelect.value;
    toSelect.previousValue = toSelect.value;
    if (outputText.value) {
      inputText.value = outputText.value;
    }
    convert();
  });

  inputText.addEventListener('input', convert);

  copyBtn.addEventListener('click', function () {
    var text = outputText.value;
    if (!text) return;
    function done() {
      var original = copyBtn.textContent;
      copyBtn.textContent = 'Copied ✓';
      setTimeout(function () { copyBtn.textContent = original; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        fallbackCopy();
        done();
      });
    } else {
      fallbackCopy();
      done();
    }
  });

  function fallbackCopy() {
    outputText.removeAttribute('readonly');
    outputText.select();
    outputText.setSelectionRange(0, outputText.value.length);
    try { document.execCommand('copy'); } catch (e) { /* manual copy still possible */ }
    outputText.setAttribute('readonly', '');
  }

  downloadBtn.addEventListener('click', function () {
    var text = outputText.value;
    if (!text) return;
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'converted-' + toSelect.value.toLowerCase() + '.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  clearBtn.addEventListener('click', function () {
    inputText.value = '';
    outputText.value = '';
    status.textContent = '';
    inputText.focus();
  });

  sampleBtn.addEventListener('click', function () {
    inputText.value = SAMPLES[fromSelect.value] || '';
    convert();
    inputText.focus();
  });

  // ------------------------------------------------------------------
  // Mapping tables (built from the same data the converter uses)
  // ------------------------------------------------------------------

  function appendRow(tbody, cells) {
    var row = document.createElement('tr');
    cells.forEach(function (value) {
      var cell = document.createElement('td');
      cell.textContent = value;
      row.appendChild(cell);
    });
    tbody.appendChild(row);
  }

  function buildTables() {
    var consonantBody = document.querySelector('#consonant-table tbody');
    data.consonants.forEach(function (triple) {
      appendRow(consonantBody, [
        triple[0],
        triple[1],
        triple[2],
        converter.convertDevanagariToGujarati(triple[2]),
      ]);
    });

    var vowelBody = document.querySelector('#vowel-table tbody');
    function addKind(kind, pairs) {
      pairs.forEach(function (pair) {
        appendRow(vowelBody, [
          kind,
          pair[0],
          pair[1],
          converter.convertDevanagariToGujarati(pair[1]),
        ]);
      });
    }
    addKind('Initial vowel', data.initialVowels);
    addKind('Vowel / sign', data.vowels);
    addKind('Final vowel', data.finalVowels);
    addKind('Numeral', data.numerals);
  }

  buildTables();
  convert();
})();
