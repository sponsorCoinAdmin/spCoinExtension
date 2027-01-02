import type { BrowserChain } from './createBrowserWallet';
export interface MountBareWalletOptions {
    element: HTMLElement;
    chains: readonly BrowserChain[];
    snapshot: Record<string, unknown>;
}
export declare function mountBareWallet({ element, chains, snapshot }: MountBareWalletOptions): void;
