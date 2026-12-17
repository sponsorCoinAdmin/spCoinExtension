export interface HandlerRequest {
    method: string;
    query: Record<string, string>;
    body?: unknown;
    headers: Record<string, string>;
    params: Record<string, string>;
}
export interface HandlerResponse {
    status: number;
    body: unknown;
    headers?: Record<string, string>;
}
export type Handler = (request: HandlerRequest) => Promise<HandlerResponse>;
export type RemoteFetch = (url: string, init: {
    method: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
}) => Promise<{
    status: number;
    ok: boolean;
    json: () => Promise<unknown>;
}>;
export interface RemoteDeps {
    base: () => string;
    fetch?: RemoteFetch;
    now?: () => number;
    onBaseChange?: () => void;
    timeoutMs?: number;
    quietMs?: number;
}
export declare function remoteFirst(path: string, local: Handler, deps: RemoteDeps): Handler;
/**
 * 2026-12-17 (owner: the old spCoin kept showing in the wallet after it was removed): the active spCoin of a chain is what the chosen Data Source's server says it is. The snapshot answers ONLY when that server cannot be reached (a network error, a timeout or a 5xx),
 * never when it answers: a 404 means the server has no active spCoin, and the wallet must not invent one from a snapshot built earlier. A server that failed is not asked again for a minute.
 */
export declare function remoteActive(path: string, local: Handler, deps: RemoteDeps): Handler;
