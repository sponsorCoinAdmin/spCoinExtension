// File: test/recoveryRecord.test.mjs
//
// docs/design/vaultRecoveryDesign.txt tasks R1 to R4 and R10: the version 3 recovery record (the seed phrase is ALWAYS required, plus any ONE extra method) in the crypto, the session and the vault capability, over real WebCrypto and an in-memory store.
// Run: node test/recoveryRecord.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const ts = req('typescript');
const SRC = path.join(HERE, '..', 'src', 'vault');
const cache = new Map();
function load(name) {
  if (cache.has(name)) return cache.get(name).exports;
  const src = fs.readFileSync(path.join(SRC, name + '.ts'), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} };
  cache.set(name, mod);
  new Function('require', 'module', 'exports', js)((spec) => (spec.startsWith('./') ? load(spec.slice(2)) : req(spec)), mod, mod.exports);
  return mod.exports;
}
const C = load('vaultCrypto');
const { createLocalVault, createLocalVaultParts, VaultError } = load('vaultCapability');
const PHRASE = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const phraseMethod = { id: 'phrase', type: 'phrase', secret: PHRASE };
const bytes = () => crypto.getRandomValues(new Uint8Array(32));
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const methods = () => ({
  code: { id: 'recovery-code', type: 'recovery-code', secret: '1153' },
  file: { id: 'file', type: 'recovery-file', secret: C.createRecoveryKeyText() },
  prf: { id: 'prf', type: 'passkey-prf', secret: C.createRecoveryKeyText() },
});

let failed = 0;
const test = async (name, fn) => { try { await fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + (e && e.message)); } };
const rejects = async (p, re) => { try { await p; } catch (e) { if (re) assert.match(String(e.message), re); return; } assert.fail('expected a rejection'); };

await test('every method type recovers K together with the phrase', async () => {
  const k = bytes(); const m = methods();
  const record = await C.createRecoveryRecord(k, phraseMethod, Object.values(m));
  assert.equal(C.recoveryRecordProblem(record), '');
  for (const method of Object.values(m)) assert.ok(same(await C.recoverKeyFromRecord(record, phraseMethod, method), k), method.type);
});

await test('the phrase is always required: a wrong phrase or a wrong extra secret fails, and an extra method alone has no way to recover', async () => {
  const k = bytes(); const m = methods();
  const record = await C.createRecoveryRecord(k, phraseMethod, [m.code, m.file]);
  await rejects(C.recoverKeyFromRecord(record, { ...phraseMethod, secret: PHRASE.replace('about', 'above') }, m.file), /Incorrect password/);
  await rejects(C.recoverKeyFromRecord(record, phraseMethod, { ...m.file, secret: C.createRecoveryKeyText() }), /Incorrect password/);
  await rejects(C.recoverKeyFromRecord(record, phraseMethod, { id: 'nope', type: 'recovery-file', secret: m.file.secret }), /not enrolled/);
  // the two second envelopes carry the same half S2: it alone is not K (it is K xor S1)
  const s2 = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: C.fromBase64(record.second[0].iv) }, await (async () => { const mk = await crypto.subtle.importKey('raw', new TextEncoder().encode('merit-wallet-recovery-v1\0recovery-code\0' + '1153'), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: C.fromBase64(record.second[0].salt), iterations: C.DEFAULT_PBKDF2_ITERATIONS }, mk, { name: 'AES-GCM', length: 256 }, false, ['decrypt']); })(), C.fromBase64(record.second[0].wrapped));
  assert.ok(!same(new Uint8Array(s2), k), 'the second half alone is not the data key');
});

await test('rules: a short chosen code is allowed (the phrase is required too); a short key, a phrase as an extra method, duplicate ids and no extra method are refused', async () => {
  const k = bytes(); const m = methods();
  await C.createRecoveryRecord(k, phraseMethod, [m.code]);
  await rejects(C.createRecoveryRecord(k, phraseMethod, [{ id: 'c', type: 'recovery-code', secret: '12' }]), /at least 4/);
  await rejects(C.createRecoveryRecord(k, phraseMethod, [{ id: 'f', type: 'recovery-file', secret: 'abcd' }]), /128 bits/);
  await rejects(C.createRecoveryRecord(k, phraseMethod, [{ id: 'x', type: 'phrase', secret: PHRASE }]), /cannot be the second part|own id/);
  await rejects(C.createRecoveryRecord(k, phraseMethod, [m.file, m.file]), /unique/);
  await rejects(C.createRecoveryRecord(k, phraseMethod, []), /at least one extra/);
});

