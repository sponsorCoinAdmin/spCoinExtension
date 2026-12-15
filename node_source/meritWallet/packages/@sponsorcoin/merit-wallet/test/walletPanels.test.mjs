// File: test/walletPanels.test.mjs
//
// 2026-10-13 (owner request): the wallet list, WALLET_PANEL as a new branch under ASSET_RADIO_PANELS (the active wallet's account.json), and the WalletSelectDropDown whose DOWN chevron opens the list.
// 2026-11-17 (owner): REMOTE_WALLET_LIST (id 166), a second panel flag for the same wallet list, is REMOVED; the one wallet list is WALLET_LIST_SELECT_PANEL. This test now pins that it is gone and that the pill opens the one list.
// Pinned: the three wallet panel ids and their names, REMOTE_WALLET_LIST gone everywhere, the radio groups, the default panel tree (the built spcoin-common is also loaded and asked), the hosted pill (chevron-only open of WALLET_LIST_SELECT_PANEL, icon opens WALLET_PANEL, a pick wins over the active wallet), the overlay slot for WALLET_PANEL, and no pill row left in MeritWallet. Run: node test/walletPanels.test.mjs
// MUTANT=notInAssetRadio|backInDisplay|backInTree|backInRegistry|hostHasWalletCase|rowAlwaysChevron|iconNoPanel|pickLoses|pillOpensOldPanel|rowBack run against deliberately broken copies and must report failures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = path.join(HERE, '..');
const NS = path.join(PKG, '..', '..', '..', '..');
const COMMON = path.join(NS, 'spCoinCommon', 'packages', '@sponsorcoin', 'spcoin-common');
const PANELS = path.join(NS, 'spCoinPanels', 'packages', '@sponsorcoin', 'spcoin-panels', 'src');
const m = process.env.MUTANT;
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8').replace(/\r\n/g, '\n');
const swap = (text, from, to) => { assert.ok(text.includes(from), 'mutant anchor missing: ' + from); return text.replace(from, to); };

let groups = read(COMMON, 'src', 'panels', 'panelNav', 'panelGroups.ts');
let names = read(COMMON, 'src', 'panels', 'panelNav', 'panelNameList.ts');
let host = read(PANELS, 'AssetSelectListPanel.tsx');
let hosted = read(PANELS, 'containers', 'dropdowns', 'WalletSelectDropDown.tsx');
let wallet = read(PKG, 'src', 'MeritWallet.tsx');
const contract = read(PKG, 'src', 'hostContract.ts');
if (m === 'backInNames') names = swap(names, "'WALLET_PANEL',", "'REMOTE_WALLET_LIST',\n  'WALLET_PANEL',");
if (m === 'notInAssetRadio') groups = swap(groups, " 'WALLET_PANEL': 'ASSET_RADIO_PANELS',", '');
if (m === 'hostHasWalletCase') host = swap(host, '    default:', "    case 'REMOTE_WALLET_LIST':\n      return null;\n    default:");
if (m === 'rowAlwaysChevron') hosted = swap(hosted, 'restrictRowClickToChevron = true', 'restrictRowClickToChevron = false');
if (m === 'iconNoPanel') hosted = swap(hosted, "openPanel('WALLET_PANEL', 'WalletSelectDropDown:icon');", '');
if (m === 'pickLoses') hosted = swap(hosted, 'walletName={walletName ?? picked}', 'walletName={walletName}');
if (m === 'pillOpensOldPanel') hosted = swap(hosted, "openPanel('WALLET_LIST_SELECT_PANEL', 'WalletSelectDropDown:open');", "openPanel('WALLET_PANEL', 'WalletSelectDropDown:open');");
if (m === 'rowBack') wallet = swap(wallet, 'const walletPanelOverlay =', '/* <div id="WALLET_SELECT_ROW"> */ const walletPanelOverlay =');

