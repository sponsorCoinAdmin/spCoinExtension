// File: scripts/linkLibs.mjs
//
// 2026-11-25: links the shared packages into this app's node_modules as directory junctions, pointing at the web repo's node_source (the dev wallet does the same). A junction needs no admin rights on Windows.
// Never recurse-delete node_modules/@sponsorcoin or @meritWallets: remove each junction with fs.unlinkSync on the link itself (a recursive delete follows the junction into the real package).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const source = path.resolve(root, '..', '..'); // node_source

const LIBS = {
  'merit-wallet': 'meritWallet',
  'merit-connect': 'meritConnect',
  'spcoin-common': 'spCoinCommon',
  'spcoin-exchange-engine': 'spCoinExchangeEngine',
  'spcoin-feeds': 'spCoinFeeds',
  'spcoin-panels': 'spCoinPanels',
  'spcoin-hooks': 'spCoinHooks',
  'spcoin-onchain': 'spCoinOnChain',
  'spcoin-lib': 'spCoinLib',
  'spcoin-access-modules': 'spCoinAccess',
  'spcoin-data': 'spCoinData',
};
// the wallet apps this one uses besides itself: the frame protocol (until the injected options replace it) and the test tools
const APPS = ['meritDevSite', 'meritPopup'];

function link(target, linkPath) {
  fs.mkdirSync(path.dirname(linkPath), { recursive: true });
  try { fs.unlinkSync(linkPath); } catch { /* not there */ }
  fs.symlinkSync(target, linkPath, 'junction');
  console.log('linked', path.relative(root, linkPath));
}
for (const [name, dir] of Object.entries(LIBS)) {
  const pkgs = path.join(source, dir, 'packages', '@sponsorcoin');
  const real = fs.existsSync(path.join(pkgs, name)) ? path.join(pkgs, name) : undefined;
  if (!real) { console.log('missing', name); continue; }
  link(real, path.join(root, 'node_modules', '@sponsorcoin', name));
}
for (const name of APPS) link(path.join(source, '@meritWallets', name), path.join(root, 'node_modules', '@meritWallets', name));