await test('adding a method knows only K and the phrase and changes no other envelope; replacing one changes only that envelope and revokes its old secret', async () => {
  const k = bytes(); const m = methods();
  const record = await C.createRecoveryRecord(k, phraseMethod, [m.code]);
  const added = await C.setSecondMethod(record, k, phraseMethod, m.file);
  assert.deepEqual(added.phrase, record.phrase);
  assert.deepEqual(added.second[0], record.second[0]);
  assert.ok(same(await C.recoverKeyFromRecord(added, phraseMethod, m.file), k));
  const newCode = { ...m.code, secret: 'blue-77-river' };
  const replaced = await C.setSecondMethod(added, k, phraseMethod, newCode);
  assert.deepEqual(replaced.second[1], added.second[1]);
  assert.deepEqual(replaced.phrase, added.phrase);
  assert.ok(same(await C.recoverKeyFromRecord(replaced, phraseMethod, newCode), k));
  await rejects(C.recoverKeyFromRecord(replaced, phraseMethod, m.code), /Incorrect password/);
  await rejects(C.setSecondMethod(record, k, { ...phraseMethod, secret: PHRASE.replace('about', 'above') }, m.file), /Incorrect password/);
});

await test('removing a method keeps the others; the last extra method cannot be removed; a malformed record is reported', async () => {
  const k = bytes(); const m = methods();
  let record = await C.createRecoveryRecord(k, phraseMethod, [m.code, m.file]);
  record = C.removeSecondMethod(record, 'recovery-code');
  assert.ok(same(await C.recoverKeyFromRecord(record, phraseMethod, m.file), k));
  assert.throws(() => C.removeSecondMethod(record, 'file'), /at least one extra/);
  assert.throws(() => C.removeSecondMethod(record, 'nope'), /not enrolled/);
  assert.notEqual(C.recoveryRecordProblem({ ...record, phrase: undefined }), '');
  assert.notEqual(C.recoveryRecordProblem({ ...record, second: [] }), '');
  assert.notEqual(C.recoveryRecordProblem({ ...record, second: [record.second[0], record.second[0]] }), '');
  assert.notEqual(C.recoveryRecordProblem(null), '');
});

await test('a tampered envelope fails instead of returning a wrong key', async () => {
  const k = bytes(); const m = methods();
  const record = await C.createRecoveryRecord(k, phraseMethod, [m.file]);
  const wrapped = C.fromBase64(record.second[0].wrapped); wrapped[3] ^= 1;
  await rejects(C.recoverKeyFromRecord({ ...record, second: [{ ...record.second[0], wrapped: C.toBase64(wrapped) }] }, phraseMethod, m.file), /Incorrect password/);
});

// ---- the vault capability over a store
function memStorage() {
  let v;
  return { read: async () => (v ? JSON.parse(JSON.stringify(v)) : undefined), write: async (x) => { v = JSON.parse(JSON.stringify(x)); }, clear: async () => { v = undefined; }, raw: () => v };
}
const pw = (value) => ({ kind: 'password', value });
const codeOf = async (p) => { try { await p; return 'no error'; } catch (e) { return e instanceof VaultError ? e.code : 'other:' + (e && e.message); } };

