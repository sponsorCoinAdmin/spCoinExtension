// File: src/registry.ts
//
// 2026-11-29 (docs/design/embeddedWalletSecurity.txt section 9.1): the CLIENT RECORD: what we know about one client that the client cannot change. Its id, the origins that may open and message its wallet, the chains and features it may use, its limits, and a revoked flag.
// The record is a small JSON file served from the client's own wallet origin (one file per client, no server code) and SIGNED by us: the wallet carries our public key and verifies the signature before it trusts anything in the file, so a client cannot change its own origins, chains or limits.
// Signature: ECDSA P-256 with SHA-256 over the file's exact text (WebCrypto's raw r||s form), sent as base64. The signing side is a build step on our side; only verification lives here.
import { normalizeOrigin } from './origin.js';
const CLIENT_ID = /^[a-z0-9][a-z0-9-]{2,62}$/;
const FEATURE = /^[a-z0-9][a-z0-9-]{0,40}$/;
function isInt(value, min, max) {
    return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}
/** Turn parsed JSON into a client record, or say what is wrong with it. Every origin must be a plain, valid origin; nothing is guessed or defaulted. */
export function parseClientRecord(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        return { error: 'the client record must be an object' };
    const r = raw;
    if (typeof r.clientId !== 'string' || !CLIENT_ID.test(r.clientId))
        return { error: 'clientId must be lower case letters, digits and dashes (3 to 63 characters)' };
    if (!Array.isArray(r.origins) || r.origins.length === 0 || r.origins.length > 20)
        return { error: 'origins must be a list of 1 to 20 origins' };
    const origins = [];
    for (const entry of r.origins) {
        const normalized = normalizeOrigin(entry);
        if (!normalized || normalized !== entry)
            return { error: `not a plain origin: ${String(entry).slice(0, 80)}` };
        origins.push(normalized);
    }
    if (!Array.isArray(r.chains) || r.chains.length === 0 || r.chains.length > 50 || !r.chains.every((c) => isInt(c, 1, 2147483647)))
        return { error: 'chains must be a list of 1 to 50 chain ids' };
    const record = { clientId: r.clientId, origins, chains: r.chains };
    if (r.features !== undefined) {
        if (!Array.isArray(r.features) || r.features.length > 20 || !r.features.every((f) => typeof f === 'string' && FEATURE.test(f)))
            return { error: 'features must be a list of short names' };
        record.features = r.features;
    }
    if (r.maxSessionMinutes !== undefined) {
        if (!isInt(r.maxSessionMinutes, 1, 1440))
            return { error: 'maxSessionMinutes must be a whole number from 1 to 1440' };
        record.maxSessionMinutes = r.maxSessionMinutes;
    }
    if (r.revoked !== undefined) {
        if (typeof r.revoked !== 'boolean')
            return { error: 'revoked must be true or false' };
        record.revoked = r.revoked;
    }
    for (const key of ['notBefore', 'expiresAt']) {
        if (r[key] === undefined)
            continue;
        if (!isInt(r[key], 0, Number.MAX_SAFE_INTEGER))
            return { error: `${key} must be epoch milliseconds` };
        record[key] = r[key];
    }
    return { record };
}
/** Is this record usable right now? A revoked, not-yet-valid or expired record is refused. */
export function checkRecordUsable(record, now = Date.now()) {
    if (record.revoked)
        return { ok: false, reason: 'this client has been revoked' };
    if (record.notBefore !== undefined && now < record.notBefore)
        return { ok: false, reason: 'this client record is not valid yet' };
    if (record.expiresAt !== undefined && now > record.expiresAt)
        return { ok: false, reason: 'this client record has expired' };
    return { ok: true };
}
function base64ToBytes(text) {
    try {
        const binary = atob(text);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1)
            bytes[i] = binary.charCodeAt(i);
        return bytes;
    }
    catch {
        return undefined;
    }
}
/**
 * Verify the signature of a client record file and parse it. `text` is the file exactly as served; `signature` is the base64 signature; `publicKey` is our public key as a JSON Web Key (ECDSA P-256).
 * Returns the record only when the signature is valid AND the record parses AND it is usable now.
 */
export async function verifyClientRecord(text, signature, publicKey, now = Date.now()) {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle)
        return { error: 'this browser cannot verify signatures (WebCrypto is missing)' };
    const sig = base64ToBytes(signature.trim());
    if (!sig)
        return { error: 'the signature is not valid base64' };
    let valid = false;
    try {
        const key = await subtle.importKey('jwk', publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
        valid = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, new TextEncoder().encode(text));
    }
    catch {
        return { error: 'the signature could not be checked' };
    }
    if (!valid)
        return { error: 'the signature does not match the client record' };
    let parsed;
    try {
        parsed = JSON.parse(text);
    }
    catch {
        return { error: 'the client record is not valid JSON' };
    }
    const result = parseClientRecord(parsed);
    if (!result.record)
        return { error: result.error };
    const usable = checkRecordUsable(result.record, now);
    if (!usable.ok)
        return { error: usable.reason };
    return { record: result.record };
}
/** Fetch the record and its signature (never from the browser's cache) and verify them. */
export async function loadClientRecord({ recordUrl, signatureUrl, publicKey, fetchFn }) {
    const get = fetchFn ?? ((url, init) => fetch(url, init));
    try {
        const [recordResponse, signatureResponse] = await Promise.all([get(recordUrl, { cache: 'no-store' }), get(signatureUrl, { cache: 'no-store' })]);
        if (!recordResponse.ok || !signatureResponse.ok)
            return { error: 'the client record could not be loaded' };
        return await verifyClientRecord(await recordResponse.text(), await signatureResponse.text(), publicKey);
    }
    catch {
        return { error: 'the client record could not be loaded' };
    }
}
