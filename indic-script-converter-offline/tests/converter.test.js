/*
 * Offline converter tests (Node.js, no dependencies):
 *
 *   node tests/converter.test.js
 *
 * Expected values were verified against the Python library
 * (indo_arabic_transliteration.mapper.script_convert) — the JS port
 * produces identical output for every case below except the two nukta
 * cases, where the Python original leaves a stray Devanagari nukta in
 * the Arabic output (क़िला -> "ک‌locala" with U+093C) and the JS port
 * correctly produces ق / ز. Rule-based conversion is intentionally
 * approximate for Urdu -> Indic (short vowels are not recoverable).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');
const sandbox = { console };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const file of ['js/mapping.js', 'js/converter.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file });
}
const C = sandbox.IndicConverter;
const convert = C.convert;

// Normalize nukta representation so tests don't depend on composition form.
const nfd = (s) => s.normalize('NFD');
function eq(actual, expected, label) {
  assert.strictEqual(nfd(actual), nfd(expected), `${label}: expected ${expected}, got ${actual}`);
}

let passed = 0;
function check(text, from, to, expected) {
  eq(convert(text, from, to), expected, `${from}->${to} ${JSON.stringify(text)}`);
  passed++;
}

// Hindi <-> Urdu (original Hindustani rules)
check('हैदराबाद', 'hi-IN', 'ur-PK', 'ہیدراباد');
check('हिन्दुस्तानी', 'hi-IN', 'ur-PK', 'ہنْدسْتانی');
check('गुजरात', 'hi-IN', 'ur-PK', 'گجرات');
check('किताब', 'hi-IN', 'ur-PK', 'کتاب');
check('पानी', 'hi-IN', 'ur-PK', 'پانی');
check('एक दो तीन', 'hi-IN', 'ur-PK', 'ایک دو تین');
check('حیدرآباد', 'ur-PK', 'hi-IN', 'ह़ीदरआबाद');
check('پانی', 'ur-PK', 'hi-IN', 'पानी');
check('ایک دو تین', 'ur-PK', 'hi-IN', 'एक दो तीन');
check('نہیں', 'ur-PK', 'hi-IN', 'नहीं');

// Gujarati <-> Urdu (same Hindi mapping, via Devanagari)
check('હૈદરાબાદ', 'gu-IN', 'ur-PK', 'ہیدراباد');
check('ગુજરાત', 'gu-IN', 'ur-PK', 'گجرات');
check('કિતાબ', 'gu-IN', 'ur-PK', 'کتاب');
check('પ્રેમ', 'gu-IN', 'ur-PK', 'پْریم');
check('અમદાવાદ', 'gu-IN', 'ur-PK', 'امداواد');
check('એક બે ત્રણ', 'gu-IN', 'ur-PK', 'ایک بے تْرݨ');
check('حیدرآباد', 'ur-PK', 'gu-IN', 'હ઼ીદરઆબાદ');
check('گجرات', 'ur-PK', 'gu-IN', 'ગજરાત');
check('پریم', 'ur-PK', 'gu-IN', 'પરીમ');
check('ایک دو تین', 'ur-PK', 'gu-IN', 'એક દો તીન');

// Hindi <-> Gujarati (direct script conversion)
check('नमस्ते दुनिया', 'hi-IN', 'gu-IN', 'નમસ્તે દુનિયા');
check('विद्यालय', 'hi-IN', 'gu-IN', 'વિદ્યાલય');
check('हैदराबाद', 'hi-IN', 'gu-IN', 'હૈદરાબાદ');
check('નમસ્તે દુનિયા', 'gu-IN', 'hi-IN', 'नमस्ते दुनिया');
check('સ્ટેશન', 'gu-IN', 'hi-IN', 'स्टेशन');
check('અમદાવાદ', 'gu-IN', 'hi-IN', 'अमदावाद');

// Numerals in all three scripts
check('१२३', 'hi-IN', 'ur-PK', '۱۲۳');
check('૧૨૩', 'gu-IN', 'ur-PK', '۱۲۳');
check('۱۲۳', 'ur-PK', 'hi-IN', '१२३');
check('۱۲۳', 'ur-PK', 'gu-IN', '૧૨૩');

// Nukta letters map to the dedicated Arabic letters in the JS port
check('क़िला', 'hi-IN', 'ur-PK', 'قلا');
check('ज़िद', 'hi-IN', 'ur-PK', 'زد');
check('ક઼િલા', 'gu-IN', 'ur-PK', 'قلا');

// Gujarati and Hindi give identical Urdu output (same character mapping)
for (const [hindi, gujarati] of [
  ['प्रेम', 'પ્રેમ'],
  ['गुजरात', 'ગુજરાત'],
  ['किताब', 'કિતાબ'],
  ['हिंदी', 'હિંદી'],
]) {
  eq(convert(hindi, 'hi-IN', 'ur-PK'), convert(gujarati, 'gu-IN', 'ur-PK'),
    `Hindi/Gujarati parity for ${hindi}`);
  passed++;
}
// Unsupported languages (Punjabi and Sindhi were removed)
assert.throws(() => convert('ਪੰਜਾਬੀ', 'pa-IN', 'ur-PK'), /Unsupported conversion/);
assert.throws(() => convert('سنڌي', 'sd-IN', 'ur-PK'), /Unsupported conversion/);
assert.throws(() => convert('x', 'hi-IN', 'pa-PK'), /Unsupported conversion/);
passed += 3;

// UI must not offer Punjabi/Sindhi
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.ok(!/punjabi|sindhi|ਪੰਜਾਬੀ/i.test(html), 'index.html must not mention Punjabi/Sindhi');
assert.ok(html.includes('value="gu-IN"'), 'index.html must offer Gujarati');
passed += 2;

// Mapping data sanity
assert.strictEqual(sandbox.IndicData.consonants.length, 60);
assert.strictEqual(Object.keys(sandbox.IndicData.devanagariToGujarati).length, 88);
passed += 2;

console.log(`All ${passed} checks passed.`);
