// File: test/linkedPanels.test.mjs
//
// 2026-11-30 (owner: the Uniswap and 0X boxes in Trading Engines, and each engine's two rows, are one switch): turning one of an engine's panels on or off, by the check box, the panel tree view or any other writer, turns the other on or off too.
// This runs the built panel persistence (writeFlatTree, the one function every panel write goes through). Run: node test/linkedPanels.test.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const panels = require(path.join(HERE, '..', '..', '..', '..', '..', 'spCoinCommon', 'packages', '@sponsorcoin', 'spcoin-common', 'dist', 'panels', 'index.js'));
const { addPageMapping, hydrateByName, setPanelVisibleByName, isPanelVisibleByName, LINKED_PANEL_GROUPS, LINKED_PANEL_CHILDREN } = panels;
const SP = new Proxy({}, { get: (_t, k) => String(k) }); // a panel is its name
const ALL = new Set();
for (const g of LINKED_PANEL_GROUPS) for (const n of g) ALL.add(n);
for (const c of LINKED_PANEL_CHILDREN) { ALL.add(c.parent); for (const n of c.children) ALL.add(n); }
ALL.add('SEND_PANEL');
for (const n of ALL) addPageMapping(n, {});

// ctxWith/write keep the old shape: a layout is a name -> visible map; a write changes some of them through the registry's one setter
const ctxWith = (flags) => { for (const n of ALL) setPanelVisibleByName(n, false); hydrateByName(flags); return flags; };
const read = () => Object.fromEntries([...ALL].map((n) => [n, isPanelVisibleByName(n)]));
const write = (prev, changes) => { for (const [n, v] of Object.entries(changes)) setPanelVisibleByName(n, v); return read(); };

const results = [];
const test = (name, fn) => { try { fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

const UNI = [SP.UNI_BUY_SELECT_PANEL, SP.UNI_RECIPIENT_SELECT_PANEL];
const ZX = [SP.ZERO_X_BUY_SELECT_PANEL, SP.ZERO_X_RECIPIENT_SELECT_PANEL];
const ONE = [SP.ONE_INCH_BUY_SELECT_PANEL, SP.ONE_INCH_RECIPIENT_SELECT_PANEL];

test('the linked groups are the three engines: buy row with recipient row', () => {
  assert.deepEqual(LINKED_PANEL_GROUPS.map((g) => g.map(Number)), [UNI.map(Number), ZX.map(Number), ONE.map(Number)]);
});

for (const [engine, [buy, recipient]] of [['Uniswap', UNI], ['0X', ZX], ['1inch', ONE]]) {
  const both = (v) => ({ [buy]: v, [recipient]: v });
  test(`${engine}: turning the buy panel off turns the recipient panel off (and the check box with it)`, () => {
    const out = write(ctxWith(both(true)), { [buy]: false });
    assert.equal(out[buy], false);
    assert.equal(out[recipient], false);
  });
  test(`${engine}: turning the recipient panel off turns the buy panel off`, () => {
    const out = write(ctxWith(both(true)), { [recipient]: false });
    assert.equal(out[buy], false);
    assert.equal(out[recipient], false);
  });
  test(`${engine}: opening either one opens both`, () => {
    assert.deepEqual([write(ctxWith(both(false)), { [buy]: true })[buy], write(ctxWith(both(false)), { [buy]: true })[recipient]], [true, true]);
    assert.deepEqual([write(ctxWith(both(false)), { [recipient]: true })[buy], write(ctxWith(both(false)), { [recipient]: true })[recipient]], [true, true]);
  });
  test(`${engine}: a layout saved with the two disagreeing (nothing changed) follows the buy panel`, () => {
    const on = write(ctxWith({ [buy]: true, [recipient]: false }), {});
    assert.deepEqual([on[buy], on[recipient]], [true, true]);
    const off = write(ctxWith({ [buy]: false, [recipient]: true }), {});
    assert.deepEqual([off[buy], off[recipient]], [false, false]);
  });
  test(`${engine}: a missing partner is added with the same value`, () => {
    const out = write(ctxWith({ [buy]: true }), {});
    assert.equal(out[recipient], true);
  });
}

for (const [engine, [buy, recipient], button] of [['Uniswap', UNI, SP.UNI_SPONSOR_CONNECT_TRADE_BUTTON], ['0X', ZX, SP.ZERO_X_SPONSOR_CONNECT_TRADE_BUTTON]]) {
  const all = (v) => ({ [buy]: v, [recipient]: v, [button]: v });
  test(`${engine}: the trade button is nested under the recipient panel (the tree link table)`, () => {
    assert.ok(LINKED_PANEL_CHILDREN.some((c) => String(c.parent) === String(recipient) && c.children.includes(button)));
  });
  test(`${engine}: closing the recipient panel closes the trade button (and the buy panel, which is linked to it)`, () => {
    const out = write(ctxWith(all(true)), { [recipient]: false });
    assert.deepEqual([out[buy], out[recipient], out[button]], [false, false, false]);
  });
  test(`${engine}: closing the buy panel closes the recipient panel and, with it, the trade button`, () => {
    const out = write(ctxWith(all(true)), { [buy]: false });
    assert.deepEqual([out[buy], out[recipient], out[button]], [false, false, false]);
  });
  test(`${engine}: opening the recipient panel opens the trade button with it`, () => {
    const out = write(ctxWith(all(false)), { [recipient]: true });
    assert.deepEqual([out[buy], out[recipient], out[button]], [true, true, true]);
  });
  test(`${engine}: closing only the trade button leaves its parent open`, () => {
    const out = write(ctxWith(all(true)), { [button]: false });
    assert.deepEqual([out[buy], out[recipient], out[button]], [true, true, false]);
  });
  test(`${engine}: a layout saved with the button showing under a closed parent is corrected; a button opened under a closed parent is left for the ancestor reveal`, () => {
    const saved = write(ctxWith({ [buy]: false, [recipient]: false, [button]: true }), {});
    assert.equal(saved[button], false);
    const opened = write(ctxWith(all(false)), { [button]: true });
    assert.equal(opened[button], true, 'the button stays opened so the reveal of its ancestors can follow');
  });
}

test('the two engines are independent, and other panels are untouched', () => {
  const prev = ctxWith({ [UNI[0]]: true, [UNI[1]]: true, [ZX[0]]: false, [ZX[1]]: false, [SP.SEND_PANEL]: true });
  const out = write(prev, { [UNI[0]]: false });
  assert.deepEqual([out[UNI[0]], out[UNI[1]], out[ZX[0]], out[ZX[1]], out[SP.SEND_PANEL]], [false, false, false, false, true]);
});

for (const [status, name] of results) console.log(status, name);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
