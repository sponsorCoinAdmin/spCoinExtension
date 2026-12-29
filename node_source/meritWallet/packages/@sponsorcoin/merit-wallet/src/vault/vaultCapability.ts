// File: src/vault/vaultCapability.ts
//
// 2026-10-11 (docs/design/accountAuthDesign.txt section 14.3, items V1 / V2) -- the VAULT CAPABILITY: what the wallet's panels ask of any place that keeps keys under a credential, written once. The stores differ
// (the extension: chrome.storage.local; a browser: IndexedDB; a phone: Keychain / Keystore with biometrics; the web's dev server keystore); the panels (reset password, remove wallet, reveal key, backup, add account)
// call this one interface and take their wording from `label`. createLocalVault() builds it over the vault that already lives in this folder (VaultSession + WalletAccounts), so ANY host that can supply a
// VaultStorage (ciphertext only) gets the whole capability with no new crypto: the browser vault is this plus an IndexedDB storage. Pure TypeScript over WebCrypto, no React and no DOM.
//
// The credential is not assumed to be a password: { kind: 'password' | 'pin' | 'biometric', value }. A local vault opens with a password or a PIN (the value is the secret); 'biometric' is for a host that
// supplies its own unlock (a phone) and is refused here with 'unsupported'.
import { createRecoveryCode, recoveryCodeProblem, recoveryRecordProblem, WrongPasswordError, type EncryptedVault, type RecoveryMethodInput, type RecoveryMethodType } from './vaultCrypto';
import type { WalletPlatform } from '../auth/authenticator';
import { TooManyAttemptsError, VaultLockedError, VaultSession, type VaultSessionOptions } from './vaultSession';
import { WalletAccountError, WalletAccounts, createWallet, walletContentsFromMnemonic, type WalletAccountRecord, type WalletVaultContents } from './walletAccounts';

export type VaultCredentialKind = 'password' | 'pin' | 'biometric';

export interface VaultCredential {
  kind: VaultCredentialKind;
  value: string;
}

export type VaultErrorCode =
  | 'wrong_credential'
  | 'locked_out'
  | 'locked'
  | 'not_set_up'
  | 'already_set_up'
  | 'weak_credential'
  | 'same_credential'
  | 'invalid_phrase'
  | 'invalid_key'
  | 'invalid_backup'
  | 'unknown_account'
  | 'unsupported';

/** The one error set every vault reports in. `retryAfterMs` is set for 'locked_out'. */
export class VaultError extends Error {
  readonly code: VaultErrorCode;
  readonly retryAfterMs?: number;
  constructor(code: VaultErrorCode, message: string, retryAfterMs?: number) {
    super(message);
    this.name = 'VaultError';
    this.code = code;
    this.retryAfterMs = retryAfterMs;
  }
}

export interface VaultCapabilities {
  create: boolean;
  importPhrase: boolean;
  importKey: boolean;
  backup: boolean;
  changeCredential: boolean;
  delete: boolean;
  revealKey: boolean;
  revealPhrase: boolean;
  biometric: boolean;
  /** 2026-11-10: this vault can delete one account (removeAccount below). Absent = no. */
  removeAccount?: boolean;
}

export interface VaultAccount {
  address: string;
  name: string;
  source: 'generated' | 'imported';
  /** One of Hardhat's published dev keys: may sign only on the local test chain. */
  devOrigin: boolean;
}

