// File: test/securityKey.test.mjs
//
// A hardware security key as a sign-in passkey (src/security/passkey.ts): the options sent to the browser. A fake credential store records them; no real key is touched. Run: node test/securityKey.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const ts = req('typescript');
const src = fs.readFileSync(path.join(HERE, '..', 'src', 'security', 'passkey.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const m = { exports: {} };
new Function('require', 'module', 'exports', 'crypto', js)(req, m, m.exports, globalThis.crypto);
const { registerPasskey, assertPasskey } = m.exports;

let failed = 0;
const test = async (name, fn) => { try { await fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };
const fake = () => {
  const seen = { create: undefined, get: undefined };
  return {
    seen,
    create: async (o) => { seen.create = o.publicKey; return { rawId: new Uint8Array([1, 2, 3]).buffer, response: {} }; },
    get: async (o) => { seen.get = o.publicKey; return {}; },
  };
};
const user = { id: 'acct', name: 'acct' };

await test('a security key is made as a roaming authenticator with the security-key hint, and is marked as one', async () => {
  const c = fake();
  const made = await registerPasskey(user, c, undefined, 'security-key');
  assert.equal(c.seen.create.authenticatorSelection.authenticatorAttachment, 'cross-platform');
  assert.equal(c.seen.create.authenticatorSelection.userVerification, 'discouraged');
  assert.deepEqual(c.seen.create.hints, ['security-key']);
  assert.equal(made.kind, 'security-key');
});
await test('a device passkey is unchanged: platform authenticator, this-device hint, no kind marker', async () => {
  const c = fake();
  const made = await registerPasskey(user, c);
  assert.equal(c.seen.create.authenticatorSelection.authenticatorAttachment, 'platform');
  assert.deepEqual(c.seen.create.hints, ['client-device']);
  assert.equal(made.kind, undefined);
});
await test('signing in with only device passkeys still demands verification and shows this device only', async () => {
  const c = fake();
  assert.equal(await assertPasskey(['AQID'], c), true);
  assert.equal(c.seen.get.userVerification, 'required');
  assert.deepEqual(c.seen.get.hints, ['client-device']);
});
await test('signing in when a security key is registered offers keys too: no this-device hint, verification preferred', async () => {
  const c = fake();
  assert.equal(await assertPasskey(['AQID', 'BAUG'], c, undefined, true), true);
  assert.equal(c.seen.get.userVerification, 'preferred');
  assert.equal(c.seen.get.hints, undefined);
  assert.equal(c.seen.get.allowCredentials.length, 2);
});
process.exit(failed ? 1 : 0);
