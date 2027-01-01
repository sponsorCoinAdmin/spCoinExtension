// File: src/index.ts
//
// @meritWallets/meritAndroid: the Android app's package. It holds the Android app's INJECTABLES (what the wallet's platform does for copy, open an address and close, done through the app's native bridge) and mounts the wallet, meritWeb, straight into the page its web view loads, as the ANDROID type.
// 2026-11-25 (owner): it does not use the MeritWallet component and it does not use a frame: the web view loads the wallet's page, so meritWeb is mounted directly. The bridge is the app's `MeritAndroid` JavaScript interface; further functions (the keystore, biometrics) are added here when the app has them.
import { mergeInjectables, mountMeritWeb, type MeritWebInjectables, type MountMeritWebOptions } from '@meritWallets/meritWeb';
import { androidInjectables, type AndroidBridge } from './injectables';

export { androidInjectables, type AndroidBridge } from './injectables';

/** The Merit type this package injects. */
export const WALLET_TYPE = 'ANDROID' as const;

export interface MeritAndroidOptions extends Omit<MountMeritWebOptions, 'walletType' | 'injectables' | 'platform' | 'onClose'> {
  /** The app's own functions and settings, laid over the bridge's (a function with the same name replaces it). */
  injectables?: Omit<MeritWebInjectables, 'walletType'>;
  /** The native bridge. Omitted: the web view's `MeritAndroid` interface. */
  bridge?: AndroidBridge;
}

/** Mount the wallet into the Android web view's page: `mountMeritAndroid({ element, core, snapshot })`. */
export function mountMeritAndroid({ injectables, bridge, ...rest }: MeritAndroidOptions): void {
  const native = bridge ?? (globalThis as { MeritAndroid?: AndroidBridge }).MeritAndroid ?? {};
  mountMeritWeb({ ...rest, injectables: mergeInjectables(androidInjectables(native), injectables, WALLET_TYPE) });
}