export interface VaultCapability {
  /** The words the panels use for "where the keys are kept": 'this device', 'this browser', 'the dev server'. */
  readonly label: string;
  /** Where this wallet runs (docs/design/accountAuthDesign.txt section 18 3.2): decides the bracket of its name. Optional: a vault that does not say is named from its authenticator's id. */
  readonly platform?: WalletPlatform;
  readonly capabilities: VaultCapabilities;
  hasWallet(): Promise<boolean>;
  isUnlocked(): boolean;
  /** Set a new wallet up under the credential. The recovery phrase is returned ONCE, for the "write this down" screen. */
  create(credential: VaultCredential, options?: { recoveryCode?: string; pendingSetup?: boolean }): Promise<{ recoveryPhrase: string; recoveryCode: string; accounts: VaultAccount[] }>;
  /** Set a wallet up from an existing recovery phrase (the same derivation as every other vault, so the same phrase gives the same accounts). */
  importPhrase(phrase: string, credential: VaultCredential): Promise<VaultAccount[]>;
  /** Import an existing phrase and enroll the phrase plus a new one-time code for whole-vault recovery. */
  importPhraseWithRecovery(phrase: string, credential: VaultCredential, recoveryCode: string, options?: { pendingSetup?: boolean }): Promise<{ accounts: VaultAccount[]; recoveryCode: string }>;
  /** 2026-12-03 (owner): the person pressed Continue on the phrase page; the wallet now counts as created (walletCreated). Omitted by a vault that has no such step. */
  completeSetup?(): Promise<void>;
  /** Recover access to a locked vault using its Secret Recovery Phrase, replacing its password. Imported private-key accounts are not recoverable from the phrase. */
  recoverFromPhrase(phrase: string, credential: VaultCredential): Promise<VaultAccount[]>;
  /** Recover the existing v2 vault with any two enrolled methods; preserves all vault data. */
  recoverWithMethods(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
  /** 2026-12-28: restore a backup file with its recovery methods instead of its password, under a new password. Omitted by a vault without it. */
  recoverBackup?(file: string, methods: RecoveryMethodInput[], newPassword: string): Promise<VaultAccount[]>;
  /** Public method IDs/types only. */
  recoveryMethods(): Promise<Array<{ id: string; type: string }>>;
  /** 2026-12-04 (owner): the OPTIONAL way to recover with TWO of the extra methods and NO seed phrase. The two methods it needs (empty when off; readable while locked), recovering with them, and turning it on or off (the credential is optional while unlocked). Omitted by a vault without it. */
  phraseFreeRecoveryMethods?(): Promise<Array<{ id: string; type: string }>>;
  recoverWithoutPhrase?(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
  enablePhraseFreeRecovery?(credential: VaultCredential | undefined, methods: RecoveryMethodInput[]): Promise<void>;
  disablePhraseFreeRecovery?(credential: VaultCredential | undefined): Promise<void>;
  /** Vault version and recovery-factor types only, for non-secret diagnostics. */
  recoveryStatus(): Promise<{ vaultVersion: number | null; recoveryMethodTypes: string[] }>;
  /** Check the current password and prepare recovery materials without enrolling them. */
  prepareRecovery(credential: VaultCredential): Promise<{ recoveryPhrase: string; recoveryCode: string }>;
  /** Enroll the phrase and code after the owner confirms both were saved. */
  enableRecovery(credential: VaultCredential, recoveryCode: string): Promise<void>;
  importKey(privateKey: string, name?: string): Promise<VaultAccount>;
  /** Derive the next account from the recovery phrase (unlocked only). */
  addAccount(name?: string): Promise<VaultAccount>;
  /** Make an account of this vault the active one (the vault remembers it; the host decides what the app does with that). */
  setActive(address: string): Promise<void>;
  /** The address the vault last marked active, if any. */
  activeAddress(): string | undefined;
  unlock(credential: VaultCredential): Promise<void>;
  /** 2026-12-05 (owner): check the password against the stored vault WITHOUT unlocking (the unlock screen asks the passkey / authenticator step only after the password is right). Throws like unlock does. Omitted: the screen cannot check first. */
  verifyCredential?(credential: VaultCredential): Promise<void>;
  lock(): void;
  accounts(): VaultAccount[];
  changeCredential(current: VaultCredential, next: VaultCredential): Promise<void>;
  /** Re-checks the credential, then removes the wallet from this store. Irreversible. */
  deleteWallet(credential: VaultCredential): Promise<void>;
  /** The encrypted vault as a JSON string for a backup file (re-checks the credential; the file is useless without it). */
  exportBackup(credential: VaultCredential): Promise<string>;
  /** Restore a backup into an empty store. */
  importBackup(file: string, credential: VaultCredential): Promise<VaultAccount[]>;
  /** 2026-11-10 (docs/design/meritWalletDesign.txt appendix A rows 7 and 8): delete ONE account from this vault, after the credential is checked. An imported key is erased; a phrase-derived account is hidden (the phrase still derives it). The active account is refused. */
  removeAccount?(credential: VaultCredential, address: string): Promise<void>;
  revealPrivateKey(credential: VaultCredential, address: string): Promise<string>;
  revealRecoveryPhrase(credential: VaultCredential): Promise<string>;
  /** 2026-12-03 (owner): the one-time recovery code, shown again after the password is asked (kept inside the encrypted vault). Omitted by a vault that does not keep them (then the Config page hides those rows). */
  revealRecoveryCode?(credential: VaultCredential): Promise<string>;
  /** 2026-12-03 (owner: Update Recovery Code / Email): after the password is checked, replace the one-time recovery code (the old one stops working) or the recovery email. */
  updateRecoveryCode?(credential: VaultCredential | undefined, newCode: string): Promise<void>;
  /**
   * 2026-12-04 (docs/design/vaultRecoveryDesign.txt): the recovery methods as the vault holds them. The Secret Recovery Phrase is always required plus any ONE of the extra methods; adding, replacing or removing an extra method needs only the password.
   * `secret` is the method's secret (a typed code, or the 64-hex key of a recovery file or passkey). Omitted by a vault that keeps no such record.
   */
  listRecoveryMethods?(): Promise<Array<{ id: string; type: RecoveryMethodType }>>;
  addRecoveryMethod?(credential: VaultCredential | undefined, method: { id: string; type: RecoveryMethodType; secret: string }): Promise<void>;
  removeRecoveryMethod?(credential: VaultCredential | undefined, id: string): Promise<void>;
  /** Check that a recovery method's secret still opens its envelope (a "test it" button): the password is asked, nothing changes. */
  checkRecoveryMethod?(credential: VaultCredential | undefined, method: { id: string; type: RecoveryMethodType; secret: string }): Promise<boolean>;
  /** Lock / unlock announcements; returns the unsubscribe function. */
  onChange(listener: () => void): () => void;
}

export const MIN_PASSWORD_LENGTH = 8;
export const MIN_PIN_LENGTH = 4;
export const BACKUP_FORMAT = 'merit-vault-backup';
/** The backup file's own version (the vault inside has its own, see vaultCrypto). */
export const BACKUP_FILE_VERSION = 1;
/** Bounds on the key-derivation work a backup file may ask for: a hostile file must not be able to stall the page with billions of rounds. */
export const MIN_BACKUP_ITERATIONS = 1;
export const MAX_BACKUP_ITERATIONS = 5_000_000;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** Read a backup file and check its shape BEFORE any key is derived. Throws invalid_backup (not a backup, damaged, or from a newer version). Nothing here decrypts: a wrong password and a tampered ciphertext both fail later as wrong_credential. */
export function parseBackupFile(file: string): EncryptedVault {
  const notBackup = () => new VaultError('invalid_backup', 'That file is not a wallet backup.');
  let parsed: { format?: unknown; version?: unknown; vault?: unknown };
  try {
    parsed = JSON.parse(file);
  } catch {
    throw notBackup();
  }
  if (!parsed || typeof parsed !== 'object' || parsed.format !== BACKUP_FORMAT) throw notBackup();
  if (typeof parsed.version === 'number' && parsed.version > BACKUP_FILE_VERSION) throw new VaultError('invalid_backup', 'That backup was made by a newer version of the wallet. Update the wallet to restore it.');
  if (parsed.version !== BACKUP_FILE_VERSION) throw notBackup();
  const v = parsed.vault as Partial<Record<keyof EncryptedVault, unknown>> | null | undefined;
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw notBackup();
  const text = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && BASE64.test(x);
  if (typeof v.version !== 'number' || typeof v.algorithm !== 'string') throw notBackup();
  if (typeof v.iterations !== 'number' || !Number.isInteger(v.iterations) || v.iterations < MIN_BACKUP_ITERATIONS || v.iterations > MAX_BACKUP_ITERATIONS) throw new VaultError('invalid_backup', 'That backup file is damaged.');
  if (!text(v.salt) || !text(v.iv) || !text(v.data)) throw new VaultError('invalid_backup', 'That backup file is damaged.');
  // 2026-12-04: a version 3 recovery record in the file is checked for shape before anything is derived
  if ((v as { recoveryV3?: unknown }).recoveryV3 !== undefined && recoveryRecordProblem((v as { recoveryV3?: unknown }).recoveryV3)) throw new VaultError('invalid_backup', 'That backup file is damaged.');
  return v as unknown as EncryptedVault;
}


export interface LocalVaultOptions extends VaultSessionOptions {
  /** 2026-12-04: an existing session and accounts to build the capability over (the storage options are then not used). */
  existing?: { session: VaultSession<WalletVaultContents>; accounts: WalletAccounts };
  label?: string;
  /** Where this wallet runs ('web' for the browser vault); decides the bracket of its name. */
  platform?: WalletPlatform;
}

/** 2026-12-04 (owner): the recovery changes take NO credential while the wallet is unlocked (undefined or null): the unlocked session's own key is used. A credential, when given, is still checked. */
const optionalSecret = (credential: VaultCredential | undefined | null): string | undefined => (credential ? secretOf(credential, false) : undefined);

function secretOf(credential: VaultCredential, forNew: boolean): string {
  if (credential.kind === 'biometric') throw new VaultError('unsupported', 'This vault opens with a password or a PIN.');
  const value = String(credential.value ?? '');
  if (forNew) {
    const min = credential.kind === 'pin' ? MIN_PIN_LENGTH : MIN_PASSWORD_LENGTH;
    if (value.length < min) throw new VaultError('weak_credential', `A ${credential.kind} must be at least ${min} characters.`);
  }
  return value;
}

function mapError(error: unknown): never {
  if (error instanceof VaultError) throw error;
  if (error instanceof WrongPasswordError) throw new VaultError('wrong_credential', 'Incorrect password.');
  if (error instanceof TooManyAttemptsError) throw new VaultError('locked_out', error.message, error.retryAfterMs);
  if (error instanceof VaultLockedError) throw new VaultError('locked', 'The wallet is locked.');
  if (error instanceof WalletAccountError) {
    const m = error.message;
    if (/recovery phrase is not valid/i.test(m)) throw new VaultError('invalid_phrase', m);
    if (/64 hexadecimal|already in this wallet/i.test(m)) throw new VaultError('invalid_key', m);
    if (/not in this wallet/i.test(m)) throw new VaultError('unknown_account', m);
    throw new VaultError('unsupported', m);
  }
  const message = error instanceof Error ? error.message : String(error);
  if (/No vault/i.test(message)) throw new VaultError('not_set_up', 'The wallet has not been set up yet.');
  if (/already exists/i.test(message)) throw new VaultError('already_set_up', 'A wallet already exists here.');
  throw error;
}

const toAccount = (a: WalletAccountRecord): VaultAccount => ({ address: a.address, name: a.name, source: a.source, devOrigin: a.devOrigin });

/** The pieces behind a local vault, for a host that also needs to SIGN with it (the session and the accounts stay inside that host; a UI page only ever gets the capability). */
export interface LocalVaultParts {
  vault: VaultCapability;
  session: VaultSession<WalletVaultContents>;
  accounts: WalletAccounts;
}

/** The whole vault capability over a VaultStorage (ciphertext only): the extension passes chrome.storage, a browser IndexedDB, a test a Map. */
export function createLocalVault(options: LocalVaultOptions): VaultCapability {
  return createLocalVaultParts(options).vault;
}

/** Like createLocalVault, but also returns the session and the accounts (for createVaultAuthenticator). */
export function createLocalVaultParts(options: LocalVaultOptions): LocalVaultParts {
  // 2026-12-04: a host that already holds the session and the accounts (the extension's background worker) passes them in, so this capability shares its unlock state
  const session = options.existing?.session ?? new VaultSession<WalletVaultContents>(options);
  const wallet = options.existing?.accounts ?? new WalletAccounts(session);
  const guard = async <R>(run: () => Promise<R>): Promise<R> => {
    try {
      return await run();
    } catch (error) {
      return mapError(error);
    }
  };
  const list = () => wallet.list().map(toAccount);
  let startupChecked = false;
  // a wallet THIS running copy made and is still setting up is never discarded by the start-up check (only one left by an earlier run is)
  let createdThisRun = false;

  const vault: VaultCapability = {
    label: options.label ?? 'this device',
    platform: options.platform,
    capabilities: { create: true, importPhrase: true, importKey: true, backup: true, changeCredential: true, delete: true, revealKey: true, revealPhrase: true, biometric: false, removeAccount: true },
    // 2026-12-03 (owner): the first time this running wallet asks, a vault that setup made but the person never confirmed (walletCreated false) is discarded, so a closed or lost setup starts again and cannot be unlocked with just the password.
    hasWallet: async () => {
      if (!startupChecked) {
        startupChecked = true;
        if (!createdThisRun && (await session.isSetupPending())) await session.wipe();
      }
      return session.isInitialized();
    },
    completeSetup: () => guard(() => session.completeSetup()),
    isUnlocked: () => session.isUnlocked(),
    create: (credential, createOptions) =>
      guard(async () => {
        const secret = secretOf(credential, true);
        const chosen = createOptions?.recoveryCode?.trim();
        if (chosen) { const problem = recoveryCodeProblem(chosen); if (problem) throw new Error(problem); }
        const recoveryCode = chosen || createRecoveryCode();
        const { mnemonic } = await createWallet(session, secret, { recoveryCode, pendingSetup: createOptions?.pendingSetup });
        if (createOptions?.pendingSetup) createdThisRun = true;
        return { recoveryPhrase: mnemonic, recoveryCode, accounts: list() };
      }),
    importPhrase: (phrase, credential) =>
      guard(async () => {
        const secret = secretOf(credential, true);
        await createWallet(session, secret, { mnemonic: phrase });
        return list();
      }),
    importPhraseWithRecovery: (phrase, credential, recoveryCode, importOptions) =>
      guard(async () => {
        const secret = secretOf(credential, true);
        await createWallet(session, secret, { mnemonic: phrase, recoveryCode, pendingSetup: importOptions?.pendingSetup });
        if (importOptions?.pendingSetup) createdThisRun = true;
        return { accounts: list(), recoveryCode };
      }),
    recoverFromPhrase: (phrase, credential) =>
      guard(async () => {
        const secret = secretOf(credential, true);
        const contents = await walletContentsFromMnemonic(phrase);
        await session.recover(secret, contents);
        return list();
      }),
    recoverWithMethods: (methods, newPassword) => guard(() => session.recoverWithMethods(methods, secretOf({ kind: 'password', value: newPassword }, true))),
    recoveryMethods: () => session.recoveryMethods(),
    phraseFreeRecoveryMethods: () => session.phraseFreeMethods(),
    recoverWithoutPhrase: (methods, newPassword) => guard(() => session.recoverWithoutPhrase(methods, secretOf({ kind: 'password', value: newPassword }, true))),
    enablePhraseFreeRecovery: (credential, methods) => guard(async () => {
      if (methods.length !== 2) throw new Error('Choose two recovery methods.');
      const secret = optionalSecret(credential);
      const phrase = secret === undefined ? wallet.phraseForRecovery() : await wallet.revealMnemonic(secret);
      await session.enablePhraseFree(secret, { id: 'phrase', type: 'phrase', secret: phrase }, methods[0], methods[1]);
    }),
    disablePhraseFreeRecovery: (credential) => guard(async () => session.disablePhraseFree(optionalSecret(credential))),
    recoveryStatus: () => session.recoveryStatus(),
    prepareRecovery: (credential) => guard(async () => ({
      recoveryPhrase: await wallet.revealMnemonic(secretOf(credential, false)),
      recoveryCode: createRecoveryCode(),
    })),
    enableRecovery: (credential, recoveryCode) => guard(async () => {
      const secret = secretOf(credential, false);
      const recoveryPhrase = await wallet.revealMnemonic(secret);
      await session.setRecoveryMethod(secret, { id: 'phrase', type: 'phrase', secret: recoveryPhrase }, { id: 'recovery-code', type: 'recovery-code', secret: recoveryCode }, { dropLegacy: true });
      await wallet.setRecoveryCode(recoveryCode);
    }),
    listRecoveryMethods: () => guard(async () => (await session.recoveryMethods()).map((m) => ({ id: m.id, type: m.type as RecoveryMethodType }))),
    addRecoveryMethod: (credential, method) => guard(async () => {
      const secret = optionalSecret(credential);
      const phrase = secret === undefined ? wallet.phraseForRecovery() : await wallet.revealMnemonic(secret);
      // the one-time code the wallet kept is carried over, so a new method never drops it; replacing the code itself revokes the old one
      const kept = wallet.recoveryCodeKept();
      const alsoKeep: RecoveryMethodInput[] = kept && method.id !== 'recovery-code' ? [{ id: 'recovery-code', type: 'recovery-code', secret: kept }] : [];
      await session.setRecoveryMethod(secret, { id: 'phrase', type: 'phrase', secret: phrase }, method, { alsoKeep, dropLegacy: method.id === 'recovery-code' || !!kept });
      if (method.id === 'recovery-code') await wallet.setRecoveryCode(method.secret);
    }),
    checkRecoveryMethod: (credential, method) => guard(async () => {
      const secret = optionalSecret(credential);
      return session.verifyRecoveryMethod(secret, { id: 'phrase', type: 'phrase', secret: secret === undefined ? wallet.phraseForRecovery() : await wallet.revealMnemonic(secret) }, method);
    }),
    removeRecoveryMethod: (credential, id) => guard(async () => {
      await session.removeRecoveryMethod(optionalSecret(credential), id);
      if (id === 'recovery-code') await wallet.clearRecoveryCode();
    }),
    importKey: (privateKey, name) => guard(async () => toAccount(await wallet.importPrivateKey(privateKey, name))),
    addAccount: (name) => guard(async () => toAccount(await wallet.addDerived(name))),
    setActive: (address) => guard(() => wallet.setActive(address)),
    activeAddress: () => {
      try {
        return wallet.activeAddress();
      } catch {
        return undefined;
      }
    },
    verifyCredential: (credential) => guard(async () => session.verifyPassword(secretOf(credential, false))),
    unlock: (credential) => guard(async () => {
      const secret = secretOf(credential, false);
      await session.unlock(secret);
      // 2026-12-04 (docs/design/vaultRecoveryDesign.txt section 5): a wallet on the older any-two recovery that kept its one-time code is moved to the version 3 record now. The dry-run inside setRecoveryMethod proves the new record recovers K before it is written; any failure leaves the old record as it was.
      await migrateLegacyRecovery(session, wallet, secret);
    }),
    lock: () => session.lock(),
    accounts: () => {
      try {
        return list();
      } catch (error) {
        return mapError(error);
      }
    },
    changeCredential: (current, next) =>
      guard(async () => {
        const from = secretOf(current, false);
        const to = secretOf(next, true);
        if (from === to) throw new VaultError('same_credential', 'The new password must be different from the current password.');
        await session.changePassword(from, to);
      }),
    deleteWallet: (credential) =>
      guard(async () => {
        await session.verifyPassword(secretOf(credential, false));
        await session.wipe();
      }),
    exportBackup: (credential) =>
      guard(async () => {
        await session.verifyPassword(secretOf(credential, false));
        return JSON.stringify({ format: BACKUP_FORMAT, version: 1, vault: await session.exportBackup() });
      }),
    importBackup: (file, credential) =>
      guard(async () => {
        const backupVault = parseBackupFile(file);
        await session.importBackup(backupVault, secretOf(credential, false));
        return list();
      }),
    recoverBackup: (file, methods, newPassword) =>
      guard(async () => {
        await session.recoverBackup(parseBackupFile(file), methods, secretOf({ kind: 'password', value: newPassword }, true));
        return list();
      }),
    removeAccount: (credential, address) =>
      guard(async () => {
        await session.verifyPassword(secretOf(credential, false));
        await wallet.removeAccount(address);
      }),
    revealPrivateKey: (credential, address) => guard(async () => wallet.revealPrivateKey(secretOf(credential, false), address)),
    revealRecoveryPhrase: (credential) => guard(async () => wallet.revealMnemonic(secretOf(credential, false))),
    revealRecoveryCode: (credential) => guard(async () => wallet.revealRecoveryCode(secretOf(credential, false))),
    updateRecoveryCode: (credential, newCode) => guard(async () => {
      const code = String(newCode ?? '').trim();
      const problem = recoveryCodeProblem(code);
      if (problem) throw new Error(problem);
      const secret = optionalSecret(credential);
      const phrase = secret === undefined ? wallet.phraseForRecovery() : await wallet.revealMnemonic(secret);
      // 2026-12-04: the code is one extra method of the version 3 record; changing it needs only the password (the phrase is in the vault) and touches no other method
      await session.setRecoveryMethod(secret, { id: 'phrase', type: 'phrase', secret: phrase }, { id: 'recovery-code', type: 'recovery-code', secret: code }, { dropLegacy: true });
      await wallet.setRecoveryCode(code);
    }),
    onChange: (listener) => session.onChange(listener),
  };
  return { vault, session, accounts: wallet };
}

/**
 * 2026-12-04 (docs/design/vaultRecoveryDesign.txt section 5): move a wallet on the older any-two recovery that kept its one-time code to the version 3 record, at a password unlock. The dry-run inside setRecoveryMethod proves the new record recovers K before it is
 * written; any failure leaves the older record exactly as it was. Exported so a host that unlocks the session itself (the extension's background worker) can run it too.
 */
export async function migrateLegacyRecovery(session: VaultSession<WalletVaultContents>, wallet: WalletAccounts, password: string): Promise<void> {
  try {
    const code = wallet.recoveryCodeKept();
    if (code && (await session.hasLegacyRecoveryOnly())) {
      await session.setRecoveryMethod(password, { id: 'phrase', type: 'phrase', secret: await wallet.revealMnemonic(password) }, { id: 'recovery-code', type: 'recovery-code', secret: code }, { dropLegacy: true });
    }
  } catch {
    /* the older record keeps working */
  }
}
