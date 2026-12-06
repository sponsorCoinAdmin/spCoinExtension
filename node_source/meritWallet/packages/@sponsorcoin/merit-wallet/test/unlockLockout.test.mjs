// File: test/unlockLockout.test.mjs
//
// The failed-attempt lockout (src/security/unlockLockout.ts) and the second step's use of it. Run: node test/unlockLockout.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const ts = req('typescript');
const load = (...parts) => {
  const src = fs.readFileSync(path.join(HERE, '..', 'src', ...parts), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const m = { exports: {} };
  new Function('require', 'module', 'exports', js)(req, m, m.exports);
  return m.exports;
};
const L = load('security', 'unlockLockout.ts');

let failed = 0;
const test = async (name, fn) => { try { await fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };
const memoryGuard = (clock) => { let state = { ...L.NO_LOCKOUT }; return L.createLockoutGuard({ read: () => state, write: (s) => { state = s; } }, () => clock.now); };

await test('the first five wrong tries are free; the sixth waits 30 seconds, then 60, 120, up to 15 minutes', () => {
  let s = L.NO_LOCKOUT;
  for (let i = 0; i < L.FREE_ATTEMPTS; i++) { s = L.recordFailure(s, 1000); assert.equal(L.remainingMs(s, 1000), 0); }
  s = L.recordFailure(s, 1000); assert.equal(L.remainingMs(s, 1000), 30_000);
  s = L.recordFailure(s, 1000); assert.equal(L.remainingMs(s, 1000), 60_000);
  s = L.recordFailure(s, 1000); assert.equal(L.remainingMs(s, 1000), 120_000);
  for (let i = 0; i < 30; i++) s = L.recordFailure(s, 1000);
  assert.equal(L.remainingMs(s, 1000), L.MAX_DELAY_MS);
});
await test('the wait runs out with the clock; the message names seconds or minutes', () => {
  const s = L.recordFailure({ fails: L.FREE_ATTEMPTS, until: 0 }, 0);
  assert.equal(L.remainingMs(s, 30_000), 0);
  assert.equal(L.lockoutMessage(30_000), 'Too many attempts. Try again in 30 seconds.');
  assert.equal(L.lockoutMessage(1), 'Too many attempts. Try again in 1 second.');
  assert.equal(L.lockoutMessage(120_000), 'Too many attempts. Try again in 2 minutes.');
});
await test('the guard blocks after the free tries, clears when the wait is over, and one pass clears the count', () => {
  const clock = { now: 0 };
  const guard = memoryGuard(clock);
  for (let i = 0; i < L.FREE_ATTEMPTS; i++) { assert.equal(guard.blocked(), ''); guard.failed(); }
  assert.equal(guard.blocked(), '');
  guard.failed();
  assert.equal(guard.blocked(), 'Too many attempts. Try again in 30 seconds.');
  clock.now = 31_000;
  assert.equal(guard.blocked(), '');
  guard.failed();
  assert.equal(guard.blocked(), 'Too many attempts. Try again in 60 seconds.'.replace('60 seconds', '1 minute'));
  clock.now = 200_000;
  guard.passed();
  guard.failed();
  assert.equal(guard.blocked(), '', 'the count started again');
});
await test('the platform store keeps the count across a reopen and survives bad stored text', () => {
  const kv = new Map();
  const storage = { get: (k) => kv.get(k) ?? null, set: (k, v) => { kv.set(k, v); } };
  const a = L.createLockoutGuard(L.platformLockoutStore(storage), () => 0);
  for (let i = 0; i < L.FREE_ATTEMPTS + 1; i++) a.failed();
  const reopened = L.createLockoutGuard(L.platformLockoutStore(storage), () => 1000);
  assert.equal(reopened.blocked(), 'Too many attempts. Try again in 29 seconds.');
  kv.set([...kv.keys()][0], 'not json');
  assert.equal(L.createLockoutGuard(L.platformLockoutStore(storage), () => 1000).blocked(), '');
});
process.exit(failed ? 1 : 0);
