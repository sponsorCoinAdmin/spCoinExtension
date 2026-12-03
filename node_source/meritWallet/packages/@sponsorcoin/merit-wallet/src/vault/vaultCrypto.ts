// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/vault/vaultCrypto.ts
//
// Vault v2 uses envelope encryption: a random data key encrypts the complete vault;
// a password-derived key encrypts (wraps) that random key. The v1 direct-password
// format remains readable and is upgraded after a successful unlock.

export const VAULT_VERSION = 2;
export const VAULT_ALGORITHM = 'aes-256-gcm-envelope/pbkdf2-sha256';
export const LEGACY_VAULT_VERSION = 1;
export const LEGACY_VAULT_ALGORITHM = 'pbkdf2-sha256/aes-256-gcm';
/** MetaMask's current PBKDF2 iteration count for its vault. */
export const DEFAULT_PBKDF2_ITERATIONS = 600_000;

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
export interface RecoveryMethodInput { id: string; type: RecoveryMethodType; secret: string }
export interface RecoveryEnvelope {
  id: string;
  type: RecoveryMethodType;
  salt: string;
  iv: string;
  share: string;
}

export class WrongPasswordError extends Error {
  constructor() {
    super('Incorrect password.');
    this.name = 'WrongPasswordError';
  }
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function subtle(): SubtleCrypto {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (!c?.subtle) throw new Error('WebCrypto (crypto.subtle) is not available in this environment.');
  return c.subtle;
}

function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  (globalThis as { crypto: Crypto }).crypto.getRandomValues(out);
  return out;
}

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** A one-time, 256-bit recovery secret. Display it once and ask the owner to save it offline. */
export function createRecoveryCode(): string {
  const hex = Array.from(randomBytes(32), (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
  return hex.match(/.{1,8}/g)!.join('-');
}

/** 2026-12-03 (owner): the person may choose their own one-time recovery code. It is wrapped like the generated one (PBKDF2), so refuse a code that is short or made of a few repeated characters. 2026-12-03 (owner): 4 is the minimum, because the code is only one of the factors that recovery needs together (the phrase and others). Returns '' when acceptable, else the reason. */
export const MIN_CUSTOM_RECOVERY_CODE_LENGTH = 4;
export function recoveryCodeProblem(code: string): string {
  const text = code.replace(/[\s-]/g, '').toUpperCase();
  if (text.length < MIN_CUSTOM_RECOVERY_CODE_LENGTH) return `The recovery code must have at least ${MIN_CUSTOM_RECOVERY_CODE_LENGTH} letters or digits.`;
  if (new Set(text).size < 3) return 'The recovery code is too simple: use at least 3 different characters.';
  return '';
}

function recoverySecretText(method: RecoveryMethodInput): string {
  if (method.type === 'phrase') return method.secret.normalize('NFKD').trim().split(/\s+/).join(' ');
  return method.secret.replace(/[\s-]/g, '').toUpperCase();
}

async function deriveRecoveryWrappingKey(method: RecoveryMethodInput, salt: Uint8Array): Promise<CryptoKey> {
  const material = await subtle().importKey('raw', enc.encode(`merit-wallet-recovery-v1\0${method.type}\0${recoverySecretText(method)}`), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: DEFAULT_PBKDF2_ITERATIONS }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

function gfMultiply(a: number, b: number): number {
  let product = 0;
  for (let i = 0; i < 8; i++) {
    if (b & 1) product ^= a;
    const high = a & 0x80;
    a = (a << 1) & 0xff;
    if (high) a ^= 0x1b;
    b >>>= 1;
  }
  return product;
}

function gfPower(value: number, power: number): number {
  let out = 1;
  while (power > 0) {
    if (power & 1) out = gfMultiply(out, value);
    value = gfMultiply(value, value);
    power >>>= 1;
  }
  return out;
}

function splitSecret(secret: Uint8Array, count: number): Uint8Array[] {
  if (count < 2 || count > 255) throw new Error('Recovery requires at least two methods.');
  const coefficients = randomBytes(secret.length);
  return Array.from({ length: count }, (_, index) => {
    const x = index + 1;
    return secret.map((byte, offset) => byte ^ gfMultiply(coefficients[offset], x));
  });
}

function combineTwoShares(first: { x: number; value: Uint8Array }, second: { x: number; value: Uint8Array }): Uint8Array {
  if (first.x === second.x || first.value.length !== second.value.length) throw new Error('Choose two different recovery methods.');
  const denominator = first.x ^ second.x;
  const firstScale = gfMultiply(second.x, gfPower(denominator, 254));
  const secondScale = gfMultiply(first.x, gfPower(denominator, 254));
  return first.value.map((a, i) => gfMultiply(a, firstScale) ^ gfMultiply(second.value[i], secondScale));
}

/** Encrypt independent Shamir shares of the data key for the enrolled high-entropy methods. */
export async function wrapRecoveryShares(dataKey: Uint8Array, methods: RecoveryMethodInput[]): Promise<RecoveryEnvelope[]> {
  if (methods.length < 2) throw new Error('Enroll at least two recovery methods.');
  if (new Set(methods.map((method) => method.id)).size !== methods.length || methods.some((method) => !method.id || !recoverySecretText(method))) {
    throw new Error('Recovery methods must have unique IDs and non-empty secrets.');
  }
  // 2026-12-03 (owner): the one-time code may be one the person chose, so the old "exactly 64 hexadecimal characters" test is the shared recoveryCodeProblem rule (4 or more letters or digits, 3 different).
  for (const method of methods) {
    if (method.type !== 'recovery-code') continue;
    const problem = recoveryCodeProblem(method.secret);
    if (problem) throw new Error(problem);
  }
  const shares = splitSecret(dataKey, methods.length);
  return Promise.all(methods.map(async (method, index) => {
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const key = await deriveRecoveryWrappingKey(method, salt);
    const share = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, shares[index] as BufferSource));
    return { id: method.id, type: method.type, salt: toBase64(salt), iv: toBase64(iv), share: toBase64(share) };
  }));
}

/** Recover the data key from any two distinct enrolled recovery methods. */
export async function unwrapRecoveryKey(vault: EncryptedVault, methods: RecoveryMethodInput[]): Promise<Uint8Array> {
  const envelopes = vault.recovery;
  if (methods.length !== 2 || new Set(methods.map((method) => method.id)).size !== 2 || !envelopes) {
    throw new Error('Enter two different recovery methods enrolled for this wallet.');
  }
  const shares = await Promise.all(methods.map(async (method, index) => {
    const envelope = envelopes.find((item) => item.id === method.id && item.type === method.type);
    if (!envelope) throw new Error('That recovery method is not enrolled for this wallet.');
    try {
      const key = await deriveRecoveryWrappingKey(method, fromBase64(envelope.salt));
      const value = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: fromBase64(envelope.iv) as BufferSource }, key, fromBase64(envelope.share) as BufferSource));
      if (value.length !== 32) throw new Error('Invalid recovery share.');
      return { x: envelopes.indexOf(envelope) + 1, value };
    } catch {
      throw new WrongPasswordError();
    }
  }));
  return combineTwoShares(shares[0], shares[1]);
}

