// File: src/security/unlockLockout.ts
//
// 2026-12-05 (owner: "do that", failed-attempt lockout): the SECOND STEP of the unlock (authenticator code, backup code, passkey or security key) waits after a few wrong tries in a row, and the wait grows with every further failure; a step that passes clears it.
// The PASSWORD already has its own lockout inside the vault (VaultSession: 5 free tries, 30 seconds doubling to 15 minutes, kept across a restart), so this module uses the same numbers for the steps the vault does not see. FREE_ATTEMPTS wrong tries are free; the next
// waits BASE_DELAY_MS, then double that, up to MAX_DELAY_MS. This is a delay on THIS device's unlock screen: it stops someone at the screen from guessing quickly. Pure rules plus a small store over the platform's storage; the clock is injected so it is testable.
export const FREE_ATTEMPTS = 5;
export const BASE_DELAY_MS = 30_000;
export const MAX_DELAY_MS = 15 * 60_000;

export interface LockoutState { fails: number; until: number }
export const NO_LOCKOUT: LockoutState = { fails: 0, until: 0 };

/** A wrong try was made at `now`: the new state. */
export function recordFailure(state: LockoutState, now: number): LockoutState {
  const fails = state.fails + 1;
  if (fails <= FREE_ATTEMPTS) return { fails, until: 0 };
  return { fails, until: now + Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** (fails - FREE_ATTEMPTS - 1)) };
}

export const remainingMs = (state: LockoutState, now: number): number => Math.max(0, state.until - now);

/** 'Too many attempts. Try again in 30 seconds.' */
export function lockoutMessage(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const wait = seconds >= 60 ? `${Math.ceil(seconds / 60)} minute${Math.ceil(seconds / 60) === 1 ? '' : 's'}` : `${seconds} second${seconds === 1 ? '' : 's'}`;
  return `Too many attempts. Try again in ${wait}.`;
}

export interface LockoutStore { read(): LockoutState; write(state: LockoutState): void }

/** What the unlock code asks: blocked() is '' when a try is allowed, else the message to show. */
export interface LockoutGuard { blocked(): string; failed(): void; passed(): void }

export function createLockoutGuard(store: LockoutStore, now: () => number = Date.now): LockoutGuard {
  return {
    blocked: () => {
      const wait = remainingMs(store.read(), now());
      return wait > 0 ? lockoutMessage(wait) : '';
    },
    failed: () => store.write(recordFailure(store.read(), now())),
    passed: () => store.write(NO_LOCKOUT),
  };
}

const STORAGE_KEY = 'merit.secondStepLockout.v1';

/** The count kept in the platform's small preference storage (so closing and reopening the wallet does not give a fresh set of tries). */
export function platformLockoutStore(storage: { get(key: string): string | null; set(key: string, value: string): void }): LockoutStore {
  let memory: LockoutState = NO_LOCKOUT;
  return {
    read: () => {
      try {
        const raw = storage.get(STORAGE_KEY);
        if (!raw) return memory;
        const parsed = JSON.parse(raw) as Partial<LockoutState>;
        return { fails: Number(parsed.fails) || 0, until: Number(parsed.until) || 0 };
      } catch { return memory; }
    },
    write: (state) => {
      memory = state;
      try { storage.set(STORAGE_KEY, JSON.stringify(state)); } catch { /* memory only */ }
    },
  };
}
