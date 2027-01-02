// File: src/index.ts
//
// @meritWallets/meritWeb: the Merit Wallet web app (see README.md). 2026-11-25 (owner): meritBrowser's code was moved here, so this package is the whole wallet for a browser page.
export { mountMeritWeb } from './mountMeritWeb';
export { resolveWalletType } from './walletType';
export { mountPiecesFromInjectables, mergeInjectables } from './injectables';
// 2026-11-25: the page's debug capture, shared by every page that hosts the wallet (it was copied into four places)
export { installDebugCapture } from './debugCapture';
export { default as MeritWalletBrowser } from './MeritWalletBrowser';
export { createBrowserWallet, BROWSER_AUTO_LOCK_MS } from './createBrowserWallet';
// 2027-01-01 (AgentWallet split, step 4): the signers a wallet with no vault works with
export { createExternalSigners, routeSigning } from './externalSigners';
export { mountBareWallet } from './mountBareWallet';
export { createBrowserSend } from './browserSend';
export { useBrowserApproval } from './useBrowserApproval';
export { describeApproval } from './describeApproval';
export { registerBrowserDebug, endpointForDump } from './registerBrowserDebug';
export { meritDebug } from '@sponsorcoin/merit-wallet';
export { registerBrowserEngineHosts } from './registerBrowserEngineHosts';
export { registerBrowserData } from './registerBrowserData';
export { default as BrowserProviders } from './BrowserProviders';
export { createBrowserSponsorHosts, readSpCoin } from './browserSponsor';
export { meritWallet } from './hostKit';
