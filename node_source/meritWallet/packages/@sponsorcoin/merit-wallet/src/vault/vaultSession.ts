// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/vault/vaultSession.ts
//
// 2026-10-08 (docs/meritWalletNpmDesignToDo.txt, E1) -- the vault's lock state and lifecycle, the MetaMask KeyringController shape: one encrypted vault
// in storage; unlock decrypts it into memory and keeps the derived key for the session; every change re-encrypts with that key and writes it back
// without asking for the password again; lock (manual or auto-lock timer) drops the decrypted data and the key. The wallet UI never touches the
// decrypted data: it asks the host that owns this session (the extension's background worker) for the results of operations.
//
// Pure TypeScript over WebCrypto, with the storage and the timers injected, so it runs in a service worker, a page, and in tests.
import {
  DEFAULT_PBKDF2_ITERATIONS,
  WrongPasswordError,
  createEncryptedVault,
  decryptWithKey,
  encryptWithKey,
  fromBase64,
  toBase64,
  rewrapVaultKey,
  wrapRecoveryShares,
  createRecoveryRecord,
  recoverKeyFromRecord,
  recoverKeyWithoutPhrase,
  enablePhraseFree,
  disablePhraseFree,
  phraseFreePair,
  recordMethods,
  recoveryRecordProblem,
  removeSecondMethod,
  setSecondMethod,
  type RecoveryRecordV3,
  VAULT_VERSION,
  type RecoveryMethodInput,
  unwrapRecoveryKey,
  unlockEncryptedVault,
  type EncryptedVault,
} from './vaultCrypto';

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
export class TooManyAttemptsError extends Error {
  constructor(public readonly retryAfterMs: number) {
    super(`Too many incorrect passwords. Try again in ${Math.ceil(retryAfterMs / 1000)} seconds.`);
    this.name = 'TooManyAttemptsError';
  }
}

export class VaultLockedError extends Error {
  constructor() {
    super('The wallet is locked.');
    this.name = 'VaultLockedError';
  }
}

/** JSON with the keys of every object sorted: two stored records compare by value, not by key order (the extension's chrome.storage may hand an object back with its keys in another order). */
function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))) : v));
}

/**
 * 2026-12-04 (owner: no password box on the recovery pages): the unlocked wallet keeps its data key EXTRACTABLE in memory (it was non-extractable unless the session was persisted), so recovery changes (add, replace, test, remove a method, update the one-time code) can use the key the
 * session already holds instead of asking for the password again. The key lives only in memory and is dropped at lock; revealing the phrase or a private key still asks for the password.
 */
const SESSION_KEY_EXTRACTABLE = true;

export class VaultSession<T = unknown> {
  private readonly storage: VaultStorage;
  private readonly iterations: number;
  private autoLockMs: number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;
  private readonly sessionStore: VaultSessionStore | undefined;
  private readonly now: () => number;
  private readonly maxAttempts: number;
  private readonly lockoutMs: number;
  private failedAttempts = 0;
  private blockedUntil = 0;
  private readonly attemptsStore: AttemptsStore | undefined;
  private attemptsLoaded = false;

  private data: T | undefined;
  private key: CryptoKey | undefined;
  private salt: Uint8Array | undefined;
  private vaultIterations = DEFAULT_PBKDF2_ITERATIONS;
  private timer: unknown;
  private queue: Promise<unknown> = Promise.resolve();
  private listeners = new Set<() => void>();

  constructor(options: VaultSessionOptions) {
    this.storage = options.storage;
    this.iterations = options.iterations ?? DEFAULT_PBKDF2_ITERATIONS;
    this.autoLockMs = options.autoLockMs ?? 0;
    this.setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = options.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
    this.sessionStore = options.sessionStore;
    this.now = options.now ?? (() => Date.now());
    this.maxAttempts = options.maxAttempts ?? 5;
    this.lockoutMs = options.lockoutMs ?? 30_000;
    this.attemptsStore = options.attemptsStore;
  }

