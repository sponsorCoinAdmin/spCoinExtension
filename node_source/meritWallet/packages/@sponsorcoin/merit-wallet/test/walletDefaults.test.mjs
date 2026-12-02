// File: test/walletDefaults.test.mjs
//
// 2026-11-29 (owner: the Settings pane, "populated based on the network when the page is loaded ... persisted and can change"): the pure rules of the wallet's seven default values (src/settings/walletDefaults.ts, which has no imports, so it is run here as it is). Run: node test/walletDefaults.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const source = fs.readFileSync(path.join(HERE, '..', 'src', 'settings', 'walletDefaults.ts'), 'utf8').replace(/\r\n/g, '\n');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', js)(mod, mod.exports);
const { NATIVE_TOKEN_ADDRESS, tradeTokenFrom, DEFAULT_FIELDS, DEFAULT_FIELD_LABELS, isChainField, emptyDefaults, sameAddress, cleanEntity, cleanNetwork, parseDefaults, serializeDefaults, viewFor, populateDefaults, setDefault } = mod.exports;

const results = [];
const test = (name, fn) => { try { fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

const SPCOIN = '0xcb1E1A3a9a5F6b6C2F0E8bD4e1D6b0e1f3a52ea4';
const OTHER = '0x1111111111111111111111111111111111111111';
const ACCOUNT = '0x90F79bf6EB2c4f870365E785982E1f101E93b906';
const native = { address: NATIVE_TOKEN_ADDRESS, symbol: 'ETH', name: 'Ether' };
const spCoin = { address: SPCOIN, symbol: 'SPCOIN_V0.0.0', name: 'Sponsor Coin', logoURL: '/assets/spcoin.png' };
const account = { address: ACCOUNT, symbol: 'N/A', name: 'Hardhat 3' };
const network = { chainId: 8453, name: 'Base', symbol: 'ETH' };

test('the seven defaults, in order, each with a label; three belong to a network', () => {
  assert.deepEqual([...DEFAULT_FIELDS], ['network', 'activeSpCoinAddress', 'swapSellTokenContract', 'swapBuyTokenContract', 'activeAccount', 'recipientAccount', 'agentAccount']);
  for (const f of DEFAULT_FIELDS) assert.equal(typeof mod.exports.DEFAULT_FIELD_LABELS[f], 'string');
  assert.deepEqual(DEFAULT_FIELDS.filter(isChainField), ['activeSpCoinAddress', 'swapSellTokenContract', 'swapBuyTokenContract']);
});

test('the native token is known by the 0xEeee... address, and addresses compare without regard to case', () => {
  assert.equal(NATIVE_TOKEN_ADDRESS, '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE');
  assert.equal(sameAddress(NATIVE_TOKEN_ADDRESS, NATIVE_TOKEN_ADDRESS.toLowerCase()), true);
  assert.equal(sameAddress(NATIVE_TOKEN_ADDRESS.toUpperCase().replace('0X', '0x'), NATIVE_TOKEN_ADDRESS), true);
  assert.equal(sameAddress(SPCOIN, OTHER), false);
  assert.equal(sameAddress('', ''), false);
  assert.equal(sameAddress(undefined, SPCOIN), false);
});

test('THE RULE: with no saved setting the sell token (native), the buy token and the Active spCoin (the own spCoin of the network) are filled from the network, and the recipient and agent stay empty', () => {
  const filled = populateDefaults(emptyDefaults(), 8453, { native, spCoin });
  const v = viewFor(filled, 8453);
  assert.deepEqual(v.swapSellTokenContract, native);
  assert.deepEqual(v.swapBuyTokenContract, spCoin);
  assert.equal(v.network, undefined, 'the network is filled only when the wallet names one');
  assert.deepEqual(v.activeSpCoinAddress, spCoin, 'the Active spCoin is the own spCoin of the network, as the buy token is');
  assert.equal(v.activeAccount, undefined, 'the active account is filled only when the wallet names one');
  assert.equal(v.recipientAccount, undefined);
  assert.equal(v.agentAccount, undefined);
});

test('a default that is already saved is never overwritten (what the person picked stays)', () => {
  let d = setDefault(emptyDefaults(), 8453, 'swapSellTokenContract', { address: OTHER, symbol: 'USDC' });
  d = setDefault(d, 8453, 'swapBuyTokenContract', { address: ACCOUNT, symbol: 'MINE' });
  const filled = populateDefaults(d, 8453, { native, spCoin });
  const v = viewFor(filled, 8453);
  assert.equal(v.swapSellTokenContract.address, OTHER, 'the picked sell token stays');
  assert.equal(v.swapBuyTokenContract.address, ACCOUNT, 'the picked buy token stays');
});

test('the buy token follows the Active spCoin setting when the person set one, else the network\'s own active spCoin', () => {
  const mine = { address: OTHER, symbol: 'MY', name: 'My spCoin' };
  let d = setDefault(emptyDefaults(), 8453, 'activeSpCoinAddress', mine);
  d = populateDefaults(d, 8453, { native, spCoin });
  assert.deepEqual(viewFor(d, 8453).swapBuyTokenContract, mine, 'the setting wins over what the network says');
  assert.deepEqual(viewFor(d, 8453).swapSellTokenContract, native);
  const plain = populateDefaults(emptyDefaults(), 8453, { native, spCoin });
  assert.deepEqual(viewFor(plain, 8453).swapBuyTokenContract, spCoin, 'no setting: the network\'s');
});

test('filling again changes nothing and returns the same object', () => {
  const once = populateDefaults(emptyDefaults(), 8453, { native, spCoin });
  assert.equal(populateDefaults(once, 8453, { native, spCoin }), once);
  assert.equal(populateDefaults(once, 8453, {}), once, 'nothing found, nothing changed');
  assert.equal(populateDefaults(emptyDefaults(), undefined, { native, spCoin }).byChain['undefined'], undefined, 'no network known: nothing is filled');
});

test('what the network cannot tell stays empty ("if available"): no native token, no spCoin on this network', () => {
  const none = populateDefaults(emptyDefaults(), 137, {});
  assert.deepEqual(viewFor(none, 137), { network: undefined, activeSpCoinAddress: undefined, swapSellTokenContract: undefined, swapBuyTokenContract: undefined, activeAccount: undefined, recipientAccount: undefined, agentAccount: undefined });
  const onlyNative = populateDefaults(emptyDefaults(), 137, { native });
  assert.deepEqual(viewFor(onlyNative, 137).swapSellTokenContract, native);
  assert.equal(viewFor(onlyNative, 137).swapBuyTokenContract, undefined);
});

test('the sell and buy tokens are kept per network: another network has its own, and the wallet-wide settings are shared', () => {
  let d = populateDefaults(emptyDefaults(), 8453, { native, spCoin });
  d = populateDefaults(d, 1, { native, spCoin: { address: OTHER, symbol: 'SPC1' } });
  d = setDefault(d, undefined, 'activeAccount', account);
  assert.equal(viewFor(d, 8453).swapBuyTokenContract.address, SPCOIN);
  assert.equal(viewFor(d, 1).swapBuyTokenContract.address, OTHER);
  assert.equal(viewFor(d, 56).swapBuyTokenContract, undefined, 'a network not seen has none');
  assert.equal(viewFor(d, 1).activeAccount.address, ACCOUNT, 'the account is the wallet\'s, the same on every network');
});

test('a pick can change a value, and clearing removes it', () => {
  let d = populateDefaults(emptyDefaults(), 8453, { native, spCoin });
  d = setDefault(d, 8453, 'swapBuyTokenContract', { address: OTHER, symbol: 'DAI', name: 'Dai' });
  assert.equal(viewFor(d, 8453).swapBuyTokenContract.symbol, 'DAI');
  assert.equal(viewFor(d, 8453).swapSellTokenContract.address, NATIVE_TOKEN_ADDRESS, 'the others do not move');
  d = setDefault(d, 8453, 'swapBuyTokenContract', undefined);
  assert.equal(viewFor(d, 8453).swapBuyTokenContract, undefined);
  d = setDefault(d, undefined, 'recipientAccount', { address: OTHER, symbol: 'R' });
  assert.equal(viewFor(d, 8453).recipientAccount.address, OTHER);
  d = setDefault(d, undefined, 'recipientAccount', undefined);
  assert.equal(viewFor(d, 8453).recipientAccount, undefined);
});

test('a token default needs a network; setting one with none known changes nothing', () => {
  const d = emptyDefaults();
  assert.equal(setDefault(d, undefined, 'swapSellTokenContract', native), d);
});

test('setDefault never changes the object it was given', () => {
  const d = populateDefaults(emptyDefaults(), 8453, { native, spCoin });
  const before = serializeDefaults(d);
  setDefault(d, 8453, 'swapBuyTokenContract', { address: OTHER });
  setDefault(d, 8453, 'network', { chainId: 5 });
  populateDefaults(d, 8453, { native: { address: OTHER } });
  assert.equal(serializeDefaults(d), before);
});

test('saving and reading back keeps everything', () => {
  let d = populateDefaults(emptyDefaults(), 8453, { native, spCoin });
  d = setDefault(d, undefined, 'network', network);
  d = setDefault(d, undefined, 'activeAccount', account);
  assert.deepEqual(parseDefaults(serializeDefaults(d)), d);
});

test('what was saved is never trusted: bad JSON, wrong shapes, bad addresses and script images are dropped value by value', () => {
  assert.deepEqual(parseDefaults(null), emptyDefaults());
  assert.deepEqual(parseDefaults('not json'), emptyDefaults());
  assert.deepEqual(parseDefaults('[1,2]'), emptyDefaults());
  const dirty = JSON.stringify({
    network: { chainId: 'base' },
    activeAccount: { address: 'not an address' },
    recipientAccount: { address: ACCOUNT, symbol: 'OK', logoURL: 'javascript:alert(1)' },
    agentAccount: { address: ACCOUNT, name: 'x'.repeat(500) },
    byChain: { '8453': { swapSellTokenContract: { address: NATIVE_TOKEN_ADDRESS, symbol: 'ETH' }, swapBuyTokenContract: { address: '0x12' } }, 'abc': { swapSellTokenContract: { address: OTHER } }, '1': 'x' },
  });
  const d = parseDefaults(dirty);
  assert.equal(d.network, undefined);
  assert.equal(d.activeAccount, undefined);
  assert.equal(d.recipientAccount.address, ACCOUNT);
  assert.equal(d.recipientAccount.logoURL, undefined, 'a script image address is dropped');
  assert.equal(d.agentAccount.name, undefined, 'an over-long name is dropped');
  assert.equal(d.byChain['8453'].swapSellTokenContract.symbol, 'ETH');
  assert.equal(d.byChain['8453'].swapBuyTokenContract, undefined);
  assert.equal(d.byChain.abc, undefined, 'a key that is not a chain id');
  assert.equal(d.byChain['1'], undefined);
  assert.equal(cleanEntity({ address: ACCOUNT, logoURL: 'data:text/html,x' }).logoURL, undefined);
  assert.equal(cleanEntity({ address: ACCOUNT, logoURL: '/assets/a.png' }).logoURL, '/assets/a.png');
  assert.equal(cleanNetwork({ chainId: 0 }), undefined);
  assert.equal(cleanNetwork({ chainId: 1.5 }), undefined);
});

test('a saved sell or buy token is topped up when the same token is seen again with more detail, and a detail that is there is never replaced', () => {
  let d = populateDefaults(emptyDefaults(), 8453, { native: { address: NATIVE_TOKEN_ADDRESS }, spCoin: { address: SPCOIN } });
  assert.equal(viewFor(d, 8453).swapBuyTokenContract.symbol, undefined);
  d = populateDefaults(d, 8453, { native: { address: NATIVE_TOKEN_ADDRESS.toLowerCase(), symbol: 'ETH', name: 'Ether' }, spCoin: { address: SPCOIN.toLowerCase(), symbol: 'SPC', name: 'Sponsor Coin', logoURL: '/a.png' } });
  const v = viewFor(d, 8453);
  assert.equal(v.swapBuyTokenContract.symbol, 'SPC');
  assert.equal(v.swapBuyTokenContract.logoURL, '/a.png');
  assert.equal(v.swapSellTokenContract.name, 'Ether');
  assert.equal(v.swapBuyTokenContract.address, SPCOIN, 'the saved address is kept as it was');
  d = populateDefaults(d, 8453, { spCoin: { address: SPCOIN, symbol: 'OTHER', name: 'Other' } });
  assert.equal(viewFor(d, 8453).swapBuyTokenContract.symbol, 'SPC', 'a detail already there stays');
  const picked = setDefault(emptyDefaults(), 8453, 'swapSellTokenContract', { address: OTHER, symbol: 'USDC' });
  const after = populateDefaults(picked, 8453, { native: { address: NATIVE_TOKEN_ADDRESS, symbol: 'ETH' } });
  assert.equal(viewFor(after, 8453).swapSellTokenContract.address, OTHER, 'another token is never turned into the native one');
  assert.equal(viewFor(after, 8453).swapSellTokenContract.symbol, 'USDC');
});

test('what is found is cleaned like what is saved: an inline image or a script image is not kept, a bad address is ignored', () => {
  const d = populateDefaults(emptyDefaults(), 8453, {
    native: { address: NATIVE_TOKEN_ADDRESS, symbol: 'ETH', logoURL: 'javascript:alert(1)' },
    spCoin: { address: 'not an address', logoURL: 'data:image/png;base64,AAAA' },
  });
  const v = viewFor(d, 8453);
  assert.equal(v.swapSellTokenContract.logoURL, undefined);
  assert.equal(v.swapSellTokenContract.symbol, 'ETH');
  assert.equal(v.swapBuyTokenContract, undefined, 'a bad address is not a token');
  assert.ok(!serializeDefaults(d).includes('data:') && !serializeDefaults(d).includes('javascript'), 'nothing unsafe or large is saved');
});

test('a token default becomes the trading screen\'s token record, only when it has decimals (a token without them cannot be used in an amount)', () => {
  const withDecimals = { address: NATIVE_TOKEN_ADDRESS, symbol: 'ETH', name: 'Ether', decimals: 18, logoURL: '/eth.png' };
  const t = tradeTokenFrom(withDecimals, 8453);
  assert.deepEqual({ ...t, amount: String(t.amount), balance: String(t.balance), totalSupply: String(t.totalSupply) }, { address: NATIVE_TOKEN_ADDRESS, symbol: 'ETH', name: 'Ether', decimals: 18, chainId: 8453, amount: '0', balance: '0', totalSupply: '0', logoURL: '/eth.png' });
  assert.equal(typeof t.amount, 'bigint');
  assert.equal(tradeTokenFrom({ address: SPCOIN, symbol: 'SPC' }, 8453), undefined, 'no decimals: not applied');
  assert.equal(tradeTokenFrom(undefined, 8453), undefined);
  assert.equal(tradeTokenFrom(withDecimals, undefined), undefined);
  assert.equal(tradeTokenFrom({ address: SPCOIN, decimals: 0 }, 1).decimals, 0, 'zero decimals is a real value');
});

test('decimals are kept, cleaned and topped up like the other details', () => {
  assert.equal(cleanEntity({ address: ACCOUNT, decimals: 18 }).decimals, 18);
  assert.equal(cleanEntity({ address: ACCOUNT, decimals: -1 }).decimals, undefined);
  assert.equal(cleanEntity({ address: ACCOUNT, decimals: 18.5 }).decimals, undefined);
  assert.equal(cleanEntity({ address: ACCOUNT, decimals: '18' }).decimals, undefined);
  let d = populateDefaults(emptyDefaults(), 8453, { native: { address: NATIVE_TOKEN_ADDRESS, symbol: 'ETH' }, spCoin });
  assert.equal(viewFor(d, 8453).swapSellTokenContract.decimals, undefined);
  d = populateDefaults(d, 8453, { native: { address: NATIVE_TOKEN_ADDRESS, symbol: 'ETH', decimals: 18 } });
  assert.equal(viewFor(d, 8453).swapSellTokenContract.decimals, 18, 'the decimals arrive later and are added');
  d = populateDefaults(d, 8453, { native: { address: NATIVE_TOKEN_ADDRESS, decimals: 6 } });
  assert.equal(viewFor(d, 8453).swapSellTokenContract.decimals, 18, 'a decimals value already there stays');
  assert.deepEqual(parseDefaults(serializeDefaults(d)), d);
});

test('the Network default is filled with the network the wallet is on, only while none is saved', () => {
  const found = { native, spCoin, network: { chainId: 31337, name: 'Hardhat', symbol: 'HH_BASE' } };
  const filled = populateDefaults(emptyDefaults(), 31337, found);
  assert.deepEqual(filled.network, { chainId: 31337, name: 'Hardhat', symbol: 'HH_BASE' });
  const mine = setDefault(emptyDefaults(), 31337, 'network', { chainId: 1, name: 'Ethereum', symbol: 'ETH' });
  assert.equal(populateDefaults(mine, 31337, found).network.chainId, 1, 'a saved Network default is never replaced');
  assert.equal(populateDefaults(filled, 31337, found), filled, 'nothing new to fill: the same object back');
  assert.equal(populateDefaults(emptyDefaults(), 31337, { native, spCoin }).network, undefined, 'no network named: none filled');
  assert.equal(populateDefaults(emptyDefaults(), 31337, { network: { chainId: 'x' } }).network, undefined, 'a bad network is not saved');
});

test('the Active Account default is filled with the active account of the wallet, only while none is saved', () => {
  const found = { activeAccount: { address: ACCOUNT, name: 'Hardhat 3', symbol: 'N/A' } };
  const filled = populateDefaults(emptyDefaults(), 31337, found);
  assert.equal(viewFor(filled, 31337).activeAccount.address, ACCOUNT);
  assert.equal(viewFor(filled, 1).activeAccount.address, ACCOUNT, 'the account belongs to the wallet: the same on every network');
  const mine = setDefault(emptyDefaults(), 31337, 'activeAccount', { address: '0x' + '22'.repeat(20) });
  assert.equal(viewFor(populateDefaults(mine, 31337, found), 31337).activeAccount.address, '0x' + '22'.repeat(20), 'a saved one is never replaced');
  assert.equal(populateDefaults(filled, 31337, found), filled, 'nothing new: the same object back');
  assert.equal(viewFor(populateDefaults(emptyDefaults(), 31337, {}), 31337).activeAccount, undefined, 'no active account known: none filled');
});

for (const [status, name] of results) console.log(status, name);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