await test('a new wallet has the version 3 record (phrase + code); adding a recovery file recovers with the phrase and either; the code can be removed once another method exists', async () => {
  const storage = memStorage(); const vault = createLocalVault({ storage, iterations: 1000 });
  const made = await vault.create(pw('password-1'), { recoveryCode: '1153' });
  assert.ok(storage.raw().recoveryV3 && !storage.raw().recovery);
  assert.deepEqual((await vault.listRecoveryMethods()).map((x) => x.type), ['phrase', 'recovery-code']);
  const fileKey = C.createRecoveryKeyText();
  await vault.addRecoveryMethod(pw('password-1'), { id: 'file', type: 'recovery-file', secret: fileKey });
  assert.deepEqual((await vault.listRecoveryMethods()).map((x) => x.type), ['phrase', 'recovery-code', 'recovery-file']);
  vault.lock();
  await vault.recoverWithMethods([{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'file', type: 'recovery-file', secret: fileKey }], 'password-2');
  assert.equal(vault.isUnlocked(), true);
  vault.lock();
  await vault.recoverWithMethods([{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'recovery-code', type: 'recovery-code', secret: '1153' }], 'password-3');
  await vault.removeRecoveryMethod(pw('password-3'), 'recovery-code');
  assert.deepEqual((await vault.listRecoveryMethods()).map((x) => x.type), ['phrase', 'recovery-file']);
  assert.equal(await codeOf(vault.removeRecoveryMethod(pw('password-3'), 'file')), 'other:A wallet needs at least one extra recovery method besides the Secret Recovery Phrase. Add another first.');
  assert.equal(await codeOf(vault.addRecoveryMethod(pw('wrong-password'), { id: 'x', type: 'recovery-file', secret: C.createRecoveryKeyText() })), 'wrong_credential');
  vault.lock();
  await rejects(vault.recoverWithMethods([{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'recovery-code', type: 'recovery-code', secret: '1153' }], 'password-4'));
  await rejects(vault.recoverWithMethods([{ id: 'recovery-code', type: 'recovery-code', secret: '1153' }, { id: 'file', type: 'recovery-file', secret: fileKey }], 'password-4'), /Secret Recovery Phrase/);
});

await test('migration at unlock: a wallet on the older any-two record that kept its code moves to version 3 (older record dropped) and still recovers; one that never kept its code stays as it was', async () => {
  for (const kept of [true, false]) {
    const storage = memStorage();
    const parts = createLocalVaultParts({ storage, iterations: 1000 });
    const vault = parts.vault;
    const made = await vault.create(pw('password-1'), { recoveryCode: '1153' });
    // turn the wallet into one made before 2026-12-04: the older any-two list, no version 3 record
    await parts.session.enrollRecovery('password-1', [{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'recovery-code', type: 'recovery-code', secret: '1153' }], { replace: true });
    const stored = storage.raw(); delete stored.recoveryV3; await storage.write(stored);
    if (!kept) await parts.accounts.clearRecoveryCode();
    assert.ok(storage.raw().recovery && !storage.raw().recoveryV3);
    vault.lock();
    await vault.unlock(pw('password-1'));
    if (kept) assert.ok(storage.raw().recoveryV3 && !storage.raw().recovery, 'migrated');
    else assert.ok(storage.raw().recovery && !storage.raw().recoveryV3, 'left as it was');
    vault.lock();
    await vault.recoverWithMethods([{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'recovery-code', type: 'recovery-code', secret: '1153' }], 'password-2');
    assert.equal(vault.isUnlocked(), true);
  }
});

await test('a wallet on the older record that never kept its code keeps that code working when a recovery file is added', async () => {
  const storage = memStorage(); const parts = createLocalVaultParts({ storage, iterations: 1000 }); const vault = parts.vault;
  const made = await vault.create(pw('password-1'), { recoveryCode: '1153' });
  await parts.session.enrollRecovery('password-1', [{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'recovery-code', type: 'recovery-code', secret: '1153' }], { replace: true });
  const stored = storage.raw(); delete stored.recoveryV3; await storage.write(stored);
  await parts.accounts.clearRecoveryCode();
  const fileKey = C.createRecoveryKeyText();
  await vault.addRecoveryMethod(pw('password-1'), { id: 'file', type: 'recovery-file', secret: fileKey });
  assert.ok(storage.raw().recoveryV3 && storage.raw().recovery, 'both records');
  vault.lock();
  await vault.recoverWithMethods([{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'file', type: 'recovery-file', secret: fileKey }], 'password-2');
  vault.lock();
  await vault.recoverWithMethods([{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'recovery-code', type: 'recovery-code', secret: '1153' }], 'password-3');
  assert.equal(vault.isUnlocked(), true);
});

await test('a backup file carries the version 3 record and restores; a backup with a damaged record is refused', async () => {
  const storage = memStorage(); const vault = createLocalVault({ storage, iterations: 1000 });
  const made = await vault.create(pw('password-1'), { recoveryCode: '1153' });
  const backup = await vault.exportBackup(pw('password-1'));
  assert.ok(JSON.parse(backup).vault.recoveryV3);
  const other = createLocalVault({ storage: memStorage(), iterations: 1000 });
  await other.importBackup(backup, pw('password-1'));
  other.lock();
  await other.recoverWithMethods([{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'recovery-code', type: 'recovery-code', secret: '1153' }], 'password-2');
  const bad = JSON.parse(backup); delete bad.vault.recoveryV3.phrase;
  assert.equal(await codeOf(createLocalVault({ storage: memStorage(), iterations: 1000 }).importBackup(JSON.stringify(bad), pw('password-1'))), 'invalid_backup');
});

