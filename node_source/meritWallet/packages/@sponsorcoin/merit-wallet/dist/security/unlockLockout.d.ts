export declare const FREE_ATTEMPTS = 5;
export declare const BASE_DELAY_MS = 30000;
export declare const MAX_DELAY_MS: number;
export interface LockoutState {
    fails: number;
    until: number;
}
export declare const NO_LOCKOUT: LockoutState;
/** A wrong try was made at `now`: the new state. */
export declare function recordFailure(state: LockoutState, now: number): LockoutState;
export declare const remainingMs: (state: LockoutState, now: number) => number;
/** 'Too many attempts. Try again in 30 seconds.' */
export declare function lockoutMessage(ms: number): string;
export interface LockoutStore {
    read(): LockoutState;
    write(state: LockoutState): void;
}
/** What the unlock code asks: blocked() is '' when a try is allowed, else the message to show. */
export interface LockoutGuard {
    blocked(): string;
    failed(): void;
    passed(): void;
}
export declare function createLockoutGuard(store: LockoutStore, now?: () => number): LockoutGuard;
/** The count kept in the platform's small preference storage (so closing and reopening the wallet does not give a fresh set of tries). */
export declare function platformLockoutStore(storage: {
    get(key: string): string | null;
    set(key: string, value: string): void;
}): LockoutStore;
