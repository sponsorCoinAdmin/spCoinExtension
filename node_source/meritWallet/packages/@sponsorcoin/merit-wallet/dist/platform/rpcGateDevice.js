// File: src/platform/rpcGateDevice.ts
//
// 2026-12-06: the device side of the RPC gate (chain/rpcGate.ts): wraps the page's fetch once, and hands the gate the page's shared storage (the allowance and the chosen speeds, so every tab spends one allowance) and Web Locks (so two tabs do not spend the same token). The gate itself touches no device.
import { createRpcGate, isRpcGateInstalled, registerRpcGate } from '../chain/rpcGate';
/** Wrap the page's fetch once. Safe to call again and where there is no window (a server render). */
export function installRpcGate() {
    const g = globalThis;
    if (isRpcGateInstalled() || typeof g.fetch !== 'function' || typeof window === 'undefined')
        return;
    let storage;
    try {
        storage = window.localStorage;
    }
    catch {
        storage = undefined;
    }
    const withLock = async (name, fn) => {
        const locks = (typeof navigator !== 'undefined' ? navigator.locks : undefined);
        return locks ? locks.request(name, fn) : fn();
    };
    const gate = createRpcGate({ fetchFn: g.fetch.bind(globalThis), storage, withLock });
    registerRpcGate(gate, storage);
    g.fetch = gate.fetch;
}
