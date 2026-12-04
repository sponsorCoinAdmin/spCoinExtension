// File: test/testAccounts.test.mjs
//
// 2026-11-19: the Test Accounts tests, moved here from @meritWallets/meritWeb with the code they test (createBrowserTestAccounts). They run a real browser wallet core (meritWeb's own loader) against the test-only API.
// Run: node test/testAccounts.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { load, loadCommon } from '../../meritWeb/test/loader.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
// createBrowserTestAccounts has only type imports, so its transpiled text needs nothing else
const js = ts.transpileModule(fs.readFileSync(path.join(HERE, '..', 'src', 'createBrowserTestAccounts.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function('require', 'module', 'exports', js)(() => ({}), mod, mod.exports);
const testAccounts = mod.exports.createBrowserTestAccounts;

const { createBrowserWallet } = load('createBrowserWallet');
const { HARDHAT_DEV_MNEMONIC } = loadCommon('vault/walletAccounts');

function memoryStorage() {
  let value;
  return { async read() { return value; }, async write(v) { value = JSON.parse(JSON.stringify(v)); }, async clear() { value = undefined; } };
}
function memorySession() {
  let value;
  return { async get() { return value; }, async set(v) { value = v; }, async clear() { value = undefined; } };
}
const fresh = () => createBrowserWallet({ chains: [{ chainId: 31337, rpcUrl: 'http://127.0.0.1:8545' }], storage: memoryStorage(), sessionStore: memorySession() });
const results = [];
const test = async (name, fn) => { try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

await test('test accounts: load adds the 20 Hardhat accounts as imported accounts, announce the change, and unload removes them', async () => {
  const core = fresh();
  await core.onboarding.createWallet('correct horse');
  assert.deepEqual(await testAccounts(core).status(), { loaded: 0, total: 20 });
  const seen = [];
  const off = core.authenticator.onChange((c) => seen.push(c));
  assert.deepEqual(await testAccounts(core).load(), { added: 20 });
  assert.ok(seen.includes('accountsChanged'));
  assert.equal((await testAccounts(core).status()).loaded, 20);
  const list = core.vault.accounts();
  assert.equal(list.length, 21);
  assert.ok(list.filter((a) => a.devOrigin).length >= 20);
  assert.equal((await testAccounts(core).load()).added, 0, 'a second load adds nothing');
  const removed = await testAccounts(core).unload();
  assert.equal(removed.removed, 20);
  assert.equal(core.vault.accounts().length, 1);
  off();
});
await test('test accounts: a wallet made from the Hardhat phrase keeps its test accounts on unload', async () => {
  const core = fresh();
  await core.onboarding.importWallet(HARDHAT_DEV_MNEMONIC, 'correct horse');
  const result = await testAccounts(core).unload();
  assert.equal(result.removed, 0);
  assert.equal(result.kept, 1);
  assert.equal(core.vault.accounts().length, 1);
});
for (const [s, n] of results) console.log(s, n);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