await test('a store that hands objects back with their keys in another order (chrome.storage in the extension) still accepts a new recovery method: the read-back compares values, not key order', async () => {
  const reorder = (value) => (Array.isArray(value) ? value.map(reorder) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).reverse().map(([k, v]) => [k, reorder(v)])) : value);
  let v;
  const storage = { read: async () => (v ? reorder(JSON.parse(JSON.stringify(v))) : undefined), write: async (x) => { v = JSON.parse(JSON.stringify(x)); }, clear: async () => { v = undefined; } };
  const vault = createLocalVault({ storage, iterations: 1000 });
  const made = await vault.create(pw('password-1'), { recoveryCode: '1153' });
  const fileKey = C.createRecoveryKeyText();
  await vault.addRecoveryMethod(pw('password-1'), { id: 'file', type: 'recovery-file', secret: fileKey });
  vault.lock();
  await vault.recoverWithMethods([{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'file', type: 'recovery-file', secret: fileKey }], 'password-2');
  assert.equal(vault.isUnlocked(), true);
});

await test('adding a recovery key with the SAME id replaces it: the old key stops working, the new one works, and there is still one method of that kind', async () => {
  const storage = memStorage(); const vault = createLocalVault({ storage, iterations: 1000 });
  await vault.create(pw('password-1'), { recoveryCode: '1153' });
  const first = C.createRecoveryKeyText(); const second = C.createRecoveryKeyText();
  await vault.addRecoveryMethod(pw('password-1'), { id: 'file', type: 'recovery-file', secret: first });
  await vault.addRecoveryMethod(pw('password-1'), { id: 'file', type: 'recovery-file', secret: second });
  assert.equal((await vault.listRecoveryMethods()).filter((x) => x.type === 'recovery-file').length, 1);
  assert.equal(await vault.checkRecoveryMethod(pw('password-1'), { id: 'file', type: 'recovery-file', secret: second }), true);
  assert.equal(await vault.checkRecoveryMethod(pw('password-1'), { id: 'file', type: 'recovery-file', secret: first }), false);
});

await test('no password while unlocked (owner: no password box on the recovery pages): add, test, replace and remove a method and update the one-time code with NO credential; a locked wallet refuses; a wrong password that IS given is still refused', async () => {
  const storage = memStorage(); const vault = createLocalVault({ storage, iterations: 1000 });
  const made = await vault.create(pw('password-1'), { recoveryCode: '1153' });
  const first = C.createRecoveryKeyText(); const second = C.createRecoveryKeyText();
  await vault.addRecoveryMethod(undefined, { id: 'file', type: 'recovery-file', secret: first });
  assert.equal(await vault.checkRecoveryMethod(undefined, { id: 'file', type: 'recovery-file', secret: first }), true);
  await vault.addRecoveryMethod(null, { id: 'file', type: 'recovery-file', secret: second });
  assert.equal(await vault.checkRecoveryMethod(undefined, { id: 'file', type: 'recovery-file', secret: first }), false);
  assert.equal(await vault.checkRecoveryMethod(undefined, { id: 'file', type: 'recovery-file', secret: second }), true);
  await vault.updateRecoveryCode(undefined, '7788 9900');
  assert.equal(await codeOf(vault.addRecoveryMethod(pw('wrong-password'), { id: 'x', type: 'recovery-file', secret: C.createRecoveryKeyText() })), 'wrong_credential');
  await vault.addRecoveryMethod(undefined, { id: 'extra', type: 'recovery-file', secret: C.createRecoveryKeyText() });
  await vault.removeRecoveryMethod(undefined, 'extra');
  assert.deepEqual((await vault.listRecoveryMethods()).map((x) => x.id), ['phrase', 'recovery-code', 'file']);
  vault.lock();
  assert.equal(await codeOf(vault.addRecoveryMethod(undefined, { id: 'late', type: 'recovery-file', secret: C.createRecoveryKeyText() })), 'locked');
  // the changes really took: recovery with the phrase plus the replaced file key, then the new code
  await vault.recoverWithMethods([{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'file', type: 'recovery-file', secret: second }], 'password-2');
  assert.equal(vault.isUnlocked(), true);
  vault.lock();
  await vault.recoverWithMethods([{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'recovery-code', type: 'recovery-code', secret: '7788 9900' }], 'password-3');
  assert.equal(vault.isUnlocked(), true);
});