/** Stretch the password into the vault's AES-256-GCM key (non-extractable). */
export async function deriveVaultKey(
  password: string,
  salt: Uint8Array,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS,
  extractable = false,
): Promise<CryptoKey> {
  const base = await subtle().importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    extractable,
    ['encrypt', 'decrypt'],
  );
}

/** Encrypt `data` (any JSON value) with an already derived key. */
export async function encryptWithKey(data: unknown, key: CryptoKey, salt: Uint8Array, iterations: number, version = VAULT_VERSION): Promise<EncryptedVault> {
  const iv = randomBytes(12);
  const cipher = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, enc.encode(JSON.stringify(data))));
  return {
    version,
    algorithm: version === LEGACY_VAULT_VERSION ? LEGACY_VAULT_ALGORITHM : VAULT_ALGORITHM,
    iterations, salt: toBase64(salt), iv: toBase64(iv), data: toBase64(cipher),
  };
}

/** Decrypt a vault with an already derived key. Throws WrongPasswordError when authentication fails. */
export async function decryptWithKey<T = unknown>(vault: EncryptedVault, key: CryptoKey): Promise<T> {
  assertSupported(vault);
  try {
    const plain = await subtle().decrypt({ name: 'AES-GCM', iv: fromBase64(vault.iv) as BufferSource }, key, fromBase64(vault.data) as BufferSource);
    return JSON.parse(dec.decode(plain)) as T;
  } catch {
    throw new WrongPasswordError();
  }
}

