// File: test/resourceBundle.test.mjs
//
// Tests for the wallet's startup call to the resource API (src/resourceBundle.ts): the kept copy, the 304, changed-item warming, and a failed call. No network. Run: node test/resourceBundle.test.mjs
import assert from 'node:assert/strict';
import { load } from './loader.mjs';
const { loadResourceBundle, keptResourceBundle, changedItems } = load('resourceBundle');

const results = [];
const test = async (name, fn) => { try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };
const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, v), m }; };
const bundle = (version, items) => ({ version, items: items.map(([name, hash]) => ({ name, url: '/assets/miscellaneous/' + name, hash })) });
const ok = (body) => ({ status: 200, ok: true, json: async () => body });
const BASE = 'http://srv';

await test('first call stores the answer and warms every item', async () => {
  const storage = store(); const warmed = [];
  const b = await loadResourceBundle(31337, BASE, { storage, fetchImpl: async (url) => { assert.equal(url, BASE + '/api/spCoin/resources?chainId=31337'); return ok(bundle('v1', [['a.png', 'h1'], ['b.png', 'h2']])); }, warm: (u) => warmed.push(u) });
  assert.equal(b.version, 'v1');
  assert.deepEqual(warmed, [BASE + '/assets/miscellaneous/a.png', BASE + '/assets/miscellaneous/b.png']);
  assert.equal(keptResourceBundle(31337, BASE, storage).version, 'v1');
});
await test('a repeat call sends If-None-Match and a 304 keeps the copy, warming nothing', async () => {
  const storage = store(); const warmed = []; let sent;
  await loadResourceBundle(undefined, BASE, { storage, fetchImpl: async () => ok(bundle('v1', [['a.png', 'h1']])), warm: () => {} });
  const b = await loadResourceBundle(undefined, BASE, { storage, fetchImpl: async (_u, init) => { sent = init.headers['If-None-Match']; return { status: 304, ok: false }; }, warm: (u) => warmed.push(u) });
  assert.equal(sent, '"v1"'); assert.equal(b.version, 'v1'); assert.equal(warmed.length, 0);
});
await test('a changed bundle warms only the new or changed items', async () => {
  const storage = store(); const warmed = [];
  await loadResourceBundle(undefined, BASE, { storage, fetchImpl: async () => ok(bundle('v1', [['a.png', 'h1'], ['b.png', 'h2']])), warm: () => {} });
  await loadResourceBundle(undefined, BASE, { storage, fetchImpl: async () => ok(bundle('v2', [['a.png', 'h1'], ['b.png', 'h9'], ['c.png', 'h3']])), warm: (u) => warmed.push(u) });
  assert.deepEqual(warmed.map((u) => u.split('/').pop()), ['b.png', 'c.png']);
});
await test('a failed call (network error, 500, bad body) keeps the last good copy and never throws', async () => {
  const storage = store();
  await loadResourceBundle(undefined, BASE, { storage, fetchImpl: async () => ok(bundle('v1', [['a.png', 'h1']])), warm: () => {} });
  for (const fetchImpl of [async () => { throw new TypeError('Failed to fetch'); }, async () => ({ status: 500, ok: false }), async () => ok({ nope: true })]) {
    const b = await loadResourceBundle(undefined, BASE, { storage, fetchImpl, warm: () => {} });
    assert.equal(b.version, 'v1');
  }
});
await test('with nothing kept and a failed call, the answer is undefined (the placeholders carry the screen)', async () => {
  assert.equal(await loadResourceBundle(1, BASE, { storage: store(), fetchImpl: async () => { throw new Error('x'); } }), undefined);
});
await test('changedItems: new and changed only', () => {
  assert.deepEqual(changedItems(undefined, bundle('v1', [['a', 'x']])).length, 1);
  assert.deepEqual(changedItems(bundle('v1', [['a', 'x']]), bundle('v2', [['a', 'x']])).length, 0);
});

for (const [s, n] of results) console.log(s + '  ' + n);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(failed ? failed + ' failed' : 'all ' + results.length + ' passed');
process.exit(failed ? 1 : 0);
