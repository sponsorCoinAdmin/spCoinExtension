// File: test/settingsPane.test.mjs
//
// 2026-11-29 (owner: the Settings pane under Config): the wiring, checked in the source text (no React renderer in this suite). The rules of the values themselves are in walletDefaults.test.mjs.
// Seven defaults, each a dropdown (AssetSelectDropDown) that opens the shared list through its own wallet slot; a pick is SAVED as the default and never changes the live account, network or trading pair; only the sell token (native) and the buy token (active spCoin) are filled when nothing is saved.
// Run: node test/settingsPane.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const read = (rel) => fs.readFileSync(path.join(HERE, '..', 'src', rel), 'utf8').replace(/\r\n/g, '\n');
const wallet = read('MeritWallet.tsx');
const section = read('settings/WalletSettingsSection.tsx');
const hook = read('settings/useWalletDefaults.ts');
const run = (rel) => { const mod = { exports: {} }; new Function('module', 'exports', ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports); return mod.exports; };
const slots = run('settings/defaultSlots.ts').SLOT_FOR_DEFAULT_FIELD ? run('settings/defaultSlots.ts') : null;
const { DEFAULT_FIELDS } = run('settings/walletDefaults.ts');

const results = [];
const test = (name, fn) => { try { fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

test('every default has its own slot and a list title, and no two share a slot', () => {
  const { SLOT_FOR_DEFAULT_FIELD, DEFAULTS_LIST_TITLES } = slots;
  assert.deepEqual(Object.keys(SLOT_FOR_DEFAULT_FIELD).sort(), [...DEFAULT_FIELDS].sort());
  const used = Object.values(SLOT_FOR_DEFAULT_FIELD);
  assert.equal(new Set(used).size, used.length, 'one slot per default');
  for (const slot of used) assert.ok(DEFAULTS_LIST_TITLES[slot] && DEFAULTS_LIST_TITLES[slot].startsWith('Select Default'), 'a title for ' + slot);
});

test('the engine knows every slot name (the slot type)', () => {
  const engine = fs.readFileSync(path.join(HERE, '..', '..', '..', '..', '..', 'spCoinExchangeEngine', 'packages', '@sponsorcoin', 'spcoin-exchange-engine', 'src', 'hooks', 'dropDowns', 'activeListPanelStore.ts'), 'utf8');
  for (const slot of Object.values(slots.SLOT_FOR_DEFAULT_FIELD)) assert.ok(engine.includes(`| '${slot}'`), slot + ' is in WalletListSelectionSlot');
});

test('each slot opens the list of its own kind', () => {
  const map = /const LIST_PANEL_ID_FOR_MODE[\s\S]*?\n\};/.exec(wallet)[0];
  for (const [slot, panel] of [['defaultsNetwork', 'NETWORK_LIST'], ['defaultsSpCoin', 'REMOTE_TOKEN_LIST'], ['defaultsSellToken', 'REMOTE_TOKEN_LIST'], ['defaultsBuyToken', 'REMOTE_TOKEN_LIST'], ['defaultsActiveAccount', 'LOCAL_ACCOUNT_WALLET_LIST'], ['defaultsRecipient', 'REMOTE_ACCOUNT_RECIPIENT_LIST'], ['defaultsAgent', 'REMOTE_ACCOUNT_AGENT_LIST']]) {
    assert.ok(map.includes(`${slot}: SP_COIN_DISPLAY.${panel},`), `${slot} opens ${panel}`);
  }
});

test('a pick from a token, recipient or agent list is saved as the default (and closes the list)', () => {
  const tokens = /const tokenDefaultField =[\s\S]*?title: DEFAULTS_LIST_TITLES\[mode as DefaultSlot\],\n      \};/.exec(wallet)?.[0] ?? '';
  assert.match(tokens, /walletDefaults\.setField\(appChainId, tokenDefaultField,/);
  assert.match(tokens, /closeListOverlay\(\);/);
  const accounts = /if \(mode === 'defaultsRecipient' \|\| mode === 'defaultsAgent'\) \{[\s\S]*?\n    \}\n/.exec(wallet)?.[0] ?? '';
  assert.match(accounts, /FEED_TYPE\.REMOTE_RECIPIENT_ACCOUNTS : FEED_TYPE\.REMOTE_AGENT_ACCOUNTS/);
  assert.match(accounts, /walletDefaults\.setField\(appChainId, accountField,/);
});

test('the wallet-drawn account and network lists save the default and do NOT switch the live account or network', () => {
  const account = /if \(activeListModeLocal === 'defaultsActiveAccount'\) \{[\s\S]*?return;\n              \}/.exec(wallet)?.[0] ?? '';
  assert.match(account, /walletDefaults\.setField\(appChainId, 'activeAccount',/);
  assert.match(account, /setActiveList\(null\);\n                return;/);
  assert.equal(account.includes('onAccountRowSelect'), false);
  const network = /if \(activeListModeLocal === 'defaultsNetwork'\) \{[\s\S]*?return;\n            \}/.exec(wallet)?.[0] ?? '';
  assert.match(network, /walletDefaults\.setField\(appChainId, 'network',/);
  assert.equal(network.includes('onNetworkRowSelect'), false);
});

test('on load the sell token (native), the buy token (active spCoin) and the network and the active account the wallet is on are filled; nothing else is', () => {
  const effect = /const found: FoundDefaults = \{[\s\S]*?\};\n/.exec(wallet)?.[0] ?? '';
  assert.match(effect, /native:/);
  assert.match(effect, /spCoin:/);
  assert.match(effect, /network:/);
  assert.match(effect, /activeAccount:/);
  for (const other of ['recipient', 'agent']) assert.equal(effect.includes(other), false, other + ' is not found or filled');
  assert.match(wallet, /walletDefaults\.populate\(appChainId, found\);/);
});

test('the Settings section is in Config, with its own icon, after Display; and the wallet passes it', () => {
  const panel = fs.readFileSync(path.join(HERE, '..', '..', '..', '..', '..', 'spCoinPanels', 'packages', '@sponsorcoin', 'spcoin-panels', 'src', 'WalletConfigPanel.tsx'), 'utf8').replace(/\r\n/g, '\n');
  assert.ok(panel.includes('<ConfigSection title="BootStrap Settings">{settingsContent}</ConfigSection>'));
  assert.ok(panel.indexOf('title="Display"') < panel.indexOf('title="BootStrap Settings"'));
  assert.match(panel, /'BootStrap Settings': '/);
  assert.match(wallet, /settingsContent: React\.createElement\(WalletSettingsSection, \{ view: settingsView, onOpen: \(field\) => setActiveList\(SLOT_FOR_DEFAULT_FIELD\[field\]\) \}\)/);
});

test('every row is an AssetSelectDropDown: only the chevron opens its list, and the address is collapsed until it is clicked', () => {
  assert.match(section, /<AssetSelectDropDown/);
  assert.match(section, /DEFAULT_FIELDS\.map\(\(field\) =>/);
  assert.match(section, /onRowClick=\{open\}/);
  assert.match(section, /restrictRowClickToChevron/);
  assert.equal(section.includes('onAddressClick'), false, 'the address click is the base expand/collapse');
  assert.match(section, /addrPrePostSize=\{4\}/);
  assert.match(section, /<NetworkSelectDropDown/, 'the Network row is the network dropdown of the wallet');
  assert.match(section, /<TokenSelectDropDown/, 'the token rows are the token dropdown of the wallet');
  assert.match(section, /<AccountSelectDropDown/, 'the account rows are the shared account dropdown');
  assert.match(section, /ASSET_SELECT_DISPLAY\.CHEVRON_DN/);
});

test('the defaults are kept in the platform preference store, and the newest value is used by a late pick', () => {
  assert.match(hook, /usePlatform\(\)/);
  assert.match(hook, /storage\.set\(DEFAULTS_STORAGE_KEY, serializeDefaults\(next\)\)/);
  assert.match(hook, /latest\.current = defaults;/);
});

test('the saved sell and buy defaults are applied to the Swap tab: only into an empty field, once per network per page load, with decimals', () => {
  const effect = /const appliedDefaults = useRef[\s\S]*?\[appChainId, activeTab, walletDefaults\.defaults,[^\]]*\]\);/.exec(wallet)?.[0] ?? '';
  assert.ok(effect.length > 0, 'the apply effect exists');
  assert.match(effect, /activeTab !== 'SWAP'/);
  assert.match(effect, /tradeTokenFrom\(v\.swapSellTokenContract, appChainId\)/);
  assert.match(effect, /tradeTokenFrom\(v\.swapBuyTokenContract, appChainId\)/);
  for (const [guard, empty, setter] of [['applied.sell', '!sellTokenContract', 'setSellTokenContract(sell)'], ['applied.buy', '!buyTokenContract', 'setBuyTokenContract(buy)'], ['applied.uniBuy', '!uniBuyTokenContract', 'setUniBuyTokenContract(buy)']]) {
    const i = effect.indexOf(`${guard} !== appChainId`);
    assert.ok(i > 0, guard + ' guard');
    assert.ok(effect.indexOf(`${guard} = appChainId`, i) > i, guard + ' is marked at once, so it never applies twice');
    assert.ok(effect.indexOf(empty, i) > i && effect.indexOf(setter, i) > effect.indexOf(empty, i), setter + ' only when the field is empty');
  }
});

test('a picked token default is saved with its decimals', () => {
  assert.match(wallet, /logoURL: token\.logoURL, decimals: typeof token\.decimals === 'number' \? token\.decimals : undefined/);
  assert.match(wallet, /nativeMeta\.symbol, name: nativeMeta\.name, decimals: nativeMeta\.decimals/);
});

test('a value with neither a symbol nor a name is shown as NA | NA; an empty row is not filled', () => {
  assert.match(section, /NO_SYMBOL_OR_NAME = 'NA'/);
  assert.match(section, /raw && !raw\.symbol && !raw\.name \? \{ \.\.\.raw, symbol: NO_SYMBOL_OR_NAME, name: NO_SYMBOL_OR_NAME \} : raw/);
});

for (const [status, name] of results) console.log(status, name);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