  /**
   * Run one password check under the guess limit. After `maxAttempts` wrong passwords in a row the next tries are refused (TooManyAttemptsError)
   * for a period that doubles with each further wrong guess; a correct password clears the count. The counter lives in memory, so it also
   * restarts with the host unless the host gives an attemptsStore (the browser wallet does, 2026-12-04); it exists to slow down a script driving the wallet, not to replace a strong password.
   */
  private async guarded<R>(check: () => Promise<R>): Promise<R> {
    if (!this.attemptsLoaded) {
      this.attemptsLoaded = true;
      const saved = await this.attemptsStore?.get().catch(() => undefined);
      if (saved) {
        this.failedAttempts = Math.max(this.failedAttempts, saved.failed);
        this.blockedUntil = Math.max(this.blockedUntil, saved.blockedUntil);
      }
    }
    const wait = this.blockedUntil - this.now();
    if (wait > 0) throw new TooManyAttemptsError(wait);
    try {
      const result = await check();
      if (this.failedAttempts || this.blockedUntil) await this.attemptsStore?.clear().catch(() => undefined);
      this.failedAttempts = 0;
      this.blockedUntil = 0;
      return result;
    } catch (error) {
      if (error instanceof WrongPasswordError) {
        this.failedAttempts += 1;
        if (this.failedAttempts >= this.maxAttempts) {
          this.blockedUntil = this.now() + Math.min(this.lockoutMs * 2 ** (this.failedAttempts - this.maxAttempts), 15 * 60_000);
        }
        await this.attemptsStore?.set({ failed: this.failedAttempts, blockedUntil: this.blockedUntil }).catch(() => undefined);
      }
      throw error;
    }
  }

