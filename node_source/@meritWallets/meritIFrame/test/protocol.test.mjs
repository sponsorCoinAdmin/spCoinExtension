// File: test/protocol.test.mjs
//
// 2026-11-24: the frame protocol's pure checks (run after `npm run build`): the message shape, the embed address, and what a parent will agree to do for a framed wallet.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// protocol.ts has no imports: it is transpiled on demand and run, so the test needs no build step (the same approach as meritWeb's tests)
const here = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const source = fs.readFileSync(path.join(here, '..', 'src', 'protocol.ts'), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', js)(mod, mod.exports);
const { frameMessage, isFrameMessage, embedUrl, validateRequest, FRAME_ACTIONS } = mod.exports;

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('PASS', name); };

test('a frame message is recognised; anything else is not', () => {
  assert.equal(isFrameMessage(frameMessage({ kind: 'hello' })), true);
  assert.equal(isFrameMessage({ kind: 'hello' }), false);
  assert.equal(isFrameMessage(null), false);
  assert.equal(isFrameMessage('merit-frame'), false);
  assert.equal(isFrameMessage({ protocol: 'merit-frame', version: 99, kind: 'hello' }), false);
});

test('embedUrl asks the wallet to wait for its parent and keeps the rest of the address', () => {
  assert.equal(embedUrl('http://localhost:3100/'), 'http://localhost:3100/?embed=1');
  assert.equal(embedUrl('http://localhost:3100/x?a=1'), 'http://localhost:3100/x?a=1&embed=1');
});

test('the actions are exactly copyText, openUrl, close, resize and call', () => {
  assert.deepEqual([...FRAME_ACTIONS], ['copyText', 'openUrl', 'close', 'resize', 'call']);
});

test('an unknown action is refused', () => {
  assert.match(validateRequest('signTransaction', {}), /unknown action/);
  assert.match(validateRequest('eval', { code: '1' }), /unknown action/);
});

test('copyText needs text and is capped', () => {
  assert.equal(validateRequest('copyText', { text: 'hello' }), undefined);
  assert.match(validateRequest('copyText', {}), /needs text/);
  assert.match(validateRequest('copyText', { text: 'x'.repeat(10001) }), /limited/);
});

test('openUrl allows http, https and mailto only', () => {
  assert.equal(validateRequest('openUrl', { url: 'https://sponsorcoin.org/' }), undefined);
  assert.equal(validateRequest('openUrl', { url: 'http://localhost:3000' }), undefined);
  assert.equal(validateRequest('openUrl', { url: 'mailto:a@b.c' }), undefined);
  assert.match(validateRequest('openUrl', { url: 'javascript:alert(1)' }), /not allowed/);
  assert.match(validateRequest('openUrl', { url: 'data:text/html,<b>x</b>' }), /not allowed/);
  assert.match(validateRequest('openUrl', { url: 'file:///etc/passwd' }), /not allowed/);
  assert.match(validateRequest('openUrl', { url: 'not a url' }), /valid address/);
  assert.match(validateRequest('openUrl', {}), /needs a url/);
});

test('close needs nothing', () => {
  assert.equal(validateRequest('close', {}), undefined);
  assert.equal(validateRequest('close', undefined), undefined);
});

test('resize needs a sane width or height', () => {
  assert.equal(validateRequest('resize', { height: 800 }), undefined);
  assert.equal(validateRequest('resize', { width: 420, height: 780 }), undefined);
  assert.match(validateRequest('resize', {}), /needs a width or a height/);
  assert.match(validateRequest('resize', { height: 10 }), /from 200 to 4000/);
  assert.match(validateRequest('resize', { height: 99999 }), /from 200 to 4000/);
  assert.match(validateRequest('resize', { width: 'wide' }), /from 200 to 4000/);
  assert.match(validateRequest('resize', { height: NaN }), /from 200 to 4000/);
});

console.log(`${passed} passed`);
