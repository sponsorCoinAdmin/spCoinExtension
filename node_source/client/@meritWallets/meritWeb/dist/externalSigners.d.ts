import { type Authenticator } from '@sponsorcoin/merit-wallet';
import type { BrowserChain } from './createBrowserWallet';
export declare function createExternalSigners(chains: readonly BrowserChain[]): Authenticator[];
/** The signer every part of the app signs with: the vault for the vault's own accounts, otherwise the registered wallet that holds the account. */
export declare function routeSigning(vault: Authenticator, signerFor: (address: string) => Authenticator | undefined): Authenticator;
