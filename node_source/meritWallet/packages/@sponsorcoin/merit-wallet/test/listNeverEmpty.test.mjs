// File: test/listNeverEmpty.test.mjs
//
// 2026-11-29 (owner: "after login the wallet opens with nothing in it ... if ACTIVE_LIST_PANEL is open then at least one child must be opened, default LOCAL_ACCOUNT_WALLET_LIST"): the list container is never left empty.
// What happened (reproduced in a browser): a list left open when a tab was closed is saved as display stack [Trading Station, ASSET_SELECT_LIST_PANEL] and its slot, but the flag of the list itself (NETWORK_LIST ...) is not saved. After a login the container came back with no child, drew nothing, and hid the Trading Station under it.
// The rule now, in MeritWallet.tsx: while the list container shows and no list is the active child, the wallet opens the list it was opened for (the saved slot), else the account list, after a short wait that re-checks the latest state (a normal close takes its child, panel and container down one after another and must not be taken for an empty list).
// The wiring is checked in the source text (no React renderer in this suite). Run: node test/listNeverEmpty.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(HERE, '..', 'src', 'MeritWallet.tsx'), 'utf8').replace(/\r\n/g, '\n');
const results = [];
const test = (name, fn) => { try { fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

const start = source.indexOf('const emptyListState = useRef(');
const effectStart = source.indexOf('useEffect(() => {', start);
const effectEnd = source.indexOf('}, [listPanelOpen, activeChild]);', effectStart);
const effect = source.slice(effectStart, effectEnd);

test('the rule exists, between the list opener and the chevron toggle', () => {
  assert.ok(start > 0 && effectEnd > effectStart, 'the empty-list effect is in MeritWallet.tsx');
  assert.ok(start > source.indexOf('const setActiveList = (mode: ActiveListMode) => {'), 'after setActiveList is defined');
  assert.ok(start < source.indexOf('const toggleList = '), 'before the chevron toggle');
});

test('it acts only while the list container shows and no list is the active child', () => {
  assert.match(effect, /if \(!listPanelOpen \|\| activeChild\) return;/);
});

test('it waits, then re-checks the LATEST state before doing anything, and cleans up its timer', () => {
  assert.match(effect, /setTimeout\(/);
  assert.match(effect, /const now = emptyListState\.current;/);
  assert.match(effect, /if \(!now\.listPanelOpen \|\| now\.activeChild\) return;/);
  assert.match(effect, /return \(\) => clearTimeout\(timer\);/);
  const wait = Number(/\}, (\d+)\);/.exec(effect)?.[1]);
  assert.ok(wait >= 100, 'the wait is long enough for a normal close to finish its steps (' + wait + ' ms)');
});

test('it restores in this order: the wallet slot, then the nested list that was saved as open, then the account list', () => {
  const slot = effect.indexOf('if (now.slot) {');
  const saved = effect.indexOf('} else if (savedChild != null) {');
  const dflt = effect.indexOf("now.setActiveList('account');");
  assert.ok(slot > 0 && saved > slot && dflt > saved, 'slot first, saved child second, account list last');
  assert.match(effect, /now\.setActiveList\(now\.slot\);/);
  assert.match(effect, /now\.openPanel\(savedChild, 'MeritWallet:listChildRestored'\);/);
});

test('a saved child is used only when it is one of the list panels (ACTIVE_LIST_PANEL_MODES)', () => {
  assert.match(effect, /const child = activeListPanelStore\.getPersistedChild\(\);/);
  assert.match(effect, /\(ACTIVE_LIST_PANEL_MODES as readonly string\[\]\)\.includes\(child as string\)/);
  assert.match(source, /import \{ addPageMapping, ACTIVE_LIST_PANEL_MODES, getPreviousTabByName, forgetActiveTabInOrder, getActiveStackName, getTabOrder, getStacksByName, subscribePanelNames, usePanelEntryData, useTopPanelEntryData, setEntryData, type TokenEntryData, type PanelName \} from '@sponsorcoin\/spcoin-common\/panels';/);
});

test('it leaves a trace of what it restored, and from where', () => {
  assert.equal((effect.match(/engineTrace\('MeritWallet:listChildRestored'/g) || []).length, 3, 'one trace per source: slot, savedChild, default');
});

test('the account list is what the default opens: slot "account" is the LOCAL_ACCOUNT_WALLET_LIST panel', () => {
  assert.match(source, /account: 'LOCAL_ACCOUNT_WALLET_LIST',/);
});

test('the wallet uses no browser global for it (the platform boundary: timers are not the device)', () => {
  assert.equal(/window\./.test(effect), false);
  assert.equal(/document\./.test(effect), false);
});

for (const [status, name] of results) console.log(status, name);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
