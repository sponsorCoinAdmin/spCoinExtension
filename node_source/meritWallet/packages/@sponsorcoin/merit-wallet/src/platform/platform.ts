// File: src/platform/platform.ts
//
// 2026-10-15 (docs/design/spcoinPackagesDesign.txt sections 8.5.7 item 1 and 8.5.8) -- the PLATFORM interface of the host contract: what the wallet needs from the device it runs on, as one interface a deployment implements. It is the "Platform" host interface of
// the package design (open a URL, copy to the clipboard, ...): the web app and the extension use the DOM implementation (./domPlatform.ts, the default); an Android or phone host injects its own through the `platform` prop of MeritWallet.
// The component calls these methods and never reaches for window, document, navigator or localStorage itself (checked by test/platformBoundary.test.mjs).
//
// This file holds no global: the interface, the React context that carries the host's choice, and the hook the components read it with.
import { createContext, useContext } from 'react';
import { domPlatform } from './domPlatform';

/** A tiny synchronous key-value store for UI preferences (not for keys: those are the vault's). */
export interface PlatformStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

export interface MeritPlatform {
  /** Put text on the clipboard. Rejects when the device refuses. */
  copyText(text: string): Promise<void>;
  /** 2026-12-04 (owner: Copy QR Code): put a picture (an SVG image, as text) on the clipboard. Omitted or refused: the caller copies text instead. */
  copyImage?(svg: string): Promise<void>;
  /** 2026-12-04 (owner): run `task` (the browser's own passkey prompt) with the wallet's window made at least `minWidth` wide, so the browser's dialog is not cut off; the window goes back to its size and place afterwards. Omitted, or a window the browser will not resize: the task just runs. */
  withWiderWindow?<T>(minWidth: number, task: () => Promise<T>): Promise<T>;
  /** 2026-11-27 (owner: share the debug dump from an iPhone): whether the device has a share sheet, and a call that opens it with some text (a title is optional). Both omitted: no Share button is shown. Rejects when the person cancels or the device refuses. */
  canShareText?(): boolean;
  shareText?(text: string, title?: string): Promise<void>;
  /** 2026-12-03 (owner: Back on the phrase page discards the new wallet): ask the person to confirm before something is thrown away. true = go on. Omitted: no question is asked and the action goes on. */
  confirm?(message: string): boolean;
  /** Open an address: in a new window by default, in the current one with `sameTab` (a mailto: link). */
  openUrl(url: string, options?: { sameTab?: boolean }): void;
  /** 2026-12-31 (owner): whether a site kept on our own server (under /websites) has been made. Undefined: not one of ours, or no answer. */
  siteExists?(url: string): Promise<boolean | undefined>;
  /** calls back once when the site page says it is shown (or never, after 60 s); returns a stop function */
  onSiteLoaded?(done: (info: { msToLoad?: number; url?: string }) => void): () => void;
  /** 2026-12-30 (owner): shows the ExchangeBuilder page for an account: the web app switches to its tab, elsewhere one named browser tab is opened or brought to the front. Given only on a development machine, where that page exists. */
  openBuilder?(address: string, type: 'Sponsor' | 'Recipient' | 'Agent'): void;
  /** 2026-12-31 (owner): makes the account's page from the standard skeleton when there is none (one already there is left as it is). False when it was not made. Given only on a development machine. */
  createSite?(address: string, type: 'Sponsor' | 'Recipient' | 'Agent'): Promise<boolean>;
  /** 2026-12-21 / 2026-12-30 (owner): open the website `url` an account record lists: in the web app's own site page when the wallet is used inside it, else in a browser tab. Omitted: it opens in a new window like openUrl. */
  openSite?(url: string, options?: { /** which site page: Recipient Site, Sponsor Site or Agent Site (default recipient) */ role?: 'recipient' | 'sponsor' | 'agent' }): void;
  /** 2026-11-11: take `text` off the clipboard again (a copied private key), putting `replacement` (default empty) in its place. Clears it when it still holds `text`; when the device will not say what it holds, it is cleared anyway (a key left behind is worse than a lost copy). Rejects when the device refuses. */
  clearClipboard?(text: string, replacement?: string): Promise<void>;
  /** Hand the person a file to keep (the wallet backup): a download in a browser, a share sheet on a phone. */
  saveFile(name: string, content: string, mimeType: string): void;
  /** 2026-12-28: the computer's Save As window. 'unsupported' when this browser has none. Omitted: the screen offers only the download. */
  saveFileAs?(name: string, content: string, mimeType: string): Promise<'saved' | 'cancelled' | 'unsupported'>;
  /** Small UI preferences that survive a restart. */
  storage: PlatformStorage;
  /** Is the wallet's page hidden (the tab was switched away, the window minimised)? A shown secret is cleared when it is. */
  isHidden(): boolean;
  /** The page was hidden or shown again. Returns the unsubscribe function. */
  onVisibilityChange(listener: () => void): () => void;
  /** The wallet's window came back to the front (an extension may have been installed meanwhile): the lists refresh. Returns the unsubscribe function. */
  onForeground(listener: () => void): () => void;
  /**
   * 2026-10-22 (owner report: "the Delete Permanently button does not work"): where a full-screen dialog (DeleteWalletDialog, PasswordPromptDialog, the Reset Password card) should portal to, so
   * it escapes an ancestor's CSS transform/overflow/stacking context instead of being trapped inside it (the web app's floating wallet positions itself with a transform, which silently
   * reparents a `position: fixed` descendant and let other content paint over the dialog's buttons). A real DOM host returns document.body; null renders the dialog in place (no such nesting, or
   * no portal target on this platform).
   */
  portalContainer(): Element | null;
  /** 2026-11-04: an image in the shared image cache was added or dropped (a saved avatar): whatever shows it reads it again. Returns the unsubscribe function. A platform that never announces one leaves this out. */
  onImageCacheUpdated?(listener: () => void): () => void;
  /** 2026-11-04: an account's record (name, symbol, website, ...) in the shared record cache changed: whatever shows it reads it again. Called with the account's address. Returns the unsubscribe function. */
  onAccountRecordUpdated?(listener: (address: string) => void): () => void;
  /** 2026-11-14 (debug dump): a keyboard chord such as 'ctrl+alt+b' was pressed anywhere in the wallet's page. Returns the unsubscribe function. A platform without a keyboard omits it. */
  onHotkey?(chord: string, listener: () => void): () => void;
  /** 2026-11-14 (debug dump): an uncaught error, an unhandled promise rejection or a console.error happened in the wallet's page, as text. Returns the unsubscribe function. */
  onDeviceError?(listener: (kind: 'error' | 'rejection' | 'console.error', text: string) => void): () => void;
  /** 2026-11-14 (debug dump): facts about the device the wallet runs on (time zone offset, window size, page), as plain text values. */
  deviceInfo?(): Record<string, string>;
}

/** What a component reads: the host's platform, or the DOM one when the host gave none (the web app and the extension give none). */
export const MeritPlatformContext = createContext<MeritPlatform>(domPlatform);

export const usePlatform = (): MeritPlatform => useContext(MeritPlatformContext);

/** The width the browser's passkey dialog needs (it is wider than the 380 px wallet popup). */
export const PASSKEY_DIALOG_MIN_WIDTH = 560;
/** Run a passkey prompt with room for the browser's dialog (the window is widened for it, then put back). */
export const withPasskeyRoom = <T,>(platform: MeritPlatform, task: () => Promise<T>): Promise<T> => (platform.withWiderWindow ? platform.withWiderWindow(PASSKEY_DIALOG_MIN_WIDTH, task) : task());
