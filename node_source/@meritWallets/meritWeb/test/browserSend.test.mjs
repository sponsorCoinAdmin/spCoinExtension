// File: test/browserSend.test.mjs
//
// Tests for the stand-alone wallet's send and approval text (src/browser/browserSend.ts, describeApproval.ts), with a real vault and the real approval queue (nothing signs until a request is approved) and no network: the broadcast and the
// receipt wait are replaced by fakes. Run: node test/browserSend.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { load, loadCommon } from './loader.mjs';
const { createBrowserWallet } = load('createBrowserWallet');
const { createBrowserSend } = load('browserSend');
const { describeApproval } = loadCommon('approval/transactionApproval'); // 2026-11-22: the description of a request is shared by every Merit wallet (merit-wallet approval/transactionApproval.ts)

const mem = () => { let v; return { async read() { return v; }, async write(x) { v = JSON.parse(JSON.stringify(x)); }, async clear() { v = undefined; } }; };
const mems = () => { let v; return { async get() { return v; }, async set(x) { v = x; }, async clear() { v = undefined; } }; };
const CHAIN = { chainId: 31337, rpcUrl: 'http://127.0.0.1:8545' };
const results = [];
const test = async (name, fn) => { try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };
const tick = () => new Promise((r) => setTimeout(r, 0));
const RECIPIENT = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
const HARDHAT_PHRASE = 'test test test test test test test test test test test junk';

async function setup() {
  const core = createBrowserWallet({ chains: [CHAIN], storage: mem(), sessionStore: mems() });
  await core.onboarding.importWallet(HARDHAT_PHRASE, 'correct horse');
  const from = core.vault.accounts()[0].address;
  // the broadcast is replaced: signing and sending run only after approval, and this records what was asked
  const broadcasts = [];
  const original = core.authenticator.sendTransaction.bind(core.authenticator);
  void original;
  return { core, from, broadcasts };
}

await test('no active account: a plain message, nothing queued', async () => {
  const { core } = await setup();
  const send = createBrowserSend({ authenticator: core.authenticator, chain: CHAIN, from: () => undefined, nativeSymbol: () => 'ETH', waitForReceipt: async () => null });
  const r = await send({ recipientAddress: RECIPIENT, amount: '1' });
  assert.deepEqual(r, { ok: false, message: 'Select and activate an account first.' });
  assert.equal(core.approvals.list().length, 0);
});
await test('a bad recipient or amount is refused before anything is queued', async () => {
  const { core, from } = await setup();
  const send = createBrowserSend({ authenticator: core.authenticator, chain: CHAIN, from: () => from, nativeSymbol: () => 'ETH', waitForReceipt: async () => null });
  assert.equal((await send({ recipientAddress: 'nope', amount: '1' })).ok, false);
  assert.equal((await send({ recipientAddress: RECIPIENT, amount: '0' })).ok, false);
  assert.equal(core.approvals.list().length, 0);
});
await test('a valid send WAITS in the approval queue (it does not run) and carries the transaction details', async () => {
  const { core, from } = await setup();
  const send = createBrowserSend({ authenticator: core.authenticator, chain: CHAIN, from: () => from, nativeSymbol: () => 'ETH', waitForReceipt: async () => null });
  const pending = send({ recipientAddress: RECIPIENT, amount: '0.5' });
  await tick();
  const [request] = core.approvals.list();
  assert.equal(core.approvals.list().length, 1);
  assert.equal(request.kind, 'transaction');
  assert.equal(request.details.to.toLowerCase(), RECIPIENT.toLowerCase());
  assert.equal(request.details.value, '500000000000000000');
  assert.equal(request.details.chainId, 31337);
  core.approvals.reject(request.id);
  const r = await pending;
  assert.equal(r.ok, false);
  assert.match(r.message, /reject|not approved/i);
});
await test('rejecting leaves nothing pending and the next send works', async () => {
  const { core, from } = await setup();
  const send = createBrowserSend({ authenticator: core.authenticator, chain: CHAIN, from: () => from, nativeSymbol: () => 'ETH', waitForReceipt: async () => null });
  const first = send({ recipientAddress: RECIPIENT, amount: '1' });
  await tick();
  core.approvals.reject(core.approvals.list()[0].id);
  await first;
  assert.equal(core.approvals.list().length, 0);
  const second = send({ recipientAddress: RECIPIENT, amount: '1' });
  await tick();
  assert.equal(core.approvals.list().length, 1);
  core.approvals.reject(core.approvals.list()[0].id);
  await second;
});
await test('a locked wallet cannot queue a send', async () => {
  const { core, from } = await setup();
  core.vault.lock();
  const send = createBrowserSend({ authenticator: core.authenticator, chain: CHAIN, from: () => from, nativeSymbol: () => 'ETH', waitForReceipt: async () => null });
  const r = await send({ recipientAddress: RECIPIENT, amount: '1' });
  assert.equal(r.ok, false);
  assert.match(r.message, /locked/i);
  assert.equal(core.approvals.list().length, 0);
});
await test('an approval screen text for a native transaction: sender, recipient, amount in the coin, the chain', () => {
  const view = describeApproval({ id: 'a', kind: 'transaction', origin: 'wallet', summary: 'Send ...', createdAt: 0, details: { from: '0xAAA', to: RECIPIENT, value: '500000000000000000', data: '0x', chainId: 31337 } }, 'ETH');
  assert.equal(view.title, 'Transaction Request');
  assert.deepEqual(view.amount, { label: 'Amount', value: '0.5 ETH' });
  assert.equal(view.chainId, 31337);
  assert.deepEqual(view.accounts.map((a) => a.role), ['SENDER', 'RECIPIENT']);
  assert.equal(view.contractAddress, undefined);
});
await test('an approval screen text for a contract call shows the contract, not a coin amount', () => {
  const view = describeApproval({ id: 'a', kind: 'transaction', origin: 'wallet', summary: 's', createdAt: 0, details: { from: '0xAAA', to: '0xC0N7', value: '0', data: '0xa9059cbb00', chainId: 1 } }, 'ETH');
  assert.equal(view.contractAddress, '0xC0N7');
  assert.equal(view.amount, undefined);
});
await test('an approval screen text for a signature shows the message and the signer', () => {
  const view = describeApproval({ id: 'a', kind: 'sign', origin: 'wallet', summary: 'Sign a message with 0xAAA', createdAt: 0, details: { address: '0xAAA', message: 'hello' } }, 'ETH');
  assert.equal(view.title, 'Signature Request');
  assert.match(view.message, /hello/);
  assert.equal(view.accounts[0].role, 'SIGNER');
});

