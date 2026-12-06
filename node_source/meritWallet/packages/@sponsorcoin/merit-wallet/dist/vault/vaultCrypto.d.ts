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
    /** 2026-12-04: the version 3 recovery record (the seed phrase is always required, plus any ONE extra method). When present it replaces `recovery`. */
    recoveryV3?: RecoveryRecordV3;
    /**
     * 2026-12-03 (owner): false from the moment first-run setup creates the vault until the person presses Continue on the phrase page; then true.
     * Plain text on purpose: it must be readable before any unlock. Absent (every wallet made before this field) means created, so an old wallet is never discarded.
     * A vault that is still false when the wallet starts again was never confirmed, and is discarded so setup begins again.
     */
    walletCreated?: boolean;
}
/**
 * 2026-12-04 (docs/design/vaultRecoveryDesign.txt): the recovery method types. 'phrase' is the required half (S1); every other type is a way to open the second half (S2). 'recovery-code' is typed by the person (stretched with
 * PBKDF2); the rest give back a random 256-bit value and use HKDF.
 */
export type RecoveryMethodType = 'phrase' | 'recovery-code' | 'recovery-file' | 'passkey-prf' | 'personal-questions';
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
export interface HalfEnvelope {
    id: string;
    type: RecoveryMethodType;
    salt: string;
    iv: string;
    /** AES-GCM of a 32-byte half under the method's wrapping key. */
    wrapped: string;
}
/**
 * 2026-12-04 (owner: an alternate way to open the vault if the seed phrase and the password are lost): the OPTIONAL phrase-free route. S1 (the half the phrase locks) is ALSO locked under TWO chosen extra methods together, so those two methods, with no phrase, give S1; one of them then gives S2 (its normal
 * envelope) and K = S1 xor S2. One method alone gets nothing. Replacing or removing either of the two methods drops this envelope.
 */
export interface PairEnvelope {
    /** The two method ids, sorted. */
    ids: [string, string];
    types: [RecoveryMethodType, RecoveryMethodType];
    salt: string;
    iv: string;
    /** AES-GCM of S1 under the key derived from BOTH secrets. */
    wrapped: string;
}
export interface RecoveryRecordV3 {
    version: 3;
    phrase: HalfEnvelope;
    second: HalfEnvelope[];
    /** Present only when recovery without the seed phrase is turned on. */
    pair?: PairEnvelope;
}
export declare const PHRASE_METHOD_ID = "phrase";
export declare const isHighEntropyRecoveryType: (type: RecoveryMethodType) => boolean;
/** The rule a secret must meet for its type, or '' when it does. A short code is allowed (the owner's choice) because the phrase is always required as well. */
export declare function recoverySecretProblem(method: RecoveryMethodInput): string;
/** A fresh random 256-bit secret as 64 hexadecimal characters, for the high-entropy types (a recovery file, a passkey secret, ...). */
export declare function createRecoveryKeyText(): string;
/** Structural check of a stored record (a restored backup is checked with this before anything is derived). Returns what is wrong, or '' when it is sound. */
export declare function recoveryRecordProblem(record: unknown): string;
/** Build a record for K: the phrase half and one envelope per extra method. At least one extra method is required. */
export declare function createRecoveryRecord(dataKey: Uint8Array, phrase: RecoveryMethodInput, second: RecoveryMethodInput[]): Promise<RecoveryRecordV3>;
/** Recover K from the phrase and ANY ONE extra method. Throws WrongPasswordError for a wrong secret. */
export declare function recoverKeyFromRecord(record: RecoveryRecordV3, phrase: RecoveryMethodInput, method: RecoveryMethodInput): Promise<Uint8Array>;
/** Add an extra method, or replace the one with the same id, knowing only K and the phrase. No other envelope changes. */
export declare function setSecondMethod(record: RecoveryRecordV3, dataKey: Uint8Array, phrase: RecoveryMethodInput, method: RecoveryMethodInput): Promise<RecoveryRecordV3>;
/** Remove an extra method. The last one cannot be removed: the wallet always keeps at least one. */
export declare function removeSecondMethod(record: RecoveryRecordV3, id: string): RecoveryRecordV3;
/** The two methods recovery without the seed phrase needs, or undefined when it is off. */
export declare const phraseFreePair: (record: RecoveryRecordV3) => Array<{
    id: string;
    type: RecoveryMethodType;
}> | undefined;
/** Turn on recovery without the seed phrase: S1 is also locked under the two methods together. The phrase and both methods' secrets are checked first (a wrong one throws WrongPasswordError). */
export declare function enablePhraseFree(record: RecoveryRecordV3, phrase: RecoveryMethodInput, first: RecoveryMethodInput, second: RecoveryMethodInput): Promise<RecoveryRecordV3>;
/** Turn recovery without the seed phrase off. */
export declare function disablePhraseFree(record: RecoveryRecordV3): RecoveryRecordV3;
/** Recover K from the TWO chosen methods, with no phrase. Throws WrongPasswordError for a wrong secret. */
export declare function recoverKeyWithoutPhrase(record: RecoveryRecordV3, first: RecoveryMethodInput, second: RecoveryMethodInput): Promise<Uint8Array>;
/** The ids and types a record holds (never the envelopes' contents). The phrase is listed first. */
export declare const recordMethods: (record: RecoveryRecordV3) => Array<{
    id: string;
    type: RecoveryMethodType;
}>;
