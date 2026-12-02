// File: test/tableScaleStyle.test.mjs
//
// 2026-11-29 (owner: "why is this scrolling not working? that is supposed to be the attribute of that container regardless of the content"): the style a table box takes at a Data Table Size other than 100 (tableDataScaleStyle in the spcoin-common style file).
// It used `height: 100%` for a table that fills its room. A percentage height resolves only against a parent with a DEFINITE height; in a wallet that shrink-wraps to its content (an embedded frame, or any floating wallet with only a max height) it did not, so the table's scrolling body grew to all its rows, the box around it clipped them and the list could not scroll.
// The box now fills the room its flex parent gives it (`flex: 1 1 0%`, `min-height: 0`), which works at any height. Run: node test/tableScaleStyle.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const file = path.join(HERE, '..', '..', '..', '..', '..', 'spCoinCommon', 'packages', '@sponsorcoin', 'spcoin-common', 'src', 'styles', 'meritWalletStyles.ts');
const source = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

// the one object, cut out of the style file and run on its own
const start = source.indexOf('export const tableDataScaleStyle = {');
assert.ok(start > 0, 'tableDataScaleStyle is in the style file');
const end = source.indexOf('\n};', start) + 3;
const block = source.slice(start, end).replace('export const ', 'const ');
const js = ts.transpileModule(block + '\nmodule.exports = { tableDataScaleStyle };', { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', js)(mod, mod.exports);
const { tableDataScaleStyle } = mod.exports;

const results = [];
const test = (name, fn) => { try { fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

test('at 100% nothing is added (the table is as designed)', () => {
  assert.deepEqual(tableDataScaleStyle.apply(100), {});
  assert.deepEqual(tableDataScaleStyle.apply(100, true), {});
});

test('a table that sizes itself (fit) only zooms', () => {
  assert.deepEqual(tableDataScaleStyle.apply(97, true), { zoom: 0.97 });
  assert.deepEqual(tableDataScaleStyle.apply(150, true), { zoom: 1.5 });
});

test('a table that fills its room zooms and fills the room its flex parent gives it', () => {
  const s = tableDataScaleStyle.apply(97);
  assert.equal(s.zoom, 0.97);
  assert.equal(s.flex, '1 1 0%', 'grows and shrinks to the room, from no size of its own');
  assert.equal(s.minHeight, 0, 'may shrink below its content, so the scrolling body inside it is what scrolls');
  assert.equal(s.width, '100%');
});

test('and it never goes back to a percentage height or a fixed flex size (indefinite in a shrink-wrapped wallet: the list stopped scrolling)', () => {
  for (const percent of [50, 63, 97, 101, 200]) {
    const s = tableDataScaleStyle.apply(percent);
    assert.equal('height' in s, false, 'no height at ' + percent + '%');
    assert.notEqual(s.flex, 'none');
  }
});

for (const [status, name] of results) console.log(status, name);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
