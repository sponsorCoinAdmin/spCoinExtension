// File: src/injectables.ts
//
// 2026-11-25 (owner: meritAndroid holds the injectables of the Android app): what the Android app injects into the wallet. Pure: the native bridge comes in as a plain object, so this is tested without a phone; only type imports (erased).
import type { MeritWebInjectables } from '@meritWallets/meritWeb';

/**
 * The native bridge the Android app exposes to its web view, by name `MeritAndroid` (WebView.addJavascriptInterface). It is the Android app's side of the contract: each method does the device's own thing, and a method that is missing is simply not offered.
 */
export interface AndroidBridge {
  copyText?(text: string): void;
  openUrl?(url: string): void;
  close?(): void;
}

/** The functions the wallet's platform uses, done through the Android bridge. */
export function androidInjectables(bridge: AndroidBridge): MeritWebInjectables {
  const functions: NonNullable<MeritWebInjectables['functions']> = {};
  if (bridge.copyText) functions.copyText = async (text: string) => { bridge.copyText?.(String(text)); };
  if (bridge.openUrl) functions.openUrl = (url: string) => { bridge.openUrl?.(String(url)); };
  if (bridge.close) functions.close = () => { bridge.close?.(); };
  return { functions };
}
