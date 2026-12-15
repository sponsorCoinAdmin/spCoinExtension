// File: test/claimListAccount.test.mjs
//
// 2026-11-16, docs/re-architect_WIP/meritFixes.txt ISSUE 1 (docs/re-architect_WIP/claimRewardFixes.txt): the Claim list (Sponsor / Recipient / Agent) was always built for the ACTIVE account, so a Recipient or Agent picked in the Rewards account pill got "No active staked
// sponsorships for this account." The list now follows the picked account: the list mode carries it, the Rewards panel passes it, the list uses it. The claim itself is still sent by the active account's wallet.
// Run: node test/claimListAccount.test.mjs
// MUTANT=modeDropsAccount|panelNotPassing|listIgnoresMode|receiptUsesActive run against deliberately broken copies and must report failures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, '..', 'src');
const m = process.env.MUTANT;
const read = (...p) => fs.readFileSync(path.join(SRC, ...p), 'utf8').split('\r\n').join('\n');
const swap = (text, from, to) => { assert.ok(text.includes(from), 'mutant anchor missing: ' + from); return text.replace(from, to); };

let mode = read('sponsor', 'stakingListMode.ts');
let panel = read('rewards', 'ConnectedRewardsPanel.tsx');
let list = read('sponsor', 'ConnectedSponsorStakingList.tsx');
if (m === 'modeDropsAccount') mode = swap(mode, "role: 'Sponsor' | 'Recipient' | 'Agent'; account?: string }", "role: 'Sponsor' | 'Recipient' | 'Agent' }");
if (m === 'panelNotPassing') panel = swap(panel, "setStakingListMode({ kind: 'claim', role, account: pickedAccountAddr || undefined });", "setStakingListMode({ kind: 'claim', role });");
if (m === 'listIgnoresMode') list = swap(list, "const sponsor = listMode.kind === 'claim' && listMode.account ? listMode.account.trim() : activeAccountAddress;", 'const sponsor = activeAccountAddress;');
if (m === 'receiptUsesActive') list = swap(list, "sponsorAccount && String(sponsorAccount.address ?? '').toLowerCase() === sponsor.toLowerCase() ? {", 'sponsorAccount ? {');

const results = [];
const test = async (name, fn) => { try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

await test('the Claim list mode can carry the account it is for', () => {
  assert.match(mode, /kind: 'claim'; role: 'Sponsor' \| 'Recipient' \| 'Agent'; account\?: string/);
});
await test('the Rewards panel passes the picked account to the Claim list (not only the role)', () => {
  assert.ok(panel.includes("setStakingListMode({ kind: 'claim', role, account: pickedAccountAddr || undefined });"));
});
await test('the Claim list is built for the mode\'s account, else the active account; the Unstake list stays the active account', () => {
  assert.ok(list.includes("const sponsor = listMode.kind === 'claim' && listMode.account ? listMode.account.trim() : activeAccountAddress;"));
  // the unstake opener still sets no account; since 2026-12-02 it asks for the confirmation for unstaking ALL (the list opens straight onto it)
  assert.ok(panel.includes("setStakingListMode({ kind: 'unstake', all: true })"));
  assert.ok(list.includes("confirmAllOnOpen={listMode.kind === 'unstake' && !!listMode.all}"));
});
await test('a Claim list for another account does not label the receipt with the ACTIVE account\'s name and address', () => {
  assert.ok(list.includes("sponsorAccount && String(sponsorAccount.address ?? '').toLowerCase() === sponsor.toLowerCase() ? {"));
});
await test('the claim target is still the list\'s account (who = sponsor) and the hosts take it as the contract argument', () => {
  assert.ok(list.includes('let who = sponsor;'));
  assert.ok(list.includes('await host.claim(method, who'));
});

let failed = 0;
for (const [status, name] of results) { console.log(status + ' ' + name); if (status === 'FAIL') failed++; }
process.exit(failed ? 1 : 0);
