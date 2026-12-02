// File: test/accountRolesRefresh.test.mjs
//
// 2026-11-30 (owner: "is the ACCOUNT_ROLE_COMPONENT refreshed everywhere it is used?"): the wallet header's S R A strip had no refresh of its own, so a refresh (the wallet's refresh button) on a tab with no account panel open never checked the account against the network.
// The wiring, checked in the source text (no React renderer in this suite): the header's hook registers with the refresh bus, determines through the network call that SHARES one run with an open panel's strip, saves only if changed (that call does), and the wallet gives the hook the host's read inputs.
// Run: node test/accountRolesRefresh.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(HERE, '..', 'src', rel), 'utf8').replace(/\r\n/g, '\n');
const hook = read('panels/useAccountRoles.ts');
const wallet = read('MeritWallet.tsx');
const engineRefresh = fs.readFileSync(path.join(HERE, '..', '..', '..', '..', '..', 'spCoinExchangeEngine', 'packages', '@sponsorcoin', 'spcoin-exchange-engine', 'src', 'sponsor', 'accountTypesRefresh.ts'), 'utf8').replace(/\r\n/g, '\n');
const shared = fs.readFileSync(path.join(HERE, '..', '..', '..', '..', '..', 'spCoinExchangeEngine', 'packages', '@sponsorcoin', 'spcoin-exchange-engine', 'src', 'sponsor', 'useSavedAccountRoles.ts'), 'utf8').replace(/\r\n/g, '\n');
const panel = fs.readFileSync(path.join(HERE, '..', '..', '..', '..', '..', 'spCoinPanels', 'packages', '@sponsorcoin', 'spcoin-panels', 'src', 'containers', 'views', 'RoleTableComponent.tsx'), 'utf8').replace(/\r\n/g, '\n');

const results = [];
const test = (name, fn) => { try { fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

test('the header strip registers with the refresh bus and answers it by determining the active account through the network call', () => {
  // 2026-12-01: the refresh is the engine's shared hook (the header and the account panels use the same one)
  assert.match(hook, /useRefreshAccountTypesFromNetwork\(address, chainId, contract, live, setRefreshed\);/);
  assert.match(shared, /useCacheRefreshHandler\(refresh, true\);/);
  assert.match(shared, /await determineAccountTypesFromNetwork\(\s*\[now\.address\]/);
});

test('it only asks when it has an account, a chain, a contract and the host\'s read inputs (nothing is read, and nothing saved, otherwise)', () => {
  assert.match(shared, /if \(!now\.address \|\| !now\.chainId \|\| !now\.contract \|\| !now\.live\) \{/);
});

test('the wallet gives the hook the host\'s read inputs (the same RewardsHost the Rewards panel reads the chain with)', () => {
  assert.match(wallet, /useAccountRoles\(activeAccountEntry\?\.address, appChainId, rewardsHost\?\.contractAddress\(\), rewardsHost \? \{ rpcUrl: rewardsHost\.rpcUrl, accessSource: rewardsHost\.accessSource, readMode: rewardsHost\.readMode \} : undefined\)/);
});

test('the header strip and an open account panel share ONE network run per account (same call, same key)', () => {
  assert.match(engineRefresh, /return shareWhileRunning\(liveRuns, key, \(\) => determineFromNetwork\(list, params, chainId, contract\)\);/);
  assert.match(engineRefresh, /const key = `\$\{chainId\}\|\$\{contract\.toLowerCase\(\)\}\|/);
  assert.match(panel, /useRefreshAccountTypesFromNetwork\(address, readChainId, contractAddr,/, 'the panels strip answers through the same shared hook');
});

test('the dump says what the last refresh did', () => {
  assert.match(hook, /lastRefresh: refreshed \?\? '\(no refresh yet\)'/);
  assert.match(shared, /now\.onResult\?\.\(\{ at: Date\.now\(\), changed: outcome\.changed\.length, unchanged: outcome\.unchanged\.length, failed: outcome\.failed\.length \}\);/);
});

for (const [status, name] of results) console.log(status, name);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
