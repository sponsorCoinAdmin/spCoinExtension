// File: test/injectables.test.mjs
// 2026-11-25: how the injected options become what the wallet component takes (src/injectables.ts, transpiled on demand).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const js = ts.transpileModule(fs.readFileSync(path.join(here, '..', 'src', 'injectables.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', js)(mod, mod.exports);
const { mountPiecesFromInjectables, mergeInjectables } = mod.exports;
let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('PASS', name); };

await test('nothing injected: nothing is replaced', () => assert.deepEqual(mountPiecesFromInjectables(undefined), {}));
await test('the wallet type comes through', () => assert.equal(mountPiecesFromInjectables({ walletType: 'EXT' }).walletType, 'EXT'));
await test('copyText becomes the platform copy and its answer is awaited', async () => {
  const seen = [];
  const pieces = mountPiecesFromInjectables({ functions: { copyText: async (t) => { seen.push(t); } } });
  await pieces.platform.copyText('hello');
  assert.deepEqual(seen, ['hello']);
});
await test('openUrl becomes the platform open and carries sameTab', async () => {
  const seen = [];
  const pieces = mountPiecesFromInjectables({ functions: { openUrl: (u, o) => { seen.push([u, o]); } } });
  pieces.platform.openUrl('https://example.com', { sameTab: true });
  pieces.platform.openUrl('https://example.org');
  await Promise.resolve();
  assert.deepEqual(seen, [['https://example.com', { sameTab: true }], ['https://example.org', { sameTab: false }]]);
});
await test('a refusing host function never throws into the wallet', async () => {
  const pieces = mountPiecesFromInjectables({ functions: { openUrl: () => { throw new Error('no'); }, close: () => Promise.reject(new Error('no')) } });
  pieces.platform.openUrl('https://example.com');
  pieces.onClose();
  await new Promise((r) => setTimeout(r, 10));
});
await test('close becomes onClose', async () => {
  let closed = 0;
  mountPiecesFromInjectables({ functions: { close: () => { closed++; } } }).onClose();
  assert.equal(closed, 1);
});
await test('other function names are not the wallet platform (they are for the page)', () => {
  const pieces = mountPiecesFromInjectables({ functions: { hostEcho: () => 'x' } });
  assert.equal(pieces.platform, undefined);
  assert.equal(pieces.onClose, undefined);
});
await test('only the host\'s own function names count (nothing inherited)', () => {
  const pieces = mountPiecesFromInjectables({ functions: {} });
  assert.equal(pieces.platform, undefined);
});
await test('a device package lays the app functions over its own, and its type cannot be changed', () => {
  const base = { functions: { copyText: () => 'device', close: () => 'device' }, settings: { a: 1 } };
  const merged = mergeInjectables(base, { walletType: 'WEB', functions: { copyText: () => 'app', hostEcho: () => 'x' }, settings: { b: 2 } }, 'ANDROID');
  assert.equal(merged.walletType, 'ANDROID');
  assert.equal(merged.functions.copyText(), 'app');
  assert.equal(merged.functions.close(), 'device');
  assert.equal(typeof merged.functions.hostEcho, 'function');
  assert.deepEqual(merged.settings, { a: 1, b: 2 });
  assert.deepEqual(mergeInjectables({}, undefined, 'IPHONE'), { walletType: 'IPHONE', settings: {}, functions: {} });
});
console.log(`${passed} passed`);
