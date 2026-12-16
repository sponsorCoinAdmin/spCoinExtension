export interface ShareResponse {
    status: number;
    ok: boolean;
    json: () => Promise<any>;
}
export type ShareFetch = (url: string, init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
}) => Promise<ShareResponse>;
export interface ShareDeps {
    fetch?: ShareFetch;
    sign: (baseUrl: string) => Promise<string>;
    log: (line: string) => void;
}
export interface ShareTarget {
    name: string;
    url: string;
}
export interface ShareResult {
    ok: boolean;
    sent: number;
    failed: string[];
}
export declare const SHARE_CHAINS: readonly [1, 8453, 42161, 56, 43114];
export declare function shareTopTokens(sourceUrl: string, target: ShareTarget, deps: ShareDeps, chains?: readonly number[]): Promise<ShareResult>;
