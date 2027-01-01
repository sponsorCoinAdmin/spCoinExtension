// File: test/injectables.test.mjs
// 2026-11-25: what the Android app injects into the wallet (src/injectables.ts, transpiled on demand).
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
const { androidInjectables } = mod.exports;
let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('PASS', name); };

await test('each bridge method becomes the function of the same name', async () => {
  const seen = [];
  const inj = androidInjectables({ copyText: (t) => seen.push(['copy', t]), openUrl: (u) => seen.push(['open', u]), close: () => seen.push(['close']) });
  await inj.functions.copyText('hello'); inj.functions.openUrl('https://a.example'); inj.functions.close();
  assert.deepEqual(seen, [['copy', 'hello'], ['open', 'https://a.example'], ['close']]);
});
await test('a method the bridge does not have is simply not offered', () => {
  assert.deepEqual(Object.keys(androidInjectables({ close: () => undefined }).functions), ['close']);
  assert.deepEqual(Object.keys(androidInjectables({}).functions), []);
});
await test('arguments reach the device as text', async () => {
  const seen = [];
  await androidInjectables({ copyText: (t) => seen.push(typeof t) }).functions.copyText(42);
  assert.deepEqual(seen, ['string']);
});
console.log(`${passed} passed`);