await test('recovery without the seed phrase accepts personal questions as one of the two methods', async () => {
  const k = bytes(); const m = methods();
  const questions = { id: 'personal-questions', type: 'personal-questions', secret: C.createRecoveryKeyText() };
  const on = await C.enablePhraseFree(await C.createRecoveryRecord(k, phraseMethod, [m.code, questions]), phraseMethod, m.code, questions);
  assert.equal(C.recoveryRecordProblem(on), '');
  assert.ok(same(await C.recoverKeyWithoutPhrase(on, questions, m.code), k));
  await rejects(C.recoverKeyWithoutPhrase(on, m.code, { ...questions, secret: C.createRecoveryKeyText() }), /Incorrect password/);
});

await test('recovery WITHOUT the seed phrase (owner): off by default; turned on with two methods it recovers K from those two alone (either order); one method, a wrong secret, or a third method gets nothing; replacing or removing one of the two drops it', async () => {
  const k = bytes(); const m = methods();
  const base = await C.createRecoveryRecord(k, phraseMethod, [m.code, m.file, m.prf]);
  assert.equal(C.phraseFreePair(base), undefined);
  await rejects(C.recoverKeyWithoutPhrase(base, m.code, m.file), /not turned on/);
  const on = await C.enablePhraseFree(base, phraseMethod, m.code, m.file);
  assert.deepEqual(C.phraseFreePair(on).map((x) => x.id).sort(), ['file', 'recovery-code']);
  assert.equal(C.recoveryRecordProblem(on), '');
  assert.ok(same(await C.recoverKeyWithoutPhrase(on, m.code, m.file), k));
  assert.ok(same(await C.recoverKeyWithoutPhrase(on, m.file, m.code), k));
  await rejects(C.recoverKeyWithoutPhrase(on, m.code, { ...m.file, secret: C.createRecoveryKeyText() }), /Incorrect password/);
  await rejects(C.recoverKeyWithoutPhrase(on, m.code, m.prf), /two recovery methods you chose/);
  await rejects(C.recoverKeyWithoutPhrase(on, m.code, m.code), /two recovery methods you chose/);
  // the normal route is untouched
  assert.ok(same(await C.recoverKeyFromRecord(on, phraseMethod, m.file), k));
  // the phrase and both secrets are checked when turning it on
  await rejects(C.enablePhraseFree(base, { ...phraseMethod, secret: 'wrong phrase words here' }, m.code, m.file), /Incorrect password/);
  await rejects(C.enablePhraseFree(base, phraseMethod, m.code, { ...m.file, secret: C.createRecoveryKeyText() }), /Incorrect password/);
  await rejects(C.enablePhraseFree(base, phraseMethod, m.code, m.code), /two different/);
  // replacing or removing one of the two drops it; replacing a method outside the pair keeps it
  assert.equal(C.phraseFreePair(await C.setSecondMethod(on, k, phraseMethod, { ...m.file, secret: C.createRecoveryKeyText() })), undefined);
  assert.equal(C.phraseFreePair(C.removeSecondMethod(on, 'file')), undefined);
  assert.ok(C.phraseFreePair(await C.setSecondMethod(on, k, phraseMethod, { ...m.prf, secret: C.createRecoveryKeyText() })));
  assert.equal(C.phraseFreePair(C.disablePhraseFree(on)), undefined);
  // a damaged pair is refused as a record
  assert.match(C.recoveryRecordProblem({ ...on, pair: { ...on.pair, ids: ['file', 'nope'] } }), /damaged/);
});