function assertSupported(vault: EncryptedVault): void {
  if (!vault || typeof vault !== 'object') throw new Error('Vault is missing or malformed.');
  if (vault.version === LEGACY_VAULT_VERSION && vault.algorithm === LEGACY_VAULT_ALGORITHM) return;
  if (vault.version === VAULT_VERSION && vault.algorithm === VAULT_ALGORITHM && vault.wrappedKey && vault.keyIv) return;
  throw new Error(`Unsupported or malformed vault version ${String(vault.version)}.`);
}

/** Create a new encrypted vault: fresh salt and iv, key derived from the password. Returns the vault and the key (to keep for the session). */
export async function createEncryptedVault(
  data: unknown,
  password: string,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS,
  extractableKey = false,
  recoveryMethods?: RecoveryMethodInput[],
): Promise<{ vault: EncryptedVault; key: CryptoKey; salt: Uint8Array }> {
  if (!password) throw new Error('A non-empty password is required.');
  const salt = randomBytes(16);
  const passwordKey = await deriveVaultKey(password, salt, iterations);
  const rawDataKey = randomBytes(32);
  const wrappingIv = randomBytes(12);
  const wrappedKey = new Uint8Array(await subtle().encrypt(
    { name: 'AES-GCM', iv: wrappingIv as BufferSource }, passwordKey, rawDataKey as BufferSource,
  ));
  const workingKey = await subtle().importKey('raw', rawDataKey as BufferSource, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
  const vault = await encryptWithKey(data, workingKey, salt, iterations);
  const recovery = recoveryMethods ? await wrapRecoveryShares(rawDataKey, recoveryMethods) : undefined;
  const key = extractableKey
    ? workingKey
    : await subtle().importKey('raw', rawDataKey as BufferSource, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  rawDataKey.fill(0);
  return { vault: { ...vault, wrappedKey: toBase64(wrappedKey), keyIv: toBase64(wrappingIv), ...(recovery ? { recovery } : {}) }, key, salt };
}

/** Unlock: derive the key from the password and the vault's own salt, decrypt. Returns the data and the key. */
export async function unlockEncryptedVault<T = unknown>(
  vault: EncryptedVault,
  password: string,
  extractableKey = false,
): Promise<{ data: T; key: CryptoKey; salt: Uint8Array }> {
  assertSupported(vault);
  const salt = fromBase64(vault.salt);
  if (vault.version === LEGACY_VAULT_VERSION) {
    const key = await deriveVaultKey(password, salt, vault.iterations, extractableKey);
    return { data: await decryptWithKey<T>(vault, key), key, salt };
  }
  try {
    const passwordKey = await deriveVaultKey(password, salt, vault.iterations);
    const rawDataKey = new Uint8Array(await subtle().decrypt(
      { name: 'AES-GCM', iv: fromBase64(vault.keyIv!) as BufferSource }, passwordKey, fromBase64(vault.wrappedKey!) as BufferSource,
    ));
    if (rawDataKey.length !== 32) throw new Error('Invalid vault key length.');
    const key = await subtle().importKey('raw', rawDataKey as BufferSource, { name: 'AES-GCM' }, extractableKey, ['encrypt', 'decrypt']);
    rawDataKey.fill(0);
    return { data: await decryptWithKey<T>(vault, key), key, salt };
  } catch {
    throw new WrongPasswordError();
  }
}

/** Replace only the password wrapper; the encrypted wallet payload and its data key stay unchanged. */
export async function rewrapVaultKey(vault: EncryptedVault, key: CryptoKey, newPassword: string): Promise<{ vault: EncryptedVault; salt: Uint8Array }> {
  assertSupported(vault);
  if (vault.version !== VAULT_VERSION) throw new Error('Legacy vaults must be migrated before re-wrapping the key.');
  if (!newPassword) throw new Error('A non-empty password is required.');
  const rawDataKey = new Uint8Array(await subtle().exportKey('raw', key));
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const wrappingKey = await deriveVaultKey(newPassword, salt, DEFAULT_PBKDF2_ITERATIONS);
  const wrappedKey = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, wrappingKey, rawDataKey as BufferSource));
  rawDataKey.fill(0);
  return {
    vault: { ...vault, iterations: DEFAULT_PBKDF2_ITERATIONS, salt: toBase64(salt), wrappedKey: toBase64(wrappedKey), keyIv: toBase64(iv) },
    salt,
  };
}
