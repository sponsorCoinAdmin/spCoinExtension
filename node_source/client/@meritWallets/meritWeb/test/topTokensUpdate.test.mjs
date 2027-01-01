import test from 'node:test';
import assert from 'node:assert/strict';
import { startTopTokensUpdate, readTopTokensStatus, describeStatus, readTopTokensProgress, progressMessage } from '../src/topTokensUpdate.ts';

const reply = (status, body) => async () => ({ status, json: async () => body });

test('start: each server answer becomes a clear message', async () => {
  assert.match((await startTopTokensUpdate('http://x', reply(202, {}))).message, /started/);
  assert.equal((await startTopTokensUpdate('http://x', reply(409, {}))).ok, true);
  const r = await startTopTokensUpdate('http://x', reply(429, { retryInSeconds: 600 }));
  assert.equal(r.ok, false); assert.match(r.message, /10 min/);
  assert.match((await startTopTokensUpdate('http://x', reply(503, {}))).message, /turned off/);
  assert.match((await startTopTokensUpdate('http://x', async () => { throw new Error('down'); })).message, /No answer/);
});

test('start posts to the update route', async () => {
  let seen;
  await startTopTokensUpdate('http://x', async (u, i) => { seen = [u, i?.method]; return { status: 202, json: async () => ({}) }; });
  assert.deepEqual(seen, ['http://x/api/spCoin/tokens/update', 'POST']);
});

test('status line names both chains', async () => {
  const text = describeStatus({ running: true, chains: { 1: { updated: new Date().toISOString() }, 8453: null } });
  assert.match(text, /^Running now\. Ethereum updated just now, Base not updated yet$/);
  assert.equal((await readTopTokensStatus('http://x', reply(500, {}))).ok, false);
});

test('progress: new lines come back with the next cursor; the message keeps the newest lines', async () => {
  const ask = []; 
  const r = await readTopTokensProgress('http://x', 5, async (u) => { ask.push(u); return { status: 200, json: async () => ({ running: true, lines: ['a found skipping'], next: 6 }) }; });
  assert.equal(ask[0], 'http://x/api/spCoin/tokens/update?since=5');
  assert.deepEqual([r.ok, r.running, r.next, r.lines.length], [true, true, 6, 1]);
  assert.equal((await readTopTokensProgress('http://x', 5, reply(500, {}))).ok, false);
  const many = Array.from({ length: 30 }, (_, i) => `line ${i}`);
  const text = progressMessage('T', many, false, 3);
  assert.match(text, /^T \(finished\)\n\nline 29\nline 28\nline 27\n\.\.\. 27 earlier lines$/);
  assert.match(progressMessage('T', [], true), /Starting/);
});