await test('the vault: turn recovery without the seed phrase on with NO password while unlocked; recover with the two methods and NO phrase; one method alone and a switched-off wallet refuse; off again', async () => {
  const storage = memStorage(); const vault = createLocalVault({ storage, iterations: 1000 });
  const made = await vault.create(pw('password-1'), { recoveryCode: '1153' });
  const file = C.createRecoveryKeyText();
  await vault.addRecoveryMethod(undefined, { id: 'file', type: 'recovery-file', secret: file });
  assert.deepEqual(await vault.phraseFreeRecoveryMethods(), []);
  await vault.enablePhraseFreeRecovery(undefined, [{ id: 'recovery-code', type: 'recovery-code', secret: '1153' }, { id: 'file', type: 'recovery-file', secret: file }]);
  assert.deepEqual((await vault.phraseFreeRecoveryMethods()).map((x) => x.id).sort(), ['file', 'recovery-code']);
  vault.lock();
  assert.deepEqual((await vault.phraseFreeRecoveryMethods()).map((x) => x.id).sort(), ['file', 'recovery-code'], 'readable while locked');
  await rejects(vault.recoverWithoutPhrase([{ id: 'file', type: 'recovery-file', secret: file }], 'password-2'), /two recovery methods/);
  await rejects(vault.recoverWithoutPhrase([{ id: 'recovery-code', type: 'recovery-code', secret: '9999' }, { id: 'file', type: 'recovery-file', secret: file }], 'password-2'), /./);
  assert.equal(vault.isUnlocked(), false);
  await vault.recoverWithoutPhrase([{ id: 'recovery-code', type: 'recovery-code', secret: '1153' }, { id: 'file', type: 'recovery-file', secret: file }], 'password-2');
  assert.equal(vault.isUnlocked(), true);
  assert.equal(await vault.revealRecoveryPhrase(pw('password-2')), made.recoveryPhrase, 'the same wallet, phrase intact');
  vault.lock();
  await vault.unlock(pw('password-2'));
  await vault.disablePhraseFreeRecovery(undefined);
  assert.deepEqual(await vault.phraseFreeRecoveryMethods(), []);
  vault.lock();
  await rejects(vault.recoverWithoutPhrase([{ id: 'recovery-code', type: 'recovery-code', secret: '1153' }, { id: 'file', type: 'recovery-file', secret: file }], 'password-3'), /not turned on/);
  // the phrase route still works
  await vault.recoverWithMethods([{ id: 'phrase', type: 'phrase', secret: made.recoveryPhrase }, { id: 'file', type: 'recovery-file', secret: file }], 'password-4');
  assert.equal(vault.isUnlocked(), true);
});

await test('two recovery passkeys (phone and laptop): each is its own method, and the two together recover without the seed phrase', async () => {
  const k = bytes(); const m = methods();
  const a = { ...m.prf, id: 'passkey', secret: C.createRecoveryKeyText() };
  const b = { ...m.prf, id: 'passkey-2', secret: C.createRecoveryKeyText() };
  let rec = await C.createRecoveryRecord(k, phraseMethod, [a]);
  rec = await C.setSecondMethod(rec, k, phraseMethod, b);
  assert.deepEqual(C.recordMethods(rec).map((x) => x.id), ['phrase', 'passkey', 'passkey-2']);
  const on = await C.enablePhraseFree(rec, phraseMethod, a, b);
  assert.deepEqual(Buffer.from(await C.recoverKeyWithoutPhrase(on, b, a)), Buffer.from(k));
  assert.equal(C.phraseFreePair(C.removeSecondMethod(on, 'passkey-2')), undefined);
});

await test('2026-12-05: the personal-questions type (a random key) is a second method: with the phrase it recovers K, and without the right key it does not', async () => {
  const k = bytes(); const key = C.createRecoveryKeyText();
  const q = { id: 'personal-questions', type: 'personal-questions', secret: key };
  const record = await C.createRecoveryRecord(k, phraseMethod, [q]);
  assert.equal(C.recoveryRecordProblem(record), '');
  assert.ok(same(await C.recoverKeyFromRecord(record, phraseMethod, q), k));
  await rejects(C.recoverKeyFromRecord(record, phraseMethod, { ...q, secret: C.createRecoveryKeyText() }), /Incorrect password/);
});

await test('2026-12-05: verifyCredential checks the password WITHOUT unlocking: a wrong one is refused, the right one passes, and the vault stays locked', async () => {
  const storage = memStorage(); const vault = createLocalVault({ storage, iterations: 1000 });
  await vault.create(pw('password-1'), { recoveryCode: '1153' });
  vault.lock();
  assert.equal(vault.isUnlocked(), false);
  assert.equal(await codeOf(vault.verifyCredential(pw('wrong-password'))), 'wrong_credential');
  assert.equal(await codeOf(vault.verifyCredential(pw('password-1'))), 'no error');
  assert.equal(vault.isUnlocked(), false);
  await vault.unlock(pw('password-1'));
  assert.equal(vault.isUnlocked(), true);
});

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
