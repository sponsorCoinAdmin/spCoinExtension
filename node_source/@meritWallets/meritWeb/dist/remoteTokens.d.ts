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
