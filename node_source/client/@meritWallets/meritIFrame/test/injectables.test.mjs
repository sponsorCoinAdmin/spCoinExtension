// File: test/injectables.test.mjs
// 2026-11-25: the call action's checks (src/protocol.ts) and the framed wallet's injectables (src/injectables.ts), each transpiled on demand.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const load = (file) => {
  const js = ts.transpileModule(fs.readFileSync(path.join(here, '..', 'src', file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', js)(mod, mod.exports, () => ({}));
  return mod.exports;
};
const { validateRequest, FRAME_ACTIONS } = load('protocol.ts');
const { buildInjectables, customFunctionNames } = load('injectables.ts');
let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('PASS', name); };

await test('call is a known action', () => assert.ok(FRAME_ACTIONS.includes('call')));
await test('a good call is accepted', () => assert.equal(validateRequest('call', { name: 'hostEcho', args: ['hi', 1, null, { a: [true] }] }), undefined));
await test('a call with no args list, or a bad name, is refused', () => {
  for (const payload of [{ name: 'hostEcho' }, { name: '', args: [] }, { name: '1abc', args: [] }, { name: 'a b', args: [] }, { name: 'x'.repeat(65), args: [] }, { name: 'a-b', args: [] }, {}, { name: 5, args: [] }]) {
    assert.notEqual(validateRequest('call', payload), undefined, JSON.stringify(payload));
  }
});
await test('the four named actions cannot be called by name', () => {
  for (const name of ['copyText', 'openUrl', 'close', 'resize']) assert.notEqual(validateRequest('call', { name, args: [] }), undefined, name);
});
await test('a call is limited to 16 arguments and 100,000 characters', () => {
  assert.equal(validateRequest('call', { name: 'f', args: new Array(16).fill(0) }), undefined);
  assert.notEqual(validateRequest('call', { name: 'f', args: new Array(17).fill(0) }), undefined);
  assert.notEqual(validateRequest('call', { name: 'f', args: ['x'.repeat(100_001)] }), undefined);
});
await test('custom function names exclude the well-known ones', () => {
  assert.deepEqual(customFunctionNames({ copyText() {}, openUrl() {}, close() {}, hostEcho() {}, hostInfo() {} }), ['hostEcho', 'hostInfo']);
  assert.deepEqual(customFunctionNames(undefined), []);
});
await test('a framed wallet gets the type, the settings and a stub for each custom function', async () => {
  const calls = [];
  const inj = buildInjectables({ walletType: 'EXT', settings: { chains: [1, 8453] }, functionNames: ['hostEcho', 'hostInfo'] }, async (name, args) => { calls.push([name, args]); return `answer:${name}`; });
  assert.equal(inj.walletType, 'EXT');
  assert.deepEqual(inj.settings, { chains: [1, 8453] });
  assert.deepEqual(Object.keys(inj.functions).sort(), ['hostEcho', 'hostInfo']);
  assert.equal(await inj.functions.hostEcho('a', 2), 'answer:hostEcho');
  assert.deepEqual(calls, [['hostEcho', ['a', 2]]]);
});
await test('the well-known stubs come from the bridge and a custom name can never replace them', async () => {
  const seen = [];
  const inj = buildInjectables({ walletType: 'WEB', functionNames: ['copyText', 'close', 'other'] }, async () => 'x', { copyText: (t) => { seen.push(t); } });
  inj.functions.copyText('t');
  assert.deepEqual(seen, ['t']);
  assert.equal(inj.functions.close, undefined);
  assert.equal(typeof inj.functions.other, 'function');
});
console.log(`${passed} passed`);
