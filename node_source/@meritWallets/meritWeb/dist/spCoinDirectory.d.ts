import type { Handler, RemoteFetch } from './remoteTokens';
export interface DirectoryCoin {
    address: string;
    version?: string;
    name?: string;
    symbol?: string;
    decimals?: number;
    deployer?: string;
}
export interface DirectoryDeps {
    /** The servers to ask, in order (the shared one first). */
    bases: () => string[];
    fetch?: RemoteFetch;
    now?: () => number;
    /** Called once per coin found, so the host can register it as an spCoin. */
    onCoin?: (chainId: number, coin: DirectoryCoin) => void;
    timeoutMs?: number;
    quietMs?: number;
    cacheMs?: number;
}
export declare function createSpCoinDirectory(deps: DirectoryDeps): {
    coinsFor: (chainId: number) => Promise<DirectoryCoin[]>;
    wrapList: (list: Handler) => Handler;
    clear: () => void;
};
