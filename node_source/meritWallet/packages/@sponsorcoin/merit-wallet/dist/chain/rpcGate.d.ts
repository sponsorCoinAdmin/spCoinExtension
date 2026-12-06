export type RpcSpeed = 'careful' | 'normal' | 'fast';
export declare const RPC_SPEEDS: Record<RpcSpeed, {
    rate: number;
    burst: number;
    label: string;
}>;
export interface GateStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}
export interface RpcGateOptions {
    fetchFn: typeof fetch;
    /** Replaces the speed levels with one fixed rate (tests). */
    ratePerSecond?: number;
    burst?: number;
    /** Shared storage for the allowance and the speeds (a host adapter passes the page's; see platform/rpcGateDevice.ts). */
    storage?: GateStorage;
    /** Runs a function while no other tab spends the allowance (a host adapter passes Web Locks where the browser has them). */
    withLock?: <T>(name: string, fn: () => T) => Promise<T>;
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
        servers: {
            rate: number;
            burst: number;
            slow: boolean;
            server: string;
            speed: RpcSpeed;
        }[];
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
        slowedDowns: number;
        byMethod: Record<string, number>;
        byResult: Record<string, number>;
    };
    log: RpcGateEntry[];
};
/** The chosen speed of a server (host name, no path), and a way to change it; every tab reads the same stored choice. */
export declare function rpcSpeedFor(host: string): RpcSpeed;
export declare function setRpcSpeed(host: string, speed: RpcSpeed): void;
/** The host name of an RPC address (the path can be a secret, so only the host is ever stored or shown). */
export declare const rpcHostOf: (rpcUrl: string) => string;
export declare const isRpcGateInstalled: () => boolean;
/** Called by the host adapter (platform/rpcGateDevice.ts) once it has wrapped the page's fetch. */
export declare function registerRpcGate(gate: ReturnType<typeof createRpcGate>, storage: GateStorage | undefined): void;
/** The servers the gate has sent requests to so far (host names). */
export declare const rpcGateHosts: () => string[];
export declare const rpcGateReport: () => {
    servers: {
        rate: number;
        burst: number;
        slow: boolean;
        server: string;
        speed: RpcSpeed;
    }[];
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
    slowedDowns: number;
    byMethod: Record<string, number>;
    byResult: Record<string, number>;
} | {
    installed: boolean;
};