const results = [];
const test = async (name, fn) => { try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

await test('the wallet panels exist by name, and REMOTE_WALLET_LIST is gone', () => {
  for (const name of ['WALLET_PANEL', 'WALLET_LOGO', 'WALLET_META_DATA', 'WALLET_LIST_SELECT_PANEL']) assert.ok(names.includes("'" + name + "'"), name);
  assert.doesNotMatch(names, /REMOTE_WALLET_LIST/);
  assert.doesNotMatch(groups, /REMOTE_WALLET_LIST/);
});

await test('WALLET_PANEL is under ASSET_RADIO_PANELS with its own LOGO and META_DATA children, like NETWORK_PANEL; the one wallet list is WALLET_LIST_SELECT_PANEL under the account list', () => {
  assert.match(groups, /'WALLET_PANEL': 'ASSET_RADIO_PANELS',/);
  assert.match(groups, /'WALLET_LOGO': 'WALLET_PANEL',/);
  assert.match(groups, /'WALLET_META_DATA': 'WALLET_PANEL',/);
  assert.match(groups, /'NETWORK_LOGO': 'NETWORK_PANEL',/);
  assert.match(groups, /'WALLET_LIST_SELECT_PANEL': 'LOCAL_ACCOUNT_WALLET_LIST',/);
});

await test('the BUILT spcoin-common agrees: no panel is named twice and the wallet panel is an ASSET_RADIO_PANELS child (no mutant: this reads dist)', async () => {
  if (m) return; // the mutants break sources only
  const mod = await import(pathToFileURL(path.join(COMMON, 'dist', 'panels', 'index.js')).href);
  assert.ok(mod.PANEL_NAMES.includes('WALLET_PANEL'));
  assert.ok(!mod.PANEL_NAMES.includes('REMOTE_WALLET_LIST'), 'REMOTE_WALLET_LIST is gone');
  assert.equal(new Set(mod.PANEL_NAMES).size, mod.PANEL_NAMES.length, 'no name is used twice');
  assert.ok(mod.ASSET_RADIO_PANELS_CHILDREN.includes('WALLET_PANEL'));
});

await test('the list host no longer has a wallet-list case: REMOTE_WALLET_LIST is not handled and WalletListPanel is not imported there', () => {
  assert.doesNotMatch(host, /REMOTE_WALLET_LIST/);
  assert.doesNotMatch(host, /WalletListPanel/);
});

await test('the hosted pill: the chevron opens WALLET_LIST_SELECT_PANEL (and only the chevron by default), the icon opens WALLET_PANEL, a pick wins over the active wallet', () => {
  assert.match(hosted, /restrictRowClickToChevron = true/);
  assert.match(hosted, /openPanel\('WALLET_LIST_SELECT_PANEL', 'WalletSelectDropDown:open'\);/);
  assert.match(hosted, /const listOpen = usePanelVisible\('WALLET_LIST_SELECT_PANEL'\);/);
  assert.doesNotMatch(hosted, /REMOTE_WALLET_LIST/);
  assert.match(hosted, /openPanel\('WALLET_PANEL', 'WalletSelectDropDown:icon'\);/);
  assert.match(hosted, /walletName=\{walletName \?\? picked\}/);
});

await test('MeritWallet has no pill row of its own any more, still shows WALLET_PANEL, and the host contract no longer lists showWalletSelect', () => {
  assert.doesNotMatch(wallet, /WALLET_SELECT_ROW/);
  assert.doesNotMatch(wallet, /showWalletSelect/);
  assert.doesNotMatch(wallet, /REMOTE_WALLET_LIST/);
  assert.match(wallet, /const walletPanelOverlay = walletPanelVisible \? React\.createElement\(WalletDetailScreen,/);
  assert.match(wallet, /networkDetailOverlay \?\? walletPanelOverlay \?\?/);
  assert.match(contract, /'activeWalletId' \| 'nativeWalletId' \| 'walletConnection' \| 'onDisconnectWallet' \| 'walletAssetBaseUrl'/);
});

let failed = 0;
for (const [status, text] of results) { console.log(status + ' ' + text); if (status === 'FAIL') failed += 1; }
console.log(failed ? `\n${failed} FAILED` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
