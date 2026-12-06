// File: src/security/passkey.ts
//
// 2026-11-13 (owner request: optional MFA after the recovery phrase): registering a passkey (WebAuthn) as a second factor. Returns the credential id and public key for the host to keep and check later; nothing
// secret leaves the authenticator. `credentials` is injectable so the flow is testable without a browser.
export function passkeysSupported(credentials) {
    return !!credentials && typeof credentials.create === 'function' && typeof PublicKeyCredential !== 'undefined';
}
export function toBase64Url(bytes) {
    const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let text = '';
    for (const byte of view)
        text += String.fromCharCode(byte);
    return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/**
 * 2026-12-04 (owner: "I do not have a security key, and my iPhone has no passkey for this"): ask the browser for the passkey on THIS device (Windows Hello, the browser's own password manager, a fingerprint or face unlock) and leave the phone QR code and the security key out of its dialog.
 * `hints` is a newer WebAuthn option (Chrome 128 and later; others ignore it), so it is added outside the typed options.
 */
const THIS_DEVICE_ONLY = { hints: ['client-device'] };
const SECURITY_KEY_ONLY = { hints: ['security-key'] };
export async function registerPasskey(user, credentials, // injected by the host (the device is only touched in the host adapter)
random = (length) => crypto.getRandomValues(new Uint8Array(length)), kind = 'device') {
    // 2026-12-05 (owner): a security key is a roaming authenticator (USB / NFC), so it asks for "cross-platform" and a hint for security keys; the PIN is not required, because many keys have none (touching the key proves it is there)
    const securityKey = kind === 'security-key';
    const created = (await credentials.create({
        publicKey: {
            challenge: random(32),
            rp: { name: 'Merit Wallet' },
            user: { id: new TextEncoder().encode(user.id), name: user.name, displayName: user.name },
            pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
            authenticatorSelection: securityKey
                ? { authenticatorAttachment: 'cross-platform', residentKey: 'discouraged', userVerification: 'discouraged' }
                : { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'preferred' },
            timeout: 60000,
            ...(securityKey ? SECURITY_KEY_ONLY : THIS_DEVICE_ONLY),
        },
    }));
    if (!created)
        throw new Error('The passkey was not created.');
    const response = created.response;
    const key = typeof response.getPublicKey === 'function' ? response.getPublicKey() : null;
    return { credentialId: toBase64Url(created.rawId), publicKey: key ? toBase64Url(key) : undefined, ...(securityKey ? { kind: 'security-key' } : {}) };
}
export function fromBase64Url(text) {
    const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
    const raw = atob(padded);
    return Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
}
/**
 * 2026-11-13 (owner: the passkey must be used at sign-in): asks the device to prove one of the registered passkeys (fingerprint, face, screen lock or key). True only when the device answered.
 * This is a check on THIS device: it proves the person is present, it is not a server check (the signature is not verified against a server challenge).
 */
export async function assertPasskey(credentialIds, credentials, // injected by the host (the device is only touched in the host adapter)
random = (length) => crypto.getRandomValues(new Uint8Array(length)), 
/** 2026-12-05 (owner): a security key is among the registered credentials: the browser's dialog must then offer keys too (no "this device only" hint), and a key with no PIN cannot meet "required" verification, so it is only preferred. */
allowSecurityKey = false) {
    if (credentialIds.length === 0)
        return false;
    try {
        const got = await credentials.get({
            publicKey: {
                challenge: random(32),
                allowCredentials: credentialIds.map((id) => ({ type: 'public-key', id: fromBase64Url(id) })),
                userVerification: allowSecurityKey ? 'preferred' : 'required',
                timeout: 60000,
                ...(allowSecurityKey ? {} : THIS_DEVICE_ONLY),
            },
        });
        return !!got;
    }
    catch {
        return false;
    }
}
// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// 2026-12-04 (docs/design/vaultRecoveryDesign.txt R8): a passkey as a RECOVERY method, through the WebAuthn PRF extension: the passkey returns a fixed 32-byte value for a fixed salt, which is the method's secret. A passkey that does not support the extension
// cannot be used (it gives no value): it is refused with a plain message and stays a sign-in step.
// ---------------------------------------------------------------------------------------------------------------------------------------------------------
const PRF_SALT = new TextEncoder().encode('merit-wallet-recovery-prf-v1');
const hexOf = (bytes) => Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
const prfOf = (credential) => credential?.getClientExtensionResults?.()?.prf;
/** Ask the passkey for its PRF value (the recovery secret as 64 hex characters). With no credential id the browser offers the passkeys it holds for this site. */
export async function derivePrfSecret(credentials, credentialId, random = (length) => crypto.getRandomValues(new Uint8Array(length))) {
    const got = (await credentials.get({
        publicKey: {
            challenge: random(32),
            ...(credentialId ? { allowCredentials: [{ type: 'public-key', id: fromBase64Url(credentialId) }] } : {}),
            userVerification: 'required',
            timeout: 60000,
            ...THIS_DEVICE_ONLY,
            extensions: { prf: { eval: { first: PRF_SALT } } },
        },
    }));
    const first = prfOf(got)?.results?.first;
    if (!first || new Uint8Array(first).length !== 32)
        throw new Error('This passkey cannot give a recovery key (it does not support the PRF extension). Use another method.');
    return hexOf(first);
}
/** Make a passkey for recovery and read its PRF value. Throws a plain message when the browser or the passkey does not support the extension. */
export async function registerPrfPasskey(user, credentials, random = (length) => crypto.getRandomValues(new Uint8Array(length))) {
    const created = (await credentials.create({
        publicKey: {
            challenge: random(32),
            rp: { name: 'Merit Wallet' },
            user: { id: new TextEncoder().encode(user.id), name: user.name, displayName: user.name },
            pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
            authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' },
            timeout: 60000,
            ...THIS_DEVICE_ONLY,
            extensions: { prf: { eval: { first: PRF_SALT } } },
        },
    }));
    if (!created)
        throw new Error('The passkey was not created.');
    const credentialId = toBase64Url(created.rawId);
    const prf = prfOf(created);
    if (!prf?.enabled && !prf?.results?.first)
        throw new Error('This browser or passkey does not support recovery keys (the PRF extension). Use another method.');
    // some passkeys only return the value at sign-in, not at creation: ask once more
    const first = prf.results?.first;
    return { credentialId, secret: first && new Uint8Array(first).length === 32 ? hexOf(first) : await derivePrfSecret(credentials, credentialId, random) };
}
