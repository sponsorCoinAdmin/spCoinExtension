import { type Authenticator, type InjectedProvider } from '@sponsorcoin/merit-wallet';
export declare function withMetaMaskRows(base: Authenticator): Authenticator;
export declare function withExtensionRows(base: Authenticator, getProvider: () => Promise<InjectedProvider | undefined>): Authenticator;