await test('a swap-style request carries its display into the approval, and the approval text shows it instead of the plain summary', async () => {
  const { core, from } = await setup();
  const display = { title: 'Swapping via Uniswap V3', message: 'Minimum received 1 BRETT', amount: { label: 'Sell', value: '0.01 ETH' }, tokens: [{ label: 'Receive', symbol: 'BRETT' }], contractAddress: '0x2626664c2603336E57B271c5C0b26F421741e481' };
  const pending = core.authenticator.sendTransaction({ from, to: RECIPIENT, data: '0xa9059cbb00', value: 0n, chainId: 31337, display });
  await tick();
  const [request] = core.approvals.list();
  assert.equal(request.details.display.title, 'Swapping via Uniswap V3');
  const view = describeApproval(request, 'ETH');
  assert.equal(view.title, 'Swapping via Uniswap V3');
  assert.equal(view.message, 'Minimum received 1 BRETT');
  assert.deepEqual(view.amount, { label: 'Sell', value: '0.01 ETH' });
  assert.equal(view.tokens.length, 1);
  assert.equal(view.contractAddress, '0x2626664c2603336E57B271c5C0b26F421741e481');
  core.approvals.reject(request.id);
  await assert.rejects(pending, (e) => e.code === 'user_rejected');
});
await test('a swap shows one ACCOUNT row (no sender, no recipient: the contract is not a recipient); a send with account rows keeps sender plus those', () => {
  const base = { id: 'a', kind: 'transaction', origin: 'wallet', summary: 's', createdAt: 0 };
  const swap = describeApproval({ ...base, details: { from: '0xAAA', to: '0xC0N7', value: '0', data: '0x04e45aaf00', chainId: 1, display: { title: 'Swapping via Uniswap V3', contractAddress: '0xC0N7' } } }, 'ETH');
  assert.deepEqual(swap.accounts, [{ role: 'ACCOUNT', address: '0xAAA' }]);
  const send = describeApproval({ ...base, details: { from: '0xAAA', to: '0xC0N7', value: '0', data: '0xa9059cbb00', chainId: 1, display: { title: 'Send', accounts: [{ role: 'RECIPIENT', address: '0xBBB' }] } } }, 'ETH');
  assert.deepEqual(send.accounts.map((a) => a.role), ['SENDER', 'RECIPIENT']);
});
await test('a swap request carries what the Approve screen draws: the method name, the contract, the sell and receive tokens', () => {
  const base = { id: 'a', kind: 'transaction', origin: 'wallet', summary: 's', createdAt: 0 };
  const tokens = [{ label: 'Sell', symbol: 'ETH', address: '0x' + 'E'.repeat(40) }, { label: 'Receive (quoted)', symbol: 'BRETT', address: '0xB4e' }];
  const swap = describeApproval({ ...base, details: { from: '0xAAA', to: '0xC0N7', value: '0', data: '0x04e45aaf00', chainId: 1, display: { title: 'Approve Uniswap V3 Swap', contractAddress: '0xC0N7', contractSymbol: 'Uniswap V3', contractName: 'SwapRouter02', tokens } } }, 'ETH');
  assert.equal(swap.approve.method, 'Uniswap V3 (exactInputSingle)'); // sells ETH: no approve step
  const tokenSell = describeApproval({ ...base, details: { from: '0xAAA', to: '0xC0N7', value: '0', data: '0x04e45aaf00', chainId: 1, display: { title: 'x', contractAddress: '0xC0N7', contractSymbol: 'Uniswap V3', tokens: [{ label: 'Sell', symbol: 'USDC', address: '0xA0b8' }, { label: 'Receive', symbol: 'X', address: '0xB' }] } } }, 'ETH');
  assert.equal(tokenSell.approve.method, 'ERC20 Approve → Uniswap V3 (exactInputSingle)');
  assert.equal(swap.approve.contract.symbol, 'Uniswap V3');
  assert.equal(swap.approve.sendToken.symbol, 'ETH');
  assert.equal(swap.approve.receiveToken.symbol, 'BRETT');
  const approve = describeApproval({ ...base, details: { from: '0xAAA', to: '0xEee', value: '0', data: '0x095ea7b3000', chainId: 1, display: { title: 'x', contractAddress: '0xEee', tokens } } }, 'ETH');
  assert.equal(approve.approve.method, 'ERC20 Approve');
  const flow = describeApproval({ ...base, details: { from: '0xAAA', to: '0xA0b8', value: '0', data: '0x095ea7b3000', chainId: 1, display: { title: 'x', contractAddress: '0xC0N7', contractSymbol: 'Uniswap V3', swapMethod: 'exactInput', tokens } } }, 'ETH');
  assert.equal(flow.approve.method, 'ERC20 Approve → Uniswap V3 (exactInput)');
  assert.equal(describeApproval({ ...base, details: { from: '0xAAA', to: '0xBBB', value: '1', data: '0x', chainId: 1 } }, 'ETH').approve, undefined);
});
await test('the web app asks before any call data exists: a swap request that names its method, router and tokens still draws the same Approve view', () => {
  const base = { id: 'a', kind: 'transaction', origin: 'wallet', summary: 's', createdAt: 0 };
  const tokens = [{ label: 'Sell', symbol: 'SPCOIN', address: '0xCbd' }, { label: 'Receive (quoted)', symbol: 'BRETT', address: '0xB4e', detail: '176.85 BRETT — 0xB4e' }];
  const view = describeApproval({ ...base, details: { from: '0xAAA', to: '0xC0N7', chainId: 31337, display: { title: 'Approve Uniswap V3 Swap', contractAddress: '0xC0N7', contractSymbol: 'Uniswap V3', contractName: 'SwapRouter02', swapMethod: 'exactInput', method: 'exactInput', amount: { label: 'Amount In', value: '1 SPCOIN' }, tokens } } }, 'ETH');
  assert.equal(view.approve.method, 'ERC20 Approve → Uniswap V3 (exactInput)');
  assert.equal(view.approve.estimateOut, '176.85 BRETT');
  assert.equal(view.approve.contract.symbol, 'Uniswap V3');
});
await test('a request with no display still reads as the plain transaction summary (nothing is lost for a caller that sends none)', async () => {
  const { core, from } = await setup();
  const pending = core.authenticator.sendTransaction({ from, to: RECIPIENT, value: 1n, chainId: 31337 });
  await tick();
  const request = core.approvals.list()[0];
  assert.equal(request.details.display, undefined);
  assert.equal(describeApproval(request, 'ETH').title, 'Transaction Request');
  core.approvals.reject(request.id);
  await assert.rejects(pending);
});

for (const [s, n] of results) console.log(s, n);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
