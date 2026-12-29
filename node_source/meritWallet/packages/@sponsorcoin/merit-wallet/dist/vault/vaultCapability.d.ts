import { type EncryptedVault, type RecoveryMethodInput, type RecoveryMethodType } from './vaultCrypto';
import type { WalletPlatform } from '../auth/authenticator';
import { VaultSession, type VaultSessionOptions } from './vaultSession';
import { WalletAccounts, type WalletVaultContents } from './walletAccounts';
export type VaultCredentialKind = 'password' | 'pin' | 'biometric';
export interface VaultCredential {
    kind: VaultCredentialKind;
    value: string;
}
export type VaultErrorCode = 'wrong_credential' | 'locked_out' | 'locked' | 'not_set_up' | 'already_set_up' | 'weak_credential' | 'same_credential' | 'invalid_phrase' | 'invalid_key' | 'invalid_backup' | 'unknown_account' | 'unsupported';
/** The one error set every vault reports in. `retryAfterMs` is set for 'locked_out'. */
export declare class VaultError extends Error {
    readonly code: VaultErrorCode;
    readonly retryAfterMs?: number;
    constructor(code: VaultErrorCode, message: string, retryAfterMs?: number);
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
    create(credential: VaultCredential, options?: {
        recoveryCode?: string;
        pendingSetup?: boolean;
    }): Promise<{
        recoveryPhrase: string;
        recoveryCode: string;
        accounts: VaultAccount[];
    }>;
    /** Set a wallet up from an existing recovery phrase (the same derivation as every other vault, so the same phrase gives the same accounts). */
    importPhrase(phrase: string, credential: VaultCredential): Promise<VaultAccount[]>;
    /** Import an existing phrase and enroll the phrase plus a new one-time code for whole-vault recovery. */
    importPhraseWithRecovery(phrase: string, credential: VaultCredential, recoveryCode: string, options?: {
        pendingSetup?: boolean;
    }): Promise<{
        accounts: VaultAccount[];
        recoveryCode: string;
    }>;
    /** 2026-12-03 (owner): the person pressed Continue on the phrase page; the wallet now counts as created (walletCreated). Omitted by a vault that has no such step. */
    completeSetup?(): Promise<void>;
    /** Recover access to a locked vault using its Secret Recovery Phrase, replacing its password. Imported private-key accounts are not recoverable from the phrase. */
    recoverFromPhrase(phrase: string, credential: VaultCredential): Promise<VaultAccount[]>;
    /** Recover the existing v2 vault with any two enrolled methods; preserves all vault data. */
    recoverWithMethods(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
    /** 2026-12-28: restore a backup file with its recovery methods instead of its password, under a new password. Omitted by a vault without it. */
    recoverBackup?(file: string, methods: RecoveryMethodInput[], newPassword: string): Promise<VaultAccount[]>;
    /** Public method IDs/types only. */
    recoveryMethods(): Promise<Array<{
        id: string;
        type: string;
    }>>;
    /** 2026-12-04 (owner): the OPTIONAL way to recover with TWO of the extra methods and NO seed phrase. The two methods it needs (empty when off; readable while locked), recovering with them, and turning it on or off (the credential is optional while unlocked). Omitted by a vault without it. */
    phraseFreeRecoveryMethods?(): Promise<Array<{
        id: string;
        type: string;
    }>>;
    recoverWithoutPhrase?(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
    enablePhraseFreeRecovery?(credential: VaultCredential | undefined, methods: RecoveryMethodInput[]): Promise<void>;
    disablePhraseFreeRecovery?(credential: VaultCredential | undefined): Promise<void>;
    /** Vault version and recovery-factor types only, for non-secret diagnostics. */
    recoveryStatus(): Promise<{
        vaultVersion: number | null;
        recoveryMethodTypes: string[];
    }>;
    /** Check the current password and prepare recovery materials without enrolling them. */
    prepareRecovery(credential: VaultCredential): Promise<{
        recoveryPhrase: string;
        recoveryCode: string;
    }>;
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
    listRecoveryMethods?(): Promise<Array<{
        id: string;
        type: RecoveryMethodType;
    }>>;
    addRecoveryMethod?(credential: VaultCredential | undefined, method: {
        id: string;
        type: RecoveryMethodType;
        secret: string;
    }): Promise<void>;
    removeRecoveryMethod?(credential: VaultCredential | undefined, id: string): Promise<void>;
    /** Check that a recovery method's secret still opens its envelope (a "test it" button): the password is asked, nothing changes. */
    checkRecoveryMethod?(credential: VaultCredential | undefined, method: {
        id: string;
        type: RecoveryMethodType;
        secret: string;
    }): Promise<boolean>;
    /** Lock / unlock announcements; returns the unsubscribe function. */
    onChange(listener: () => void): () => void;
}
export declare const MIN_PASSWORD_LENGTH = 8;
export declare const MIN_PIN_LENGTH = 4;
export declare const BACKUP_FORMAT = "merit-vault-backup";
/** The backup file's own version (the vault inside has its own, see vaultCrypto). */
export declare const BACKUP_FILE_VERSION = 1;
/** Bounds on the key-derivation work a backup file may ask for: a hostile file must not be able to stall the page with billions of rounds. */
export declare const MIN_BACKUP_ITERATIONS = 1;
export declare const MAX_BACKUP_ITERATIONS = 5000000;
/** Read a backup file and check its shape BEFORE any key is derived. Throws invalid_backup (not a backup, damaged, or from a newer version). Nothing here decrypts: a wrong password and a tampered ciphertext both fail later as wrong_credential. */
export declare function parseBackupFile(file: string): EncryptedVault;
export interface LocalVaultOptions extends VaultSessionOptions {
    /** 2026-12-04: an existing session and accounts to build the capability over (the storage options are then not used). */
    existing?: {
        session: VaultSession<WalletVaultContents>;
        accounts: WalletAccounts;
    };
    label?: string;
    /** Where this wallet runs ('web' for the browser vault); decides the bracket of its name. */
    platform?: WalletPlatform;
}
/** The pieces behind a local vault, for a host that also needs to SIGN with it (the session and the accounts stay inside that host; a UI page only ever gets the capability). */
export interface LocalVaultParts {
    vault: VaultCapability;
    session: VaultSession<WalletVaultContents>;
    accounts: WalletAccounts;
}
/** The whole vault capability over a VaultStorage (ciphertext only): the extension passes chrome.storage, a browser IndexedDB, a test a Map. */
export declare function createLocalVault(options: LocalVaultOptions): VaultCapability;
/** Like createLocalVault, but also returns the session and the accounts (for createVaultAuthenticator). */
export declare function createLocalVaultParts(options: LocalVaultOptions): LocalVaultParts;
/**
 * 2026-12-04 (docs/design/vaultRecoveryDesign.txt section 5): move a wallet on the older any-two recovery that kept its one-time code to the version 3 record, at a password unlock. The dry-run inside setRecoveryMethod proves the new record recovers K before it is
 * written; any failure leaves the older record exactly as it was. Exported so a host that unlocks the session itself (the extension's background worker) can run it too.
 */
export declare function migrateLegacyRecovery(session: VaultSession<WalletVaultContents>, wallet: WalletAccounts, password: string): Promise<void>;
