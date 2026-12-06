// File: test/recoveryFileKey.test.mjs
//
// 2026-12-04 (owner): reading a recovery key from pasted text or a file. A key with extra characters on the end must NOT pass as the key (it once did: the first 64 hex characters were taken and the rest ignored).
// Run: node test/recoveryFileKey.test.mjs
import assert from 'node:assert/strict';
import { parseRecoveryKey, recoveryFileText } from '../dist/security/recoveryFile.js';

const KEY = '96c6d06e691121822112a15de44248b8fb7bcb462973cf8605350cc103dcdb65';
let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log('PASS', name); } catch (e) { failed++; console.log('FAIL', name, '::', e.message); }
}

await test('the exact key, in any case, with spaces or dashes between groups', () => {
  assert.equal(parseRecoveryKey(KEY), KEY);
  assert.equal(parseRecoveryKey(KEY.toUpperCase()), KEY);
  assert.equal(parseRecoveryKey(`  ${KEY.slice(0, 16)}-${KEY.slice(16, 32)} ${KEY.slice(32)}\n`), KEY);
});
await test('extra characters on either end make it not a key', () => {
  assert.equal(parseRecoveryKey(KEY + '34444333'), undefined);
  assert.equal(parseRecoveryKey('0' + KEY), undefined);
  assert.equal(parseRecoveryKey(KEY.slice(0, 63)), undefined);
});
await test('a downloaded recovery file still gives its key', () => {
  assert.equal(parseRecoveryKey(recoveryFileText(KEY, 'recovery-file', 'Recovery file')), KEY);
});
process.exit(failed ? 1 : 0);
