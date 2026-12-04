// File: test/backupCodes.test.mjs
//
// The authenticator backup codes (src/security/backupCodes.ts): ten distinct one-time codes, kept only as hashes; a code works once, in any case or spacing. Run: node test/backupCodes.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const src = fs.readFileSync(path.join(HERE, '..', 'src', 'security', 'backupCodes.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const m = { exports: {} };
new Function('module', 'exports', 'crypto', js)(m, m.exports, globalThis.crypto);
const { createBackupCodes, consumeBackupCode, normalizeBackupCode, BACKUP_CODE_COUNT } = m.exports;

let failed = 0;
const test = async (name, fn) => { try { await fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

await test('ten distinct codes in XXXX-XXXX form from the unambiguous alphabet; hashes are not the codes', async () => {
  const { codes, hashes } = await createBackupCodes();
  assert.equal(codes.length, BACKUP_CODE_COUNT);
  assert.equal(new Set(codes).size, BACKUP_CODE_COUNT);
  for (const c of codes) assert.match(c, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(hashes.length, BACKUP_CODE_COUNT);
  for (const h of hashes) assert.match(h, /^[0-9a-f]{64}$/);
  assert.ok(!hashes.some((h) => codes.includes(h)));
});
await test('a code works once; case, dashes and spaces do not matter; the others stay', async () => {
  const { codes, hashes } = await createBackupCodes();
  const left = await consumeBackupCode(hashes, codes[3].toLowerCase().replace('-', ' '));
  assert.equal(left.length, BACKUP_CODE_COUNT - 1);
  assert.equal(await consumeBackupCode(left, codes[3]), undefined);
  assert.equal((await consumeBackupCode(left, codes[4])).length, BACKUP_CODE_COUNT - 2);
});
await test('a wrong or malformed code is refused and nothing is used up', async () => {
  const { hashes } = await createBackupCodes();
  assert.equal(await consumeBackupCode(hashes, 'AAAA-AAAA'), undefined);
  assert.equal(await consumeBackupCode(hashes, '123456'), undefined);
  assert.equal(await consumeBackupCode(hashes, ''), undefined);
  assert.equal(normalizeBackupCode(' ab-cd 12 '), 'ABCD12');
});
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
