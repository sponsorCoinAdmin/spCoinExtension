import type { AttemptsStore, VaultSessionStore, VaultStorage } from './vaultSession';
export interface IndexedDbVaultStorageOptions {
    /** Defaults to globalThis.indexedDB. */
    factory?: IDBFactory;
    dbName?: string;
    storeName?: string;
    /** The record key inside the object store. */
    key?: string;
}
export declare function createIndexedDbVaultStorage(options?: IndexedDbVaultStorageOptions): VaultStorage;
/** The unlocked session between page loads, in sessionStorage (or any Storage-shaped object). */
export declare function createWebSessionStore(storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, key?: string): VaultSessionStore;
/** 2026-12-04 (owner: security additions): the wrong-password count and refusal period, in localStorage (or any Storage-shaped object), so a reload does not give a fresh set of tries. Not secret: a count and a time. */
export declare function createWebAttemptsStore(storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, key?: string): AttemptsStore;
