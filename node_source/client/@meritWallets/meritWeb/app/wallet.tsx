// File: app/wallet.tsx
//
// 2026-11-29: the wallet this app mounts, in one place, so the plain page (main.tsx) and the popup page (popup.tsx, which adds the meritPopup handshake) mount exactly the same wallet.
// The wallet is this package (../src); this file gives it its chain, its data snapshot and what the HOST injects. Nothing is injected: the wallet runs on its own.
// For TESTING it also passes the Test Accounts and Test Sites sections (@meritWallets/meritDevSite, test code that never ships in a release; a release entry would pass neither).
import { createBrowserWallet, installDebugCapture, meritDebug, mountMeritWeb } from '../src/index';
import { TestAccountsSection, TestSitesSection, createBrowserTestAccounts } from '@meritWallets/meritDevSite';
import { AuthenticationType } from '@sponsorcoin/merit-wallet';
import snapshot from '@sponsorcoin/spcoin-data/bundledFeedData.json';
import { setSponsorCacheStore, createHttpSponsorCacheStore } from '@sponsorcoin/spcoin-exchange-engine';

// 2026-12-01 (owner: the S R A strips showed red in the framed wallet): the saved account types (accountTypes on each account file) are read from the web app's server. This TEST page asks through its own origin; vite.config.ts forwards /api/spCoin/accounts to the web app. Without a store the wallet's default (local) has nothing saved, so every strip read red.
setSponsorCacheStore(createHttpSponsorCacheStore());

// the same debug capture and build stamp as the dev wallet, so the ladybug dump carries the same sections
installDebugCapture();
declare const __LIBRARIES_BUILT__: string;
declare const __SERVER_STARTED__: string;
(globalThis as { __MERIT_BUILD_LABEL__?: string }).__MERIT_BUILD_LABEL__ = __LIBRARIES_BUILT__;
meritDebug.setSection('build', () => ({ libraries_built: __LIBRARIES_BUILT__, dev_server_started: __SERVER_STARTED__, page_loaded: new Date().toLocaleString() }));

// the chain's endpoint comes from the data snapshot (its network settings), never written in this source
const hardhat = (snapshot as Record<string, { networkHeader?: { rpcUrl?: string } }>)['/assets/blockchains/31337/defaultNetworkSettings.json']?.networkHeader;
const core = createBrowserWallet({ chains: [{ chainId: 31337, rpcUrl: String(hardhat?.rpcUrl ?? ''), name: 'Hardhat' }], namespace: 'merit-web' });

export function mountWallet(fit = false): void {
  mountMeritWeb({
    element: document.getElementById('root')!,
    core,
    snapshot: snapshot as Record<string, unknown>,
    configTestAccountsContent: <TestAccountsSection api={createBrowserTestAccounts(core)} authenticationType={AuthenticationType.VAULT} />,
    configTestSitesContent: <TestSitesSection />,
    fit,
  });
}
