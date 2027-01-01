// File: test/injectables.test.mjs
// 2026-11-25: what the iPhone app injects into the wallet (src/injectables.ts, transpiled on demand).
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
const { iPhoneInjectables } = mod.exports;
let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('PASS', name); };

await test('copy, open and close are messages to the app', async () => {
  const sent = [];
  const inj = iPhoneInjectables({ postMessage: (m) => sent.push(m) });
  await inj.functions.copyText('hello'); inj.functions.openUrl('https://a.example'); inj.functions.close();
  assert.deepEqual(sent, [{ action: 'copyText', text: 'hello' }, { action: 'openUrl', url: 'https://a.example' }, { action: 'close' }]);
});
await test('arguments reach the app as text', async () => {
  const sent = [];
  await iPhoneInjectables({ postMessage: (m) => sent.push(m) }).functions.copyText(42);
  assert.deepEqual(sent, [{ action: 'copyText', text: '42' }]);
});
await test('the iPhone offers exactly copy, open and close', () => assert.deepEqual(Object.keys(iPhoneInjectables({ postMessage: () => undefined }).functions).sort(), ['close', 'copyText', 'openUrl']));
console.log(`${passed} passed`);
