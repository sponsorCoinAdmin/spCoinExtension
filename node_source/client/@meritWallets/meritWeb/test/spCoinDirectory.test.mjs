import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpCoinDirectory } from '../src/spCoinDirectory.ts';

const req = (o = {}) => ({ method: 'GET', query: { chainId: '31337' }, headers: {}, params: {}, ...o });
const page = (addresses) => async () => ({ status: 200, body: { items: addresses.map((a) => ({ chainId: 31337, address: a, data: { address: a } })), totalItems: addresses.length } });
const answers = (byBase) => async (url) => {
  const base = url.split('/api/')[0];
  const v = byBase[base];
  if (v === 'down') throw new Error('down');
  return { status: 200, ok: true, json: async () => ({ items: v }) };
};

test('spCoins from the shared directory go first in the list, once each', async () => {
  const seen = [];
  const d = createSpCoinDirectory({ bases: () => ['http://prod', 'http://local'], fetch: answers({ 'http://prod': [{ address: '0xAAA', name: 'Sponsor Coin', symbol: 'SPCOIN', decimals: 18 }], 'http://local': [{ address: '0xaaa' }, { address: '0xbbb' }] }), onCoin: (c, coin) => seen.push([c, coin.address]) });
  const res = await d.wrapList(page(['0xccc', '0xbbb']))(req());
  assert.deepEqual(res.body.items.map((i) => i.address), ['0xaaa', '0xccc', '0xbbb']);
  assert.equal(res.body.totalItems, 3);
  assert.deepEqual(res.body.items[0].data, { address: '0xaaa', name: 'Sponsor Coin', symbol: 'SPCOIN', decimals: 18 });
  assert.deepEqual(seen, [[31337, '0xaaa'], [31337, '0xbbb']]);
});

test('a server that is down leaves the list as it was, and is not asked again for a minute', async () => {
  let calls = 0; let t = 0;
  const d = createSpCoinDirectory({ bases: () => ['http://prod'], now: () => t, cacheMs: 0, fetch: async () => { calls++; throw new Error('down'); } });
  const res = await d.wrapList(page(['0xccc']))(req());
  assert.deepEqual(res.body.items.map((i) => i.address), ['0xccc']);
  await d.wrapList(page(['0xccc']))(req());
  assert.equal(calls, 1);
  t = 61_000;
  await d.wrapList(page(['0xccc']))(req());
  assert.equal(calls, 2);
});

test('later pages and other answers are left alone', async () => {
  const d = createSpCoinDirectory({ bases: () => ['http://prod'], fetch: answers({ 'http://prod': [{ address: '0xaaa' }] }) });
  const second = await d.wrapList(page(['0xccc']))(req({ query: { chainId: '31337', page: '2' } }));
  assert.deepEqual(second.body.items.map((i) => i.address), ['0xccc']);
  const bad = await d.wrapList(async () => ({ status: 500, body: { error: 'x' } }))(req());
  assert.equal(bad.status, 500);
});
