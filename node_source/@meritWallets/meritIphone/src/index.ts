// File: src/index.ts
//
// @meritWallets/meritIPhone: the iPhone app's package. It holds the iPhone app's INJECTABLES (what the wallet's platform does for copy, open an address and close, done through the app's native bridge) and mounts the wallet, meritWeb, straight into the page its web view loads, as the IPHONE type.
// 2026-11-25 (owner): it does not use the MeritWallet component and it does not use a frame: the web view loads the wallet's page (iOS and Safari keep the storage of a framed page apart from its host, so the wallet is the page itself), so meritWeb is mounted directly.
// The bridge is the app's `merit` script message handler; further functions (the keychain, Face ID) are added here when the app has them.
import { mergeInjectables, mountMeritWeb, type MeritWebInjectables, type MountMeritWebOptions } from '@meritWallets/meritWeb';
import { iPhoneInjectables, type IPhoneBridge } from './injectables';

export { iPhoneInjectables, type IPhoneBridge, type IPhoneMessage } from './injectables';

/** The Merit type this package injects. */
export const WALLET_TYPE = 'IPHONE' as const;

export interface MeritIPhoneOptions extends Omit<MountMeritWebOptions, 'walletType' | 'injectables' | 'platform' | 'onClose'> {
  /** The app's own functions and settings, laid over the bridge's (a function with the same name replaces it). */
  injectables?: Omit<MeritWebInjectables, 'walletType'>;
  /** The native bridge. Omitted: the web view's `merit` message handler. */
  bridge?: IPhoneBridge;
}

/** Mount the wallet into the iPhone web view's page: `mountMeritIPhone({ element, core, snapshot })`. */
export function mountMeritIPhone({ injectables, bridge, ...rest }: MeritIPhoneOptions): void {
  const native = bridge ?? (globalThis as { webkit?: { messageHandlers?: { merit?: IPhoneBridge } } }).webkit?.messageHandlers?.merit;
  mountMeritWeb({ ...rest, injectables: mergeInjectables(native ? iPhoneInjectables(native) : {}, injectables, WALLET_TYPE) });
}
