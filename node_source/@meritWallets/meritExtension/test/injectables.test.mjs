// File: test/injectables.test.mjs
// 2026-11-25: what the extension injects into the wallet (src/injectables.ts, transpiled on demand).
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
const { extensionInjectables } = mod.exports;
let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('PASS', name); };

await test('the extension offers copy, open and close', () => assert.deepEqual(Object.keys(extensionInjectables({}).functions).sort(), ['close', 'copyText', 'openUrl']));
await test('copyText writes to the clipboard', async () => {
  const seen = [];
  await extensionInjectables({ clipboard: { writeText: async (t) => { seen.push(t); } } }).functions.copyText('hello');
  assert.deepEqual(seen, ['hello']);
});
await test('copyText says so when there is no clipboard', async () => {
  await assert.rejects(() => extensionInjectables({}).functions.copyText('x'), /no clipboard/);
});
await test('openUrl uses chrome.tabs when there is one, else the page window', () => {
  const tabs = []; const wins = [];
  extensionInjectables({ tabs: { create: (o) => tabs.push(o.url) }, openWindow: (u) => wins.push(u) }).functions.openUrl('https://a.example');
  extensionInjectables({ openWindow: (u) => wins.push(u) }).functions.openUrl('https://b.example');
  assert.deepEqual(tabs, ['https://a.example']);
  assert.deepEqual(wins, ['https://b.example']);
});
await test('close closes the extension page, and does nothing when it cannot', () => {
  let closed = 0;
  extensionInjectables({ closePage: () => { closed++; } }).functions.close();
  extensionInjectables({}).functions.close();
  assert.equal(closed, 1);
});
console.log(`${passed} passed`);
