// File: src/injectables.ts
//
// 2026-11-25 (owner: meritIPhone holds the injectables of the iPhone app): what the iPhone app injects into the wallet. Pure: the native bridge comes in as a plain object, so this is tested without a phone; only type imports (erased).
import type { MeritWebInjectables } from '@meritWallets/meritWeb';

/** A message to the iPhone app: the action and what it needs. */
export type IPhoneMessage = { action: 'copyText'; text: string } | { action: 'openUrl'; url: string } | { action: 'close' };

/**
 * The native bridge the iPhone app exposes to its web view: a script message handler named `merit` (WKScriptMessageHandler), reached as window.webkit.messageHandlers.merit. The app does the device's own thing for each action.
 */
export interface IPhoneBridge {
  postMessage(message: IPhoneMessage): void;
}

/** The functions the wallet's platform uses, done through the iPhone bridge. */
export function iPhoneInjectables(bridge: IPhoneBridge): MeritWebInjectables {
  return {
    functions: {
      copyText: async (text: string) => { bridge.postMessage({ action: 'copyText', text: String(text) }); },
      openUrl: (url: string) => { bridge.postMessage({ action: 'openUrl', url: String(url) }); },
      close: () => { bridge.postMessage({ action: 'close' }); },
    },
  };
}
