import test from 'node:test';
import assert from 'node:assert/strict';
import { remoteActive, remoteFirst } from '../src/remoteTokens.ts';

const req = (o = {}) => ({ method: 'GET', query: { chainId: '8453' }, headers: {}, params: {}, ...o });
const local = async () => ({ status: 200, body: 'bundled' });
const ok = (body) => async () => ({ status: 200, ok: true, json: async () => body });

test('the server answer wins when it answers', async () => {
  let url;
  const h = remoteFirst('/api/spCoin/tokens', local, { base: () => 'http://s', fetch: async (u, i) => { url = [u, i.method]; return ok(['x'])(); } });
  assert.deepEqual(await h(req()), { status: 200, body: ['x'] });
  assert.deepEqual(url, ['http://s/api/spCoin/tokens?chainId=8453', 'GET']);
});

test('POST sends the body', async () => {
  let seen;
  const h = remoteFirst('/api/spCoin/tokens', local, { base: () => 'http://s', fetch: async (u, i) => { seen = [u, i.method, i.body]; return ok({ items: [] })(); } });
  await h(req({ method: 'POST', body: { chainId: 1, addresses: ['0xa'] } }));
  assert.deepEqual(seen, ['http://s/api/spCoin/tokens', 'POST', '{"chainId":1,"addresses":["0xa"]}']);
});

test('a dead server falls back to the bundled answer and is left alone for a minute', async () => {
  let calls = 0; let t = 0;
  const h = remoteFirst('/api/spCoin/tokens', local, { base: () => 'http://s', now: () => t, fetch: async () => { calls++; throw new Error('down'); } });
  assert.equal((await h(req())).body, 'bundled');
  assert.equal((await h(req())).body, 'bundled');
  assert.equal(calls, 1);
  t = 61_000;
  await h(req());
  assert.equal(calls, 2);
});

test('a 404 falls back; a changed server runs onBaseChange once', async () => {
  let base = 'http://a'; let changes = 0;
  const h = remoteFirst('/api/spCoin/tokens', local, { base: () => base, onBaseChange: () => { changes++; }, fetch: async () => ({ status: 404, ok: false, json: async () => ({}) }) });
  assert.equal((await h(req())).body, 'bundled');
  assert.equal(changes, 0);
  base = 'http://b';
  await h(req()); await h(req());
  assert.equal(changes, 1);
});

const snap = async () => ({ status: 200, body: { activeSpCoin: '0xold' } });

test('active spCoin: the server answer wins over the snapshot', async () => {
  let url;
  const h = remoteActive('/api/spCoin/lab/networks/31337/activeSpCoin', snap, { base: () => 'http://s', fetch: async (u) => { url = u; return ok({ activeSpCoin: '0xnew' })(); } });
  assert.deepEqual(await h(req()), { status: 200, body: { activeSpCoin: '0xnew' } });
  assert.equal(url, 'http://s/api/spCoin/lab/networks/31337/activeSpCoin');
});

test('active spCoin: a 404 means none, the snapshot is NOT used', async () => {
  const h = remoteActive('/p', snap, { base: () => 'http://s', fetch: async () => ({ status: 404, ok: false, json: async () => ({}) }) });
  assert.equal((await h(req())).status, 404);
});

test('active spCoin: an unreachable or failing server falls back to the snapshot and is left alone for a minute', async () => {
  let calls = 0; let t = 0;
  const h = remoteActive('/p', snap, { base: () => 'http://s', now: () => t, fetch: async () => { calls++; throw new Error('down'); } });
  assert.equal((await h(req())).body.activeSpCoin, '0xold');
  await h(req());
  assert.equal(calls, 1);
  const h5 = remoteActive('/p', snap, { base: () => 'http://s', fetch: async () => ({ status: 502, ok: false, json: async () => ({}) }) });
  assert.equal((await h5(req())).body.activeSpCoin, '0xold');
});

test('active spCoin: no server chosen uses the snapshot', async () => {
  const h = remoteActive('/p', snap, { base: () => '', fetch: async () => { throw new Error('no'); } });
  assert.equal((await h(req())).body.activeSpCoin, '0xold');
});
