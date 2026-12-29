import { WrongPasswordError, type RecoveryMethodInput, type EncryptedVault } from './vaultCrypto';
/** Where the encrypted vault lives (chrome.storage.local in the extension). Holds ciphertext only. */
export interface VaultStorage {
    read(): Promise<EncryptedVault | undefined>;
    write(vault: EncryptedVault): Promise<void>;
    clear(): Promise<void>;
}
/**
 * Memory-only storage that survives the host process being stopped and restarted but not the browser closing (chrome.storage.session in an
 * extension). MetaMask keeps its vault key there so an MV3 service worker that Chrome stops after a few idle seconds does not re-lock the wallet.
 * It holds the exported session key, never the password, and never the decrypted data.
 */
export interface VaultSessionStore {
    get(): Promise<PersistedVaultSession | undefined>;
    set(value: PersistedVaultSession): Promise<void>;
    clear(): Promise<void>;
}
export interface PersistedVaultSession {
    key: JsonWebKey;
    salt: string;
    iterations: number;
    /** Time of the last activity (ms since epoch), so a restore after the auto-lock time stays locked. */
    lastActivity: number;
}
export interface VaultSessionOptions {
    storage: VaultStorage;
    /** PBKDF2 iterations for NEW vaults (default 600,000). An existing vault keeps the count it was made with. */
    iterations?: number;
    /** Lock after this many ms without activity. 0 or omitted: never auto-lock. */
    autoLockMs?: number;
    /** Keep the unlocked session across a host restart (the key is then derived extractable so it can be exported). Omit to relock on restart. */
    sessionStore?: VaultSessionStore;
    /** Wrong-password guesses allowed in a row before the vault refuses further tries for a while (default 5). */
    maxAttempts?: number;
    /** First refusal period in ms; it doubles with each further wrong guess, up to 15 minutes (default 30,000). */
    lockoutMs?: number;
    /** 2026-12-04 (owner: security additions): where the wrong-password count and the refusal period are kept, so closing and reopening the wallet does not give a fresh set of tries. Omitted: they live in memory only. */
    attemptsStore?: AttemptsStore;
    /** Clock, injectable for tests. */
    now?: () => number;
    /** Timer functions, injectable for tests. */
    setTimer?: (fn: () => void, ms: number) => unknown;
    clearTimer?: (handle: unknown) => void;
}
/** The wrong-password count and the time until which tries are refused (an absolute time, so it survives a restart). */
export interface AttemptsState {
    failed: number;
    blockedUntil: number;
}
export interface AttemptsStore {
    get(): Promise<AttemptsState | undefined>;
    set(state: AttemptsState): Promise<void>;
    clear(): Promise<void>;
}
/** Too many wrong passwords in a row: no more tries until `retryAfterMs` has passed. */
export declare class TooManyAttemptsError extends Error {
    readonly retryAfterMs: number;
    constructor(retryAfterMs: number);
}
export declare class VaultLockedError extends Error {
    constructor();
}
export declare class VaultSession<T = unknown> {
    private readonly storage;
    private readonly iterations;
    private autoLockMs;
    private readonly setTimer;
    private readonly clearTimer;
    private readonly sessionStore;
    private readonly now;
    private readonly maxAttempts;
    private readonly lockoutMs;
    private failedAttempts;
    private blockedUntil;
    private readonly attemptsStore;
    private attemptsLoaded;
    private data;
    private key;
    private salt;
    private vaultIterations;
    private timer;
    private queue;
    private listeners;
    constructor(options: VaultSessionOptions);
    /**
     * Run one password check under the guess limit. After `maxAttempts` wrong passwords in a row the next tries are refused (TooManyAttemptsError)
     * for a period that doubles with each further wrong guess; a correct password clears the count. The counter lives in memory, so it also
     * restarts with the host unless the host gives an attemptsStore (the browser wallet does, 2026-12-04); it exists to slow down a script driving the wallet, not to replace a strong password.
     */
    private guarded;
    /**
     * After the host restarted: if a session was persisted and is still within the auto-lock time, decrypt the vault with the saved key and come
     * back unlocked, with no password. Returns whether it did. Any problem (no session, expired, key no longer fits the vault) leaves the wallet locked.
     */
    restore(): Promise<boolean>;
    /** Is there a vault in storage at all (false before the wallet is set up). */
    isInitialized(): Promise<boolean>;
    isUnlocked(): boolean;
    /** The decrypted contents. Only while unlocked; the caller must not keep or log them. */
    getData(): T;
    /** Set up the wallet: encrypt `initial` under `password`, store it, and leave the session unlocked. */
    create(password: string, initial: T, recoveryMethods?: RecoveryMethodInput[], options?: {
        pendingSetup?: boolean;
    }): Promise<void>;
    /** True while first-run setup made this vault and the person has not pressed Continue yet (walletCreated === false). */
    isSetupPending(): Promise<boolean>;
    /** The person pressed Continue: the wallet now counts as created. */
    completeSetup(): Promise<void>;
    /** Replace a locked vault after the owner proves control with its recovery phrase. Imported keys in the old vault cannot be recovered by a phrase. */
    recover(password: string, initial: T): Promise<void>;
    /** Decrypt the stored vault into memory. Throws WrongPasswordError for a wrong password. */
    unlock(password: string): Promise<void>;
    /** Drop the decrypted data and the key. The vault stays in storage. */
    lock(): void;
    /** Change the contents: `mutate` receives the current data and returns the new data. Re-encrypted with the session key and stored. */
    update(mutate: (current: T) => T): Promise<void>;
    /** Check a password against the stored vault without changing the session (MetaMask asks again before it reveals the recovery phrase). Throws WrongPasswordError. */
    verifyPassword(password: string): Promise<void>;
    /** Verify the old password against the stored vault, then re-encrypt everything under a fresh salt and key derived from the new one. */
    changePassword(oldPassword: string, newPassword: string): Promise<void>;
    /** Recover a v2 vault with any two enrolled methods and change only the password wrapper. */
    recoverWithMethods(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
    /** Open the vault with the recovered data key, lock it under the new password, write it, read it back and check it. The key bytes are wiped. Runs inside serialize(). */
    private finishRecovery;
    /**
     * 2026-12-04 (owner: an alternate way to open the vault if the seed phrase and the password are lost): recover with the TWO methods chosen for it, and NO phrase. Only works when the wallet turned it on (the record holds a pair). Sets a new password and unlocks.
     */
    recoverWithoutPhrase(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
    /** The two methods recovery without the seed phrase needs (ids and types only), or an empty list when it is off. Readable while locked. */
    phraseFreeMethods(): Promise<Array<{
        id: string;
        type: string;
    }>>;
    /** Turn recovery without the seed phrase on with two of the wallet's extra methods (their secrets and the phrase are checked first; the password is optional while unlocked). */
    enablePhraseFree(password: string | undefined, phrase: RecoveryMethodInput, first: RecoveryMethodInput, second: RecoveryMethodInput): Promise<void>;
    /** Turn recovery without the seed phrase off. */
    disablePhraseFree(password: string | undefined): Promise<void>;
    /** Enroll recovery factors for an unlocked v2 vault without changing its payload. */
    enrollRecovery(password: string, methods: RecoveryMethodInput[], options?: {
        replace?: boolean;
    }): Promise<void>;
    /** The raw data key for one recovery change: from the password when one is given (checked under the guess limit), else from the unlocked session's own key (the wallet must be unlocked). The caller wipes the bytes. */
    private dataKeyForChange;
    /**
     * 2026-12-04 (docs/design/vaultRecoveryDesign.txt, tasks R1 to R4): open the unlocked vault's data key for one recovery change. The password is checked (under the guess limit), `change` builds the next stored vault from K, and the result is written only after a dry-run
     * recovery from it reproduces K; the old vault is put back if the read-back fails. `change` returns the next stored vault and the secrets to dry-run with (the phrase and one extra method), or none for a removal (K and the data do not change).
     */
    private changeRecovery;
    /**
     * Add an extra recovery method, or replace the one with the same id (for example a new one-time code). With no version 3 record yet, one is built from the phrase and `method` (and `alsoKeep`, the methods an older record held that the wallet can still
     * reproduce). The older `recovery` list is dropped when `dropLegacy` is true (the wallet can reproduce everything it held, or the method being replaced is the one-time code), and kept otherwise so a code the wallet never stored still works.
     */
    setRecoveryMethod(password: string | undefined, phrase: RecoveryMethodInput, method: RecoveryMethodInput, options?: {
        alsoKeep?: RecoveryMethodInput[];
        dropLegacy?: boolean;
    }): Promise<void>;
    /** Check that `method` really opens the second half (with the phrase) of the wallet's recovery record: the password is checked, nothing is changed. */
    verifyRecoveryMethod(password: string | undefined, phrase: RecoveryMethodInput, method: RecoveryMethodInput): Promise<boolean>;
    /** True while recovery is still the older any-two list (`recovery`) with no version 3 record: the wallet can then migrate it at the next password unlock. */
    hasLegacyRecoveryOnly(): Promise<boolean>;
    /** Remove an extra recovery method. The wallet keeps at least one. K and the data do not change. */
    removeRecoveryMethod(password: string | undefined, id: string): Promise<void>;
    /** The encrypted vault exactly as stored, for a backup file. It is ciphertext: useless without the password. */
    exportBackup(): Promise<EncryptedVault>;
    /** The public IDs/types only; never returns recovery shares or secrets. */
    recoveryMethods(): Promise<Array<{
        id: string;
        type: string;
    }>>;
    /** Non-secret recovery diagnostics for the Ladybug dump. Never returns vault data or recovery envelopes. */
    recoveryStatus(): Promise<{
        vaultVersion: number | null;
        recoveryMethodTypes: string[];
    }>;
    /** Restore a backup made by exportBackup. The password must open it; an existing vault must be wiped first. Leaves the session unlocked. */
    importBackup(vault: EncryptedVault, password: string): Promise<void>;
    /** 2026-12-28 (owner: the wallet is restored completely, imported accounts included): restore a backup whose password is forgotten. Its own recovery methods open it and set a new password; a wrong one leaves no wallet behind. */
    recoverBackup(vault: EncryptedVault, methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
    /** Forgot the password: delete the vault (MetaMask: reset the wallet, then import again). Irreversible. */
    wipe(): Promise<void>;
    /** Activity: restart the auto-lock countdown. */
    touch(): void;
    setAutoLockMs(ms: number): void;
    /** Subscribe to lock / unlock; returns the unsubscribe function. */
    onChange(listener: () => void): () => void;
    private persistSession;
    private adopt;
    private cancelTimer;
    private emit;
    /** One operation at a time: two updates racing could otherwise overwrite each other's write. */
    private serialize;
}
export { WrongPasswordError };
