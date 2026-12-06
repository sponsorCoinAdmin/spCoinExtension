export interface RpcGateOptions {
    fetchFn: typeof fetch;
    ratePerSecond?: number;
    burst?: number;
    readRetries?: number;
    sendRetries?: number;
    sleep?: (ms: number) => Promise<void>;
    now?: () => number;
    random?: () => number;
}
export interface RpcGateEntry {
    at: string;
    method: string;
    what: string;
    ms: number;
    waitedMs: number;
    tries: number;
    result: string;
}
export declare const RPC_BUSY_MESSAGE = "The server did not answer (it may be busy). Please try again in a moment.";
export declare function createRpcGate(options: RpcGateOptions): {
    fetch: (url: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
    report: () => {
        ratePerSecond: number;
        burst: number;
        waitingNow: number;
        last: RpcGateEntry[];
        totalLogged: number;
        sent: number;
        retried: number;
        shared: number;
        failed: number;
        queuedMsTotal: number;
        peakPerSecond: number;
        sendRechecks: number;
        byMethod: Record<string, number>;
        byResult: Record<string, number>;
    };
    log: RpcGateEntry[];
};
/** Wrap the page's fetch once. Safe to call again and where there is no window (a server render). */
export declare function installRpcGate(): void;
export declare const rpcGateReport: () => {
    ratePerSecond: number;
    burst: number;
    waitingNow: number;
    last: RpcGateEntry[];
    totalLogged: number;
    sent: number;
    retried: number;
    shared: number;
    failed: number;
    queuedMsTotal: number;
    peakPerSecond: number;
    sendRechecks: number;
    byMethod: Record<string, number>;
    byResult: Record<string, number>;
} | {
    installed: boolean;
};
