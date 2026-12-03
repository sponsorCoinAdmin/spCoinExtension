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
export const DEFAULT_PBKDF2_ITERATIONS = 600000;
export class WrongPasswordError extends Error {
    constructor() {
        super('Incorrect password.');
        this.name = 'WrongPasswordError';
    }
}
const enc = new TextEncoder();
const dec = new TextDecoder();
function subtle() {
    const c = globalThis.crypto;
    if (!c?.subtle)
        throw new Error('WebCrypto (crypto.subtle) is not available in this environment.');
    return c.subtle;
}
function randomBytes(n) {
    const out = new Uint8Array(n);
    globalThis.crypto.getRandomValues(out);
    return out;
}
export function toBase64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
        s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
}
export function fromBase64(b64) {
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++)
        out[i] = s.charCodeAt(i);
    return out;
}
/** A one-time, 256-bit recovery secret. Display it once and ask the owner to save it offline. */
export function createRecoveryCode() {
    const hex = Array.from(randomBytes(32), (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
    return hex.match(/.{1,8}/g).join('-');
}
/** 2026-12-03 (owner): the person may choose their own one-time recovery code. It is wrapped like the generated one (PBKDF2), so refuse a code that is short or made of a few repeated characters. 2026-12-03 (owner): 4 is the minimum, because the code is only one of the factors that recovery needs together (the phrase and others). Returns '' when acceptable, else the reason. */
export const MIN_CUSTOM_RECOVERY_CODE_LENGTH = 4;
export function recoveryCodeProblem(code) {
    const text = code.replace(/[\s-]/g, '').toUpperCase();
    if (text.length < MIN_CUSTOM_RECOVERY_CODE_LENGTH)
        return `The recovery code must have at least ${MIN_CUSTOM_RECOVERY_CODE_LENGTH} letters or digits.`;
    if (new Set(text).size < 3)
        return 'The recovery code is too simple: use at least 3 different characters.';
    return '';
}
function recoverySecretText(method) {
    if (method.type === 'phrase')
        return method.secret.normalize('NFKD').trim().split(/\s+/).join(' ');
    return method.secret.replace(/[\s-]/g, '').toUpperCase();
}
async function deriveRecoveryWrappingKey(method, salt) {
    const material = await subtle().importKey('raw', enc.encode(`merit-wallet-recovery-v1\0${method.type}\0${recoverySecretText(method)}`), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: DEFAULT_PBKDF2_ITERATIONS }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
function gfMultiply(a, b) {
    let product = 0;
    for (let i = 0; i < 8; i++) {
        if (b & 1)
            product ^= a;
        const high = a & 0x80;
        a = (a << 1) & 0xff;
        if (high)
            a ^= 0x1b;
        b >>>= 1;
    }
    return product;
}
function gfPower(value, power) {
    let out = 1;
    while (power > 0) {
        if (power & 1)
            out = gfMultiply(out, value);
        value = gfMultiply(value, value);
        power >>>= 1;
    }
    return out;
}
function splitSecret(secret, count) {
    if (count < 2 || count > 255)
        throw new Error('Recovery requires at least two methods.');
    const coefficients = randomBytes(secret.length);
    return Array.from({ length: count }, (_, index) => {
        const x = index + 1;
        return secret.map((byte, offset) => byte ^ gfMultiply(coefficients[offset], x));
    });
}
function combineTwoShares(first, second) {
    if (first.x === second.x || first.value.length !== second.value.length)
        throw new Error('Choose two different recovery methods.');
    const denominator = first.x ^ second.x;
    const firstScale = gfMultiply(second.x, gfPower(denominator, 254));
    const secondScale = gfMultiply(first.x, gfPower(denominator, 254));
    return first.value.map((a, i) => gfMultiply(a, firstScale) ^ gfMultiply(second.value[i], secondScale));
}
/** Encrypt independent Shamir shares of the data key for the enrolled high-entropy methods. */
export async function wrapRecoveryShares(dataKey, methods) {
    if (methods.length < 2)
        throw new Error('Enroll at least two recovery methods.');
    if (new Set(methods.map((method) => method.id)).size !== methods.length || methods.some((method) => !method.id || !recoverySecretText(method))) {
        throw new Error('Recovery methods must have unique IDs and non-empty secrets.');
    }
    // 2026-12-03 (owner): the one-time code may be one the person chose, so the old "exactly 64 hexadecimal characters" test is the shared recoveryCodeProblem rule (4 or more letters or digits, 3 different).
    for (const method of methods) {
        if (method.type !== 'recovery-code')
            continue;
        const problem = recoveryCodeProblem(method.secret);
        if (problem)
            throw new Error(problem);
    }
    const shares = splitSecret(dataKey, methods.length);
    return Promise.all(methods.map(async (method, index) => {
        const salt = randomBytes(16);
        const iv = randomBytes(12);
        const key = await deriveRecoveryWrappingKey(method, salt);
        const share = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv }, key, shares[index]));
        return { id: method.id, type: method.type, salt: toBase64(salt), iv: toBase64(iv), share: toBase64(share) };
    }));
}
/** Recover the data key from any two distinct enrolled recovery methods. */
export async function unwrapRecoveryKey(vault, methods) {
    const envelopes = vault.recovery;
    if (methods.length !== 2 || new Set(methods.map((method) => method.id)).size !== 2 || !envelopes) {
        throw new Error('Enter two different recovery methods enrolled for this wallet.');
    }
    const shares = await Promise.all(methods.map(async (method, index) => {
        const envelope = envelopes.find((item) => item.id === method.id && item.type === method.type);
        if (!envelope)
            throw new Error('That recovery method is not enrolled for this wallet.');
        try {
            const key = await deriveRecoveryWrappingKey(method, fromBase64(envelope.salt));
            const value = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: fromBase64(envelope.iv) }, key, fromBase64(envelope.share)));
            if (value.length !== 32)
                throw new Error('Invalid recovery share.');
            return { x: envelopes.indexOf(envelope) + 1, value };
        }
        catch {
            throw new WrongPasswordError();
        }
    }));
    return combineTwoShares(shares[0], shares[1]);
}
/** Stretch the password into the vault's AES-256-GCM key (non-extractable). */
export async function deriveVaultKey(password, salt, iterations = DEFAULT_PBKDF2_ITERATIONS, extractable = false) {
    const base = await subtle().importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations }, base, { name: 'AES-GCM', length: 256 }, extractable, ['encrypt', 'decrypt']);
}
/** Encrypt `data` (any JSON value) with an already derived key. */
export async function encryptWithKey(data, key, salt, iterations, version = VAULT_VERSION) {
    const iv = randomBytes(12);
    const cipher = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(JSON.stringify(data))));
    return {
        version,
        algorithm: version === LEGACY_VAULT_VERSION ? LEGACY_VAULT_ALGORITHM : VAULT_ALGORITHM,
        iterations, salt: toBase64(salt), iv: toBase64(iv), data: toBase64(cipher),
    };
}
/** Decrypt a vault with an already derived key. Throws WrongPasswordError when authentication fails. */
export async function decryptWithKey(vault, key) {
    assertSupported(vault);
    try {
        const plain = await subtle().decrypt({ name: 'AES-GCM', iv: fromBase64(vault.iv) }, key, fromBase64(vault.data));
        return JSON.parse(dec.decode(plain));
    }
    catch {
        throw new WrongPasswordError();
    }
}
function assertSupported(vault) {
    if (!vault || typeof vault !== 'object')
        throw new Error('Vault is missing or malformed.');
    if (vault.version === LEGACY_VAULT_VERSION && vault.algorithm === LEGACY_VAULT_ALGORITHM)
        return;
    if (vault.version === VAULT_VERSION && vault.algorithm === VAULT_ALGORITHM && vault.wrappedKey && vault.keyIv)
        return;
    throw new Error(`Unsupported or malformed vault version ${String(vault.version)}.`);
}
/** Create a new encrypted vault: fresh salt and iv, key derived from the password. Returns the vault and the key (to keep for the session). */
export async function createEncryptedVault(data, password, iterations = DEFAULT_PBKDF2_ITERATIONS, extractableKey = false, recoveryMethods) {
    if (!password)
        throw new Error('A non-empty password is required.');
    const salt = randomBytes(16);
    const passwordKey = await deriveVaultKey(password, salt, iterations);
    const rawDataKey = randomBytes(32);
    const wrappingIv = randomBytes(12);
    const wrappedKey = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: wrappingIv }, passwordKey, rawDataKey));
    const workingKey = await subtle().importKey('raw', rawDataKey, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
    const vault = await encryptWithKey(data, workingKey, salt, iterations);
    const recovery = recoveryMethods ? await wrapRecoveryShares(rawDataKey, recoveryMethods) : undefined;
    const key = extractableKey
        ? workingKey
        : await subtle().importKey('raw', rawDataKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    rawDataKey.fill(0);
    return { vault: { ...vault, wrappedKey: toBase64(wrappedKey), keyIv: toBase64(wrappingIv), ...(recovery ? { recovery } : {}) }, key, salt };
}
/** Unlock: derive the key from the password and the vault's own salt, decrypt. Returns the data and the key. */
export async function unlockEncryptedVault(vault, password, extractableKey = false) {
    assertSupported(vault);
    const salt = fromBase64(vault.salt);
    if (vault.version === LEGACY_VAULT_VERSION) {
        const key = await deriveVaultKey(password, salt, vault.iterations, extractableKey);
        return { data: await decryptWithKey(vault, key), key, salt };
    }
    try {
        const passwordKey = await deriveVaultKey(password, salt, vault.iterations);
        const rawDataKey = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: fromBase64(vault.keyIv) }, passwordKey, fromBase64(vault.wrappedKey)));
        if (rawDataKey.length !== 32)
            throw new Error('Invalid vault key length.');
        const key = await subtle().importKey('raw', rawDataKey, { name: 'AES-GCM' }, extractableKey, ['encrypt', 'decrypt']);
        rawDataKey.fill(0);
        return { data: await decryptWithKey(vault, key), key, salt };
    }
    catch {
        throw new WrongPasswordError();
    }
}
/** Replace only the password wrapper; the encrypted wallet payload and its data key stay unchanged. */
export async function rewrapVaultKey(vault, key, newPassword) {
    assertSupported(vault);
    if (vault.version !== VAULT_VERSION)
        throw new Error('Legacy vaults must be migrated before re-wrapping the key.');
    if (!newPassword)
        throw new Error('A non-empty password is required.');
    const rawDataKey = new Uint8Array(await subtle().exportKey('raw', key));
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const wrappingKey = await deriveVaultKey(newPassword, salt, DEFAULT_PBKDF2_ITERATIONS);
    const wrappedKey = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv }, wrappingKey, rawDataKey));
    rawDataKey.fill(0);
    return {
        vault: { ...vault, iterations: DEFAULT_PBKDF2_ITERATIONS, salt: toBase64(salt), wrappedKey: toBase64(wrappedKey), keyIv: toBase64(iv) },
        salt,
    };
}
