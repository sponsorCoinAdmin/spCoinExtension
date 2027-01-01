// File: test/walletUrl.test.mjs
// 2026-11-25: which wallet page the frame loads and which parent pages a wallet accepts (src/walletUrl.ts, transpiled on demand).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const js = ts.transpileModule(fs.readFileSync(path.join(here, '..', 'src', 'walletUrl.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', js)(mod, mod.exports);
const { resolveWalletUrl, parseAllowedParents } = mod.exports;
const FALLBACK = 'http://localhost:3101/';
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('PASS', name); };

test('no setting and no query: the fallback', () => assert.equal(resolveWalletUrl(undefined, FALLBACK, ''), FALLBACK));
test('a configured https address is used', () => assert.equal(resolveWalletUrl('https://sponsorcoin.org/', FALLBACK, ''), 'https://sponsorcoin.org/'));
test('a configured address that is not http(s) falls back', () => {
  for (const bad of ['javascript:alert(1)', 'file:///c:/x', 'not a url', '   ']) assert.equal(resolveWalletUrl(bad, FALLBACK, ''), FALLBACK, bad);
});
test('a path inside the host own files is accepted (a wallet page bundled with the host)', () => {
  for (const ok of ['./wallet/index.html', '/wallet/index.html', 'wallet/index.html', '../wallet/index.html']) assert.equal(resolveWalletUrl(ok, FALLBACK, ''), ok, ok);
});
test('a configured value that could reach another site is refused', () => {
  for (const bad of ['//evil.com/x', String.raw`\\evil.com\x`, String.raw`\evil.com`, 'javascript:alert(1)', 'data:text/html,x', 'a b', 'wallet:x']) assert.equal(resolveWalletUrl(bad, FALLBACK, ''), FALLBACK, bad);
});
test('?wallet=PORT points at that local port only', () => {
  assert.equal(resolveWalletUrl('https://sponsorcoin.org/', FALLBACK, '?wallet=3100'), 'http://localhost:3100/');
  assert.equal(resolveWalletUrl(undefined, FALLBACK, '?type=EXT&wallet=3200'), 'http://localhost:3200/');
});
test('?wallet= with anything but a port number is ignored (a link can never send the frame to another site)', () => {
  for (const q of ['?wallet=evil.com', '?wallet=http://evil.com', '?wallet=3100/../x', '?wallet=1', '?wallet=99999', '?wallet=']) assert.equal(resolveWalletUrl(undefined, FALLBACK, q), FALLBACK, q);
});
test('allowed parents: a list of http(s) origins', () => assert.deepEqual(parseAllowedParents('http://localhost:3102, https://app.example.com/path', ['x']), ['http://localhost:3102', 'https://app.example.com']));
test('allowed parents: anything not http(s) is dropped; nothing valid means the fallback', () => {
  assert.deepEqual(parseAllowedParents('javascript:alert(1),ftp://x,nonsense', ['http://localhost:3102']), ['http://localhost:3102']);
  assert.deepEqual(parseAllowedParents(undefined, ['http://localhost:3102']), ['http://localhost:3102']);
});
console.log(`${passed} passed`);
