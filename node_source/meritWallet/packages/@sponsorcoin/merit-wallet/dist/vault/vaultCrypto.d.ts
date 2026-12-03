export declare const VAULT_VERSION = 2;
export declare const VAULT_ALGORITHM = "aes-256-gcm-envelope/pbkdf2-sha256";
export declare const LEGACY_VAULT_VERSION = 1;
export declare const LEGACY_VAULT_ALGORITHM = "pbkdf2-sha256/aes-256-gcm";
/** MetaMask's current PBKDF2 iteration count for its vault. */
export declare const DEFAULT_PBKDF2_ITERATIONS = 600000;
export interface EncryptedVault {
    version: number;
    algorithm: string;
    iterations: number;
    salt: string;
    iv: string;
    data: string;
    /** v2: AES-GCM-wrapped random data key. Absent in v1. */
    wrappedKey?: string;
    /** v2: nonce used to wrap the data key. Absent in v1. */
    keyIv?: string;
    /** v2: two-of-many recovery shares; factors themselves are never stored here. */
    recovery?: RecoveryEnvelope[];
    /**
     * 2026-12-03 (owner): false from the moment first-run setup creates the vault until the person presses Continue on the phrase page; then true.
     * Plain text on purpose: it must be readable before any unlock. Absent (every wallet made before this field) means created, so an old wallet is never discarded.
     * A vault that is still false when the wallet starts again was never confirmed, and is discarded so setup begins again.
     */
    walletCreated?: boolean;
}
export type RecoveryMethodType = 'phrase' | 'recovery-code';
export interface RecoveryMethodInput {
    id: string;
    type: RecoveryMethodType;
    secret: string;
}
export interface RecoveryEnvelope {
    id: string;
    type: RecoveryMethodType;
    salt: string;
    iv: string;
    share: string;
}
export declare class WrongPasswordError extends Error {
    constructor();
}
export declare function toBase64(bytes: Uint8Array): string;
export declare function fromBase64(b64: string): Uint8Array;
/** A one-time, 256-bit recovery secret. Display it once and ask the owner to save it offline. */
export declare function createRecoveryCode(): string;
/** 2026-12-03 (owner): the person may choose their own one-time recovery code. It is wrapped like the generated one (PBKDF2), so refuse a code that is short or made of a few repeated characters. 2026-12-03 (owner): 4 is the minimum, because the code is only one of the factors that recovery needs together (the phrase and others). Returns '' when acceptable, else the reason. */
export declare const MIN_CUSTOM_RECOVERY_CODE_LENGTH = 4;
export declare function recoveryCodeProblem(code: string): string;
/** Encrypt independent Shamir shares of the data key for the enrolled high-entropy methods. */
export declare function wrapRecoveryShares(dataKey: Uint8Array, methods: RecoveryMethodInput[]): Promise<RecoveryEnvelope[]>;
/** Recover the data key from any two distinct enrolled recovery methods. */
export declare function unwrapRecoveryKey(vault: EncryptedVault, methods: RecoveryMethodInput[]): Promise<Uint8Array>;
/** Stretch the password into the vault's AES-256-GCM key (non-extractable). */
export declare function deriveVaultKey(password: string, salt: Uint8Array, iterations?: number, extractable?: boolean): Promise<CryptoKey>;
/** Encrypt `data` (any JSON value) with an already derived key. */
export declare function encryptWithKey(data: unknown, key: CryptoKey, salt: Uint8Array, iterations: number, version?: number): Promise<EncryptedVault>;
/** Decrypt a vault with an already derived key. Throws WrongPasswordError when authentication fails. */
export declare function decryptWithKey<T = unknown>(vault: EncryptedVault, key: CryptoKey): Promise<T>;
/** Create a new encrypted vault: fresh salt and iv, key derived from the password. Returns the vault and the key (to keep for the session). */
export declare function createEncryptedVault(data: unknown, password: string, iterations?: number, extractableKey?: boolean, recoveryMethods?: RecoveryMethodInput[]): Promise<{
    vault: EncryptedVault;
    key: CryptoKey;
    salt: Uint8Array;
}>;
/** Unlock: derive the key from the password and the vault's own salt, decrypt. Returns the data and the key. */
export declare function unlockEncryptedVault<T = unknown>(vault: EncryptedVault, password: string, extractableKey?: boolean): Promise<{
    data: T;
    key: CryptoKey;
    salt: Uint8Array;
}>;
/** Replace only the password wrapper; the encrypted wallet payload and its data key stay unchanged. */
export declare function rewrapVaultKey(vault: EncryptedVault, key: CryptoKey, newPassword: string): Promise<{
    vault: EncryptedVault;
    salt: Uint8Array;
}>;
