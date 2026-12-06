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
    const shares = await Promise.all(methods.map(async (method) => {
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
    // 2026-12-04: new vaults get the version 3 record (the phrase plus the other methods); `recovery` is only written by older builds
    const recoveryPhrase = recoveryMethods?.find((m) => m.type === 'phrase');
    const recoveryV3 = recoveryMethods && recoveryPhrase ? await createRecoveryRecord(rawDataKey, recoveryPhrase, recoveryMethods.filter((m) => m !== recoveryPhrase)) : undefined;
    if (recoveryMethods && !recoveryPhrase)
        throw new Error('The Secret Recovery Phrase must be one of the recovery methods.');
    const key = extractableKey
        ? workingKey
        : await subtle().importKey('raw', rawDataKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    rawDataKey.fill(0);
    return { vault: { ...vault, wrappedKey: toBase64(wrappedKey), keyIv: toBase64(wrappingIv), ...(recoveryV3 ? { recoveryV3 } : {}) }, key, salt };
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
export const PHRASE_METHOD_ID = 'phrase';
// 2026-12-05: 'personal-questions' hands the vault a random 256-bit key too (the answers only unlock that key, see security/personalQuestions.ts), so it is a high-entropy type
const HIGH_ENTROPY_TYPES = new Set(['recovery-file', 'passkey-prf', 'personal-questions']);
const SECOND_TYPES = new Set(['recovery-code', ...HIGH_ENTROPY_TYPES]);
export const isHighEntropyRecoveryType = (type) => HIGH_ENTROPY_TYPES.has(type);
/** The rule a secret must meet for its type, or '' when it does. A short code is allowed (the owner's choice) because the phrase is always required as well. */
export function recoverySecretProblem(method) {
    const text = recoverySecretText(method);
    if (method.type === 'phrase')
        return text ? '' : 'The recovery phrase is empty.';
    if (method.type === 'recovery-code')
        return recoveryCodeProblem(method.secret);
    return text.length >= 32 ? '' : 'A recovery key must be at least 128 bits (32 hexadecimal characters).';
}
/** A fresh random 256-bit secret as 64 hexadecimal characters, for the high-entropy types (a recovery file, a passkey secret, ...). */
export function createRecoveryKeyText() {
    return Array.from(randomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
}
async function deriveHalfKey(method, salt) {
    if (!HIGH_ENTROPY_TYPES.has(method.type))
        return deriveRecoveryWrappingKey(method, salt);
    const material = await subtle().importKey('raw', enc.encode(recoverySecretText(method)), 'HKDF', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: salt, info: enc.encode(`merit-wallet-recovery-v3\0${method.type}`) }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function wrapHalf(method, half) {
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const key = await deriveHalfKey(method, salt);
    const wrapped = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv }, key, half));
    return { id: method.id, type: method.type, salt: toBase64(salt), iv: toBase64(iv), wrapped: toBase64(wrapped) };
}
async function unwrapHalf(envelope, method) {
    if (envelope.id !== method.id || envelope.type !== method.type)
        throw new Error('That recovery method is not enrolled for this wallet.');
    try {
        const key = await deriveHalfKey(method, fromBase64(envelope.salt));
        const value = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: fromBase64(envelope.iv) }, key, fromBase64(envelope.wrapped)));
        if (value.length !== 32)
            throw new Error('Invalid recovery half.');
        return value;
    }
    catch {
        throw new WrongPasswordError();
    }
}
const xor32 = (a, b) => a.map((byte, i) => byte ^ b[i]);
function assertSecondMethod(method) {
    if (!method.id || method.id === PHRASE_METHOD_ID)
        throw new Error('A recovery method needs its own id.');
    if (!SECOND_TYPES.has(method.type))
        throw new Error('That recovery method type cannot be the second part of recovery.');
    const problem = recoverySecretProblem(method);
    if (problem)
        throw new Error(problem);
}
/** Structural check of a stored record (a restored backup is checked with this before anything is derived). Returns what is wrong, or '' when it is sound. */
export function recoveryRecordProblem(record) {
    const r = record;
    if (!r || typeof r !== 'object' || r.version !== 3)
        return 'The recovery record is not version 3.';
    const text = (x) => typeof x === 'string' && x.length > 0;
    const sound = (e) => !!e && typeof e === 'object' && text(e.id) && text(e.type) && text(e.salt) && text(e.iv) && text(e.wrapped);
    if (!sound(r.phrase) || r.phrase.id !== PHRASE_METHOD_ID || r.phrase.type !== 'phrase')
        return 'The recovery record has no seed phrase envelope.';
    if (!Array.isArray(r.second) || r.second.length < 1 || !r.second.every(sound))
        return 'The recovery record needs at least one extra method.';
    if (r.second.some((e) => !SECOND_TYPES.has(e.type) || e.id === PHRASE_METHOD_ID))
        return 'The recovery record has an extra method of an unknown type.';
    if (new Set(r.second.map((e) => e.id)).size !== r.second.length)
        return 'The recovery record has two methods with the same id.';
    if (r.pair !== undefined) {
        const p = r.pair;
        const ids = Array.isArray(p.ids) ? p.ids : [];
        if (ids.length !== 2 || ids[0] === ids[1] || !ids.every((id) => typeof id === 'string' && r.second.some((e) => e.id === id)) || !text(p.salt) || !text(p.iv) || !text(p.wrapped) || !Array.isArray(p.types) || p.types.length !== 2)
            return 'The recovery without the seed phrase record is damaged.';
    }
    return '';
}
/** Build a record for K: the phrase half and one envelope per extra method. At least one extra method is required. */
export async function createRecoveryRecord(dataKey, phrase, second) {
    if (phrase.type !== 'phrase' || phrase.id !== PHRASE_METHOD_ID)
        throw new Error('The first recovery method must be the Secret Recovery Phrase.');
    if (recoverySecretProblem(phrase))
        throw new Error(recoverySecretProblem(phrase));
    if (second.length < 1)
        throw new Error('Enroll at least one extra recovery method besides the Secret Recovery Phrase.');
    if (new Set(second.map((m) => m.id)).size !== second.length)
        throw new Error('Recovery methods must have unique ids.');
    second.forEach(assertSecondMethod);
    const s1 = randomBytes(32);
    const s2 = xor32(dataKey, s1);
    try {
        return { version: 3, phrase: await wrapHalf(phrase, s1), second: await Promise.all(second.map((m) => wrapHalf(m, s2))) };
    }
    finally {
        s1.fill(0);
        s2.fill(0);
    }
}
/** Recover K from the phrase and ANY ONE extra method. Throws WrongPasswordError for a wrong secret. */
export async function recoverKeyFromRecord(record, phrase, method) {
    const bad = recoveryRecordProblem(record);
    if (bad)
        throw new Error(bad);
    const envelope = record.second.find((e) => e.id === method.id);
    if (!envelope)
        throw new Error('That recovery method is not enrolled for this wallet.');
    const s1 = await unwrapHalf(record.phrase, phrase);
    const s2 = await unwrapHalf(envelope, method);
    const key = xor32(s1, s2);
    s1.fill(0);
    s2.fill(0);
    return key;
}
/** Add an extra method, or replace the one with the same id, knowing only K and the phrase. No other envelope changes. */
export async function setSecondMethod(record, dataKey, phrase, method) {
    assertSecondMethod(method);
    const s1 = await unwrapHalf(record.phrase, phrase);
    const s2 = xor32(dataKey, s1);
    s1.fill(0);
    try {
        const envelope = await wrapHalf(method, s2);
        const exists = record.second.some((e) => e.id === method.id);
        const next = { ...record, second: exists ? record.second.map((e) => (e.id === method.id ? envelope : e)) : [...record.second, envelope] };
        // a replaced method has a new secret: recovery without the phrase that used it is no longer valid
        return exists && record.pair?.ids.includes(method.id) ? disablePhraseFree(next) : next;
    }
    finally {
        s2.fill(0);
    }
}
/** Remove an extra method. The last one cannot be removed: the wallet always keeps at least one. */
export function removeSecondMethod(record, id) {
    if (!record.second.some((e) => e.id === id))
        throw new Error('That recovery method is not enrolled for this wallet.');
    if (record.second.length < 2)
        throw new Error('A wallet needs at least one extra recovery method besides the Secret Recovery Phrase. Add another first.');
    const next = { ...record, second: record.second.filter((e) => e.id !== id) };
    return record.pair?.ids.includes(id) ? disablePhraseFree(next) : next;
}
async function derivePairKey(a, b, salt) {
    const [x, y] = [a, b].sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
    const material = await subtle().importKey('raw', enc.encode(`merit-wallet-recovery-pair-v1\0${x.type}\0${recoverySecretText(x)}\0${y.type}\0${recoverySecretText(y)}`), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: DEFAULT_PBKDF2_ITERATIONS }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** The two methods recovery without the seed phrase needs, or undefined when it is off. */
export const phraseFreePair = (record) => (record.pair ? [0, 1].map((i) => ({ id: record.pair.ids[i], type: record.pair.types[i] })) : undefined);
/** Turn on recovery without the seed phrase: S1 is also locked under the two methods together. The phrase and both methods' secrets are checked first (a wrong one throws WrongPasswordError). */
export async function enablePhraseFree(record, phrase, first, second) {
    if (first.id === second.id)
        throw new Error('Choose two different recovery methods.');
    assertSecondMethod(first);
    assertSecondMethod(second);
    const envelopeA = record.second.find((e) => e.id === first.id);
    const envelopeB = record.second.find((e) => e.id === second.id);
    if (!envelopeA || !envelopeB)
        throw new Error('Both methods must already be set up for this wallet.');
    const s1 = await unwrapHalf(record.phrase, phrase);
    const checkA = await unwrapHalf(envelopeA, first);
    const checkB = await unwrapHalf(envelopeB, second);
    checkA.fill(0);
    checkB.fill(0);
    try {
        const [x, y] = [first, second].sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
        const salt = randomBytes(16);
        const iv = randomBytes(12);
        const key = await derivePairKey(first, second, salt);
        const wrapped = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv }, key, s1));
        return { ...record, pair: { ids: [x.id, y.id], types: [x.type, y.type], salt: toBase64(salt), iv: toBase64(iv), wrapped: toBase64(wrapped) } };
    }
    finally {
        s1.fill(0);
    }
}
/** Turn recovery without the seed phrase off. */
export function disablePhraseFree(record) {
    const { pair: _pair, ...rest } = record;
    return rest;
}
/** Recover K from the TWO chosen methods, with no phrase. Throws WrongPasswordError for a wrong secret. */
export async function recoverKeyWithoutPhrase(record, first, second) {
    const bad = recoveryRecordProblem(record);
    if (bad)
        throw new Error(bad);
    const pair = record.pair;
    if (!pair)
        throw new Error('Recovery without the seed phrase is not turned on for this wallet.');
    if (first.id === second.id || ![first.id, second.id].every((id) => pair.ids.includes(id)))
        throw new Error('Enter the two recovery methods you chose for recovery without the seed phrase.');
    let s1;
    try {
        const key = await derivePairKey(first, second, fromBase64(pair.salt));
        s1 = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: fromBase64(pair.iv) }, key, fromBase64(pair.wrapped)));
        if (s1.length !== 32)
            throw new Error('Invalid recovery half.');
    }
    catch {
        throw new WrongPasswordError();
    }
    const envelope = record.second.find((e) => e.id === first.id);
    if (!envelope)
        throw new Error('That recovery method is not enrolled for this wallet.');
    const s2 = await unwrapHalf(envelope, first);
    const key = xor32(s1, s2);
    s1.fill(0);
    s2.fill(0);
    return key;
}
/** The ids and types a record holds (never the envelopes' contents). The phrase is listed first. */
export const recordMethods = (record) => [{ id: record.phrase.id, type: record.phrase.type }, ...record.second.map(({ id, type }) => ({ id, type }))];