  /**
   * After the host restarted: if a session was persisted and is still within the auto-lock time, decrypt the vault with the saved key and come
   * back unlocked, with no password. Returns whether it did. Any problem (no session, expired, key no longer fits the vault) leaves the wallet locked.
   */
  async restore(): Promise<boolean> {
    return this.serialize(async () => {
      if (!this.sessionStore || this.isUnlocked()) return this.isUnlocked();
      const saved = await this.sessionStore.get();
      if (!saved) return false;
      if (this.autoLockMs > 0 && this.now() - saved.lastActivity > this.autoLockMs) {
        await this.sessionStore.clear();
        return false;
      }
      try {
        const vault = await this.storage.read();
        if (!vault) {
          await this.sessionStore.clear();
          return false;
        }
        const key = await crypto.subtle.importKey('jwk', saved.key, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
        const data = await decryptWithKey<T>(vault, key);
        this.adopt(data, key, fromBase64(saved.salt), saved.iterations, false);
        return true;
      } catch {
        await this.sessionStore.clear();
        return false;
      }
    });
  }

  /** Is there a vault in storage at all (false before the wallet is set up). */
  async isInitialized(): Promise<boolean> {
    return (await this.storage.read()) !== undefined;
  }

  isUnlocked(): boolean {
    return this.key !== undefined && this.data !== undefined;
  }

  /** The decrypted contents. Only while unlocked; the caller must not keep or log them. */
  getData(): T {
    if (!this.isUnlocked()) throw new VaultLockedError();
    this.touch();
    return this.data as T;
  }

  /** Set up the wallet: encrypt `initial` under `password`, store it, and leave the session unlocked. */
  async create(password: string, initial: T, recoveryMethods?: RecoveryMethodInput[], options: { pendingSetup?: boolean } = {}): Promise<void> {
    return this.serialize(async () => {
      if (await this.isInitialized()) throw new Error('A vault already exists; wipe it first to create a new one.');
      const { vault, key, salt } = await createEncryptedVault(initial, password, this.iterations, SESSION_KEY_EXTRACTABLE, recoveryMethods);
      if (options.pendingSetup) vault.walletCreated = false;
      await this.storage.write(vault);
      this.adopt(initial, key, salt, vault.iterations);
    });
  }

  /** True while first-run setup made this vault and the person has not pressed Continue yet (walletCreated === false). */
  async isSetupPending(): Promise<boolean> {
    return (await this.storage.read())?.walletCreated === false;
  }

  /** The person pressed Continue: the wallet now counts as created. */
  async completeSetup(): Promise<void> {
    return this.serialize(async () => {
      const stored = await this.storage.read();
      if (!stored) throw new Error('There is no wallet to finish setting up.');
      if (stored.walletCreated === false) await this.storage.write({ ...stored, walletCreated: true });
    });
  }

  /** Replace a locked vault after the owner proves control with its recovery phrase. Imported keys in the old vault cannot be recovered by a phrase. */
  async recover(password: string, initial: T): Promise<void> {
    return this.serialize(async () => {
      const { vault, key, salt } = await createEncryptedVault(initial, password, this.iterations, SESSION_KEY_EXTRACTABLE);
      await this.storage.write(vault);
      this.adopt(initial, key, salt, vault.iterations);
    });
  }

  /** Decrypt the stored vault into memory. Throws WrongPasswordError for a wrong password. */
  async unlock(password: string): Promise<void> {
    return this.serialize(async () => {
      const vault = await this.storage.read();
      if (!vault) throw new Error('No vault to unlock: set up the wallet first.');
      const opened = await this.guarded(() => unlockEncryptedVault<T>(vault, password, SESSION_KEY_EXTRACTABLE));
      if (vault.version < VAULT_VERSION) {
        // Upgrade only after the old password has opened v1. Keep the old record
        // available for rollback until the v2 record has been read back and checked.
        const upgraded = await createEncryptedVault(opened.data, password, this.iterations, SESSION_KEY_EXTRACTABLE);
        try {
          await this.storage.write(upgraded.vault);
          const check = await this.storage.read();
          if (!check) throw new Error('The upgraded vault could not be read back.');
          const verified = await unlockEncryptedVault<T>(check, password, SESSION_KEY_EXTRACTABLE);
          if (JSON.stringify(verified.data) !== JSON.stringify(opened.data)) throw new Error('The upgraded vault did not preserve all wallet data.');
          this.adopt(verified.data, verified.key, verified.salt, check.iterations);
        } catch (error) {
          await this.storage.write(vault);
          throw error;
        }
      } else {
        this.adopt(opened.data, opened.key, opened.salt, vault.iterations);
      }
    });
  }

  /** Drop the decrypted data and the key. The vault stays in storage. */
  lock(): void {
    const wasUnlocked = this.isUnlocked();
    this.data = undefined;
    this.key = undefined;
    this.salt = undefined;
    this.cancelTimer();
    void this.sessionStore?.clear().catch(() => undefined);
    if (wasUnlocked) this.emit();
  }

  /** Change the contents: `mutate` receives the current data and returns the new data. Re-encrypted with the session key and stored. */
  async update(mutate: (current: T) => T): Promise<void> {
    return this.serialize(async () => {
      if (!this.isUnlocked()) throw new VaultLockedError();
      const next = mutate(this.data as T);
      const stored = await this.storage.read();
      if (!stored) throw new Error('The encrypted vault disappeared while it was unlocked.');
      const encrypted = await encryptWithKey(next, this.key!, this.salt!, this.vaultIterations, stored.version);
      const vault = stored.version === VAULT_VERSION ? { ...stored, iv: encrypted.iv, data: encrypted.data } : encrypted;
      await this.storage.write(vault);
      this.data = next;
      this.touch();
    });
  }

  /** Check a password against the stored vault without changing the session (MetaMask asks again before it reveals the recovery phrase). Throws WrongPasswordError. */
  async verifyPassword(password: string): Promise<void> {
    const stored = await this.storage.read();
    if (!stored) throw new Error('No vault to check the password against.');
    await this.guarded(() => unlockEncryptedVault(stored, password));
  }

  /** Verify the old password against the stored vault, then re-encrypt everything under a fresh salt and key derived from the new one. */
  async changePassword(oldPassword: string, newPassword: string): Promise<void> {
    return this.serialize(async () => {
      const stored = await this.storage.read();
      if (!stored) throw new Error('No vault to change the password of.');
      const { data, key: oldKey } = await this.guarded(() => unlockEncryptedVault<T>(stored, oldPassword, true));
      const { vault, key, salt } = stored.version === VAULT_VERSION
        ? { ...(await rewrapVaultKey(stored, oldKey, newPassword)), key: oldKey }
        : await createEncryptedVault(data, newPassword, this.iterations, SESSION_KEY_EXTRACTABLE);
      await this.storage.write(vault);
      this.adopt(data, key, salt, vault.iterations);
    });
  }

  /** Recover a v2 vault with any two enrolled methods and change only the password wrapper. */
  async recoverWithMethods(methods: RecoveryMethodInput[], newPassword: string): Promise<void> {
    return this.serialize(async () => {
      const stored = await this.storage.read();
      if (!stored || stored.version !== VAULT_VERSION) throw new Error('This vault does not have whole-vault recovery configured.');
      if (!newPassword) throw new Error('A non-empty password is required.');
      let rawKey: Uint8Array;
      const phrase = methods.find((m) => m.type === 'phrase');
      const extra = methods.filter((m) => m.type !== 'phrase');
      if (stored.recoveryV3 && phrase && extra.length === 1 && methods.length === 2 && stored.recoveryV3.second.some((e) => e.id === extra[0].id)) {
        // version 3: the seed phrase plus any ONE extra method
        rawKey = await recoverKeyFromRecord(stored.recoveryV3, phrase, extra[0]);
      } else if (stored.recovery?.length) {
        // the older any-two record, still kept when the wallet could not reproduce a method of it (a code it never stored)
        rawKey = await unwrapRecoveryKey(stored, methods);
      } else if (stored.recoveryV3) {
        throw new Error('Enter your Secret Recovery Phrase and one other recovery method enrolled for this wallet.');
      } else {
        rawKey = await unwrapRecoveryKey(stored, methods);
      }
      await this.finishRecovery(stored, rawKey, newPassword);
    });
  }

  /** Open the vault with the recovered data key, lock it under the new password, write it, read it back and check it. The key bytes are wiped. Runs inside serialize(). */
  private async finishRecovery(stored: EncryptedVault, rawKey: Uint8Array, newPassword: string): Promise<void> {
    try {
      const key = await crypto.subtle.importKey('raw', rawKey as BufferSource, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
      const data = await decryptWithKey<T>(stored, key);
      const changed = await rewrapVaultKey(stored, key, newPassword);
      try {
        await this.storage.write(changed.vault);
        const check = await this.storage.read();
        if (!check) throw new Error('The recovered vault could not be read back.');
        const verified = await unlockEncryptedVault<T>(check, newPassword, SESSION_KEY_EXTRACTABLE);
        if (JSON.stringify(verified.data) !== JSON.stringify(data)) throw new Error('Recovery did not preserve all wallet data.');
        this.adopt(verified.data, verified.key, verified.salt, check.iterations);
      } catch (error) {
        await this.storage.write(stored);
        throw error;
      }
    } finally {
      rawKey.fill(0);
    }
  }

  /**
   * 2026-12-04 (owner: an alternate way to open the vault if the seed phrase and the password are lost): recover with the TWO methods chosen for it, and NO phrase. Only works when the wallet turned it on (the record holds a pair). Sets a new password and unlocks.
   */
  async recoverWithoutPhrase(methods: RecoveryMethodInput[], newPassword: string): Promise<void> {
    return this.serialize(async () => {
      const stored = await this.storage.read();
      if (!stored || stored.version !== VAULT_VERSION || !stored.recoveryV3?.pair) throw new Error('Recovery without the seed phrase is not turned on for this wallet.');
      if (!newPassword) throw new Error('A non-empty password is required.');
      if (methods.length !== 2) throw new Error('Enter the two recovery methods you chose for recovery without the seed phrase.');
      const rawKey = await recoverKeyWithoutPhrase(stored.recoveryV3, methods[0], methods[1]);
      await this.finishRecovery(stored, rawKey, newPassword);
    });
  }

  /** The two methods recovery without the seed phrase needs (ids and types only), or an empty list when it is off. Readable while locked. */
  async phraseFreeMethods(): Promise<Array<{ id: string; type: string }>> {
    const stored = await this.storage.read();
    return stored?.recoveryV3 ? phraseFreePair(stored.recoveryV3) ?? [] : [];
  }

  /** Turn recovery without the seed phrase on with two of the wallet's extra methods (their secrets and the phrase are checked first; the password is optional while unlocked). */
  async enablePhraseFree(password: string | undefined, phrase: RecoveryMethodInput, first: RecoveryMethodInput, second: RecoveryMethodInput): Promise<void> {
    return this.changeRecovery(password, async (stored, rawKey) => {
      if (!stored.recoveryV3) throw new Error('This wallet has no recovery record to add this to.');
      const record = await enablePhraseFree(stored.recoveryV3, phrase, first, second);
      const again = await recoverKeyWithoutPhrase(record, first, second);
      try {
        if (again.length !== rawKey.length || again.some((b, i) => b !== rawKey[i])) throw new Error('Recovery without the seed phrase could not be verified.');
      } finally {
        again.fill(0);
      }
      return { next: { ...stored, recoveryV3: record }, check: { phrase, method: first } };
    });
  }

  /** Turn recovery without the seed phrase off. */
  async disablePhraseFree(password: string | undefined): Promise<void> {
    return this.changeRecovery(password, async (stored) => {
      if (!stored.recoveryV3) throw new Error('This wallet has no recovery record.');
      return { next: { ...stored, recoveryV3: disablePhraseFree(stored.recoveryV3) } };
    });
  }

  /** Enroll recovery factors for an unlocked v2 vault without changing its payload. */
  async enrollRecovery(password: string, methods: RecoveryMethodInput[], options: { replace?: boolean } = {}): Promise<void> {
    return this.serialize(async () => {
      const stored = await this.storage.read();
      if (!stored || stored.version !== VAULT_VERSION) throw new Error('Unlock and migrate the wallet before setting up recovery.');
      if (stored.recovery?.length && !options.replace) throw new Error('Recovery methods are already set up for this wallet.');
      if (!password) throw new Error('Enter the current wallet password.');
      const opened = await this.guarded(() => unlockEncryptedVault<T>(stored, password, true));
      const rawKey = new Uint8Array(await crypto.subtle.exportKey('raw', opened.key));
      try {
        const recovery = await wrapRecoveryShares(rawKey, methods);
        const next = { ...stored, recovery };
        await this.storage.write(next);
        try {
          const check = await this.storage.read();
          if (!check) throw new Error('Recovery setup could not be read back.');
          const reconstructed = await unwrapRecoveryKey(check, methods);
          let verifiedData: T;
          let key: CryptoKey;
          try {
            key = await crypto.subtle.importKey('raw', reconstructed as BufferSource, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
            verifiedData = await decryptWithKey<T>(check, key);
          } finally {
            reconstructed.fill(0);
          }
          if (JSON.stringify(verifiedData) !== JSON.stringify(opened.data)) throw new Error('Recovery setup did not preserve the wallet data.');
          this.adopt(verifiedData, key, fromBase64(check.salt), check.iterations);
        } catch (error) {
          await this.storage.write(stored);
          throw error;
        }
      } finally {
        rawKey.fill(0);
      }
    });
  }

  /** The raw data key for one recovery change: from the password when one is given (checked under the guess limit), else from the unlocked session's own key (the wallet must be unlocked). The caller wipes the bytes. */
  private async dataKeyForChange(stored: EncryptedVault, password: string | undefined): Promise<Uint8Array> {
    if (password === undefined) {
      if (!this.isUnlocked() || !this.key) throw new VaultLockedError();
      return new Uint8Array(await crypto.subtle.exportKey('raw', this.key));
    }
    if (!password) throw new Error('Enter the current wallet password.');
    const opened = await this.guarded(() => unlockEncryptedVault<T>(stored, password, SESSION_KEY_EXTRACTABLE));
    return new Uint8Array(await crypto.subtle.exportKey('raw', opened.key));
  }

  /**
   * 2026-12-04 (docs/design/vaultRecoveryDesign.txt, tasks R1 to R4): open the unlocked vault's data key for one recovery change. The password is checked (under the guess limit), `change` builds the next stored vault from K, and the result is written only after a dry-run
   * recovery from it reproduces K; the old vault is put back if the read-back fails. `change` returns the next stored vault and the secrets to dry-run with (the phrase and one extra method), or none for a removal (K and the data do not change).
   */
  private async changeRecovery(password: string | undefined, change: (stored: EncryptedVault, rawKey: Uint8Array) => Promise<{ next: EncryptedVault; check?: { phrase: RecoveryMethodInput; method: RecoveryMethodInput } }>): Promise<void> {
    return this.serialize(async () => {
      const stored = await this.storage.read();
      if (!stored || stored.version !== VAULT_VERSION) throw new Error('Unlock and migrate the wallet before setting up recovery.');
      const rawKey = await this.dataKeyForChange(stored, password);
      try {
        const { next, check } = await change(stored, rawKey);
        if (next.recoveryV3) {
          const bad = recoveryRecordProblem(next.recoveryV3);
          if (bad) throw new Error(bad);
        }
        if (check && next.recoveryV3) {
          const again = await recoverKeyFromRecord(next.recoveryV3, check.phrase, check.method);
          try {
            if (again.length !== rawKey.length || again.some((b, i) => b !== rawKey[i])) throw new Error('Recovery setup could not be verified.');
          } finally {
            again.fill(0);
          }
        }
        await this.storage.write(next);
        const readBack = await this.storage.read();
        if (!readBack || canonicalJson(readBack.recoveryV3 ?? null) !== canonicalJson(next.recoveryV3 ?? null)) {
          await this.storage.write(stored);
          throw new Error('Recovery setup could not be read back.');
        }
      } finally {
        rawKey.fill(0);
      }
    });
  }

  /**
   * Add an extra recovery method, or replace the one with the same id (for example a new one-time code). With no version 3 record yet, one is built from the phrase and `method` (and `alsoKeep`, the methods an older record held that the wallet can still
   * reproduce). The older `recovery` list is dropped when `dropLegacy` is true (the wallet can reproduce everything it held, or the method being replaced is the one-time code), and kept otherwise so a code the wallet never stored still works.
   */
  async setRecoveryMethod(password: string | undefined, phrase: RecoveryMethodInput, method: RecoveryMethodInput, options: { alsoKeep?: RecoveryMethodInput[]; dropLegacy?: boolean } = {}): Promise<void> {
    return this.changeRecovery(password, async (stored, rawKey) => {
      let record: RecoveryRecordV3;
      if (stored.recoveryV3) {
        record = await setSecondMethod(stored.recoveryV3, rawKey, phrase, method);
      } else {
        const others = [...(options.alsoKeep ?? []).filter((m) => m.id !== method.id), method];
        record = await createRecoveryRecord(rawKey, phrase, others);
      }
      const { recovery: legacy, ...rest } = stored;
      const next: EncryptedVault = { ...rest, recoveryV3: record, ...(legacy && !options.dropLegacy ? { recovery: legacy } : {}) };
      return { next, check: { phrase, method } };
    });
  }

  /** Check that `method` really opens the second half (with the phrase) of the wallet's recovery record: the password is checked, nothing is changed. */
  async verifyRecoveryMethod(password: string | undefined, phrase: RecoveryMethodInput, method: RecoveryMethodInput): Promise<boolean> {
    return this.serialize(async () => {
      const stored = await this.storage.read();
      if (!stored?.recoveryV3) throw new Error('This wallet has no recovery record.');
      const rawKey = await this.dataKeyForChange(stored, password);
      try {
        const again = await recoverKeyFromRecord(stored.recoveryV3, phrase, method).catch(() => undefined);
        if (!again) return false;
        const ok = again.length === rawKey.length && again.every((b, i) => b === rawKey[i]);
        again.fill(0);
        return ok;
      } finally {
        rawKey.fill(0);
      }
    });
  }

  /** True while recovery is still the older any-two list (`recovery`) with no version 3 record: the wallet can then migrate it at the next password unlock. */
  async hasLegacyRecoveryOnly(): Promise<boolean> {
    const stored = await this.storage.read();
    return !!stored?.recovery?.length && !stored.recoveryV3;
  }

  /** Remove an extra recovery method. The wallet keeps at least one. K and the data do not change. */
  async removeRecoveryMethod(password: string | undefined, id: string): Promise<void> {
    return this.changeRecovery(password, async (stored) => {
      if (!stored.recoveryV3) throw new Error('This wallet has no recovery record to remove a method from.');
      return { next: { ...stored, recoveryV3: removeSecondMethod(stored.recoveryV3, id) } };
    });
  }

  /** The encrypted vault exactly as stored, for a backup file. It is ciphertext: useless without the password. */
  async exportBackup(): Promise<EncryptedVault> {
    const stored = await this.storage.read();
    if (!stored) throw new Error('There is no vault to back up.');
    return stored;
  }

  /** The public IDs/types only; never returns recovery shares or secrets. */
  async recoveryMethods(): Promise<Array<{ id: string; type: string }>> {
    const stored = await this.storage.read();
    if (stored?.recoveryV3) return recordMethods(stored.recoveryV3);
    return (stored?.recovery ?? []).map(({ id, type }) => ({ id, type }));
  }

  /** Non-secret recovery diagnostics for the Ladybug dump. Never returns vault data or recovery envelopes. */
  async recoveryStatus(): Promise<{ vaultVersion: number | null; recoveryMethodTypes: string[] }> {
    const stored = await this.storage.read();
    return {
      vaultVersion: stored?.version ?? null,
      recoveryMethodTypes: stored?.recoveryV3 ? recordMethods(stored.recoveryV3).map(({ type }) => type) : (stored?.recovery ?? []).map(({ type }) => type),
    };
  }

  /** Restore a backup made by exportBackup. The password must open it; an existing vault must be wiped first. Leaves the session unlocked. */
  async importBackup(vault: EncryptedVault, password: string): Promise<void> {
    return this.serialize(async () => {
      if (await this.isInitialized()) throw new Error('A vault already exists; wipe it first to restore a backup.');
      const { data, key, salt } = await this.guarded(() => unlockEncryptedVault<T>(vault, password, SESSION_KEY_EXTRACTABLE));
      await this.storage.write(vault);
      this.adopt(data, key, salt, vault.iterations);
    });
  }

  /** 2026-12-28 (owner: the wallet is restored completely, imported accounts included): restore a backup whose password is forgotten. Its own recovery methods open it and set a new password; a wrong one leaves no wallet behind. */
  async recoverBackup(vault: EncryptedVault, methods: RecoveryMethodInput[], newPassword: string): Promise<void> {
    if (await this.isInitialized()) throw new Error('A vault already exists; wipe it first to restore a backup.');
    await this.storage.write(vault);
    try {
      if (methods.some((m) => m.type === 'phrase')) await this.recoverWithMethods(methods, newPassword);
      else await this.recoverWithoutPhrase(methods, newPassword);
    } catch (error) {
      await this.storage.clear();
      throw error;
    }
  }

  /** Forgot the password: delete the vault (MetaMask: reset the wallet, then import again). Irreversible. */
  async wipe(): Promise<void> {
    return this.serialize(async () => {
      this.lock();
      await this.storage.clear();
    });
  }

  /** Activity: restart the auto-lock countdown. */
  touch(): void {
    this.cancelTimer();
    if (this.autoLockMs > 0 && this.isUnlocked()) this.timer = this.setTimer(() => this.lock(), this.autoLockMs);
    if (this.isUnlocked()) void this.persistSession();
  }

  setAutoLockMs(ms: number): void {
    this.autoLockMs = Math.max(0, ms);
    this.touch();
  }

  /** Subscribe to lock / unlock; returns the unsubscribe function. */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private async persistSession(): Promise<void> {
    if (!this.sessionStore || !this.key || !this.salt) return;
    try {
      const jwk = await crypto.subtle.exportKey('jwk', this.key);
      await this.sessionStore.set({ key: jwk, salt: toBase64(this.salt), iterations: this.vaultIterations, lastActivity: this.now() });
    } catch {
      // The key was derived non-extractable (no session store at creation); nothing to persist.
    }
  }

  private adopt(data: T, key: CryptoKey, salt: Uint8Array, iterations: number, announce = true): void {
    const wasUnlocked = this.isUnlocked();
    this.data = data;
    this.key = key;
    this.salt = salt;
    this.vaultIterations = iterations;
    this.touch();
    if (!wasUnlocked && announce) this.emit();
  }

  private cancelTimer(): void {
    if (this.timer !== undefined) {
      this.clearTimer(this.timer);
      this.timer = undefined;
    }
  }

  private emit(): void {
    for (const l of Array.from(this.listeners)) l();
  }

  /** One operation at a time: two updates racing could otherwise overwrite each other's write. */
  private serialize<R>(op: () => Promise<R>): Promise<R> {
    const run = this.queue.then(op, op);
    this.queue = run.catch(() => undefined);
    return run;
  }
}

export { WrongPasswordError };
