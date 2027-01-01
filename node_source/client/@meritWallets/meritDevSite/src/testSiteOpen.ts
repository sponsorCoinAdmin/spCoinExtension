// File: src/testSiteOpen.ts
//
// 2026-11-29 (the bridge): what the Config -> Test Sites Open button and the web app's spCoin logo call. It opens the wallet through meritPopup (the new design: this page is a registered client of the wallet page) or, for form.via === 'window', the old plain window (testSiteWindows.ts, temporary).
// When the old path is deleted, this file shrinks to the meritPopup branch and the `via` field goes.
import { createMeritWallet, type MeritWallet } from '@meritWallets/meritPopup/client';
import { popupWalletUrl, testSiteProblem, type TestSiteForm } from './testSites';
import { openLegacyTestSiteWindow, readSavedTestSiteForm } from './testSiteWindows';

// one session per wallet page and client id; a new one is made when either changes
let session: { key: string; wallet: MeritWallet } | undefined;

function openViaMeritPopup(form: TestSiteForm): void {
  const walletUrl = popupWalletUrl(form);
  if (!walletUrl || testSiteProblem(form)) return;
  const key = `${walletUrl} ${form.clientId}`;
  if (!session || session.key !== key) {
    session?.wallet.destroy();
    session = { key, wallet: createMeritWallet({ walletUrl, clientId: form.clientId, popup: { width: Number(form.width) || undefined, name: 'merit-wallet' } }) };
  }
  // called from the click that asked for it, so the browser lets the window open
  session.wallet.open().catch((error: { code?: number; message?: string }) => {
    console.warn('[meritPopup] open failed', error?.code, error?.message);
  });
}

/**
 * Opens the test site the form describes. Through meritPopup the window is opened by the client script and the call returns null (the wallet is the session's, not a Window to hold);
 * through the old path it returns the window, or null when the fields are not valid or the browser blocked it.
 */
export function openTestSiteWindow(form: TestSiteForm): Window | null {
  if (form.via === 'window') return openLegacyTestSiteWindow(form);
  openViaMeritPopup(form);
  return null;
}

/** Opens the window the Config -> Test Sites section is set to (its saved values), for a button that is not in that section (the web app's spCoin logo). */
export function openSavedTestSiteWindow(): Window | null {
  return openTestSiteWindow(readSavedTestSiteForm());
}
