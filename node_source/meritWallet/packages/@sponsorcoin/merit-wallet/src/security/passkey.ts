// File: src/security/passkey.ts
//
// 2026-11-13 (owner request: optional MFA after the recovery phrase): registering a passkey (WebAuthn) as a second factor. Returns the credential id and public key for the host to keep and check later; nothing
// secret leaves the authenticator. `credentials` is injectable so the flow is testable without a browser.

export interface PasskeyRegistration {
  /** base64url credential id. */
  credentialId: string;
  /** base64url COSE public key, when the browser exposes it. */
  publicKey?: string;
  /** 2026-12-04: the name the person sees in the list (renamable). */
  name?: string;
  /** 2026-12-04: when it was added (ms since 1970). */
  addedAt?: number;
  /** 2026-12-05 (owner: "do that"): 'security-key' for a hardware key (a YubiKey type, USB / NFC); absent or 'device' for the passkey on this device. */
  kind?: 'device' | 'security-key';
}

export function passkeysSupported(credentials: CredentialsContainer | undefined): boolean {
  return !!credentials && typeof credentials.create === 'function' && typeof PublicKeyCredential !== 'undefined';
}

export function toBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let text = '';
  for (const byte of view) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * 2026-12-04 (owner: "I do not have a security key, and my iPhone has no passkey for this"): ask the browser for the passkey on THIS device (Windows Hello, the browser's own password manager, a fingerprint or face unlock) and leave the phone QR code and the security key out of its dialog.
 * `hints` is a newer WebAuthn option (Chrome 128 and later; others ignore it), so it is added outside the typed options.
 */
const THIS_DEVICE_ONLY = { hints: ['client-device'] } as Record<string, unknown>;
const SECURITY_KEY_ONLY = { hints: ['security-key'] } as Record<string, unknown>;

export async function registerPasskey(
  user: { id: string; name: string },
  credentials: CredentialsContainer, // injected by the host (the device is only touched in the host adapter)
  random: (length: number) => Uint8Array = (length) => crypto.getRandomValues(new Uint8Array(length)),
  kind: 'device' | 'security-key' = 'device',
): Promise<PasskeyRegistration> {
  // 2026-12-05 (owner): a security key is a roaming authenticator (USB / NFC), so it asks for "cross-platform" and a hint for security keys; the PIN is not required, because many keys have none (touching the key proves it is there)
  const securityKey = kind === 'security-key';
  const created = (await credentials.create({
    publicKey: {
      challenge: random(32) as BufferSource,
      rp: { name: 'Merit Wallet' },
      user: { id: new TextEncoder().encode(user.id) as BufferSource, name: user.name, displayName: user.name },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: securityKey
        ? { authenticatorAttachment: 'cross-platform', residentKey: 'discouraged', userVerification: 'discouraged' }
        : { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'preferred' },
      timeout: 60000,
      ...(securityKey ? SECURITY_KEY_ONLY : THIS_DEVICE_ONLY),
    },
  })) as PublicKeyCredential | null;
  if (!created) throw new Error('The passkey was not created.');
  const response = created.response as AuthenticatorAttestationResponse;
  const key = typeof response.getPublicKey === 'function' ? response.getPublicKey() : null;
  return { credentialId: toBase64Url(created.rawId), publicKey: key ? toBase64Url(key) : undefined, ...(securityKey ? { kind: 'security-key' as const } : {}) };
}

export function fromBase64Url(text: string): Uint8Array {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const raw = atob(padded);
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
}

/**
 * 2026-11-13 (owner: the passkey must be used at sign-in): asks the device to prove one of the registered passkeys (fingerprint, face, screen lock or key). True only when the device answered.
 * This is a check on THIS device: it proves the person is present, it is not a server check (the signature is not verified against a server challenge).
 */
export async function assertPasskey(
  credentialIds: string[],
  credentials: CredentialsContainer, // injected by the host (the device is only touched in the host adapter)
  random: (length: number) => Uint8Array = (length) => crypto.getRandomValues(new Uint8Array(length)),
  /** 2026-12-05 (owner): a security key is among the registered credentials: the browser's dialog must then offer keys too (no "this device only" hint), and a key with no PIN cannot meet "required" verification, so it is only preferred. */
  allowSecurityKey = false,
): Promise<boolean> {
  if (credentialIds.length === 0) return false;
  try {
    const got = await credentials.get({
      publicKey: {
        challenge: random(32) as BufferSource,
        allowCredentials: credentialIds.map((id) => ({ type: 'public-key' as const, id: fromBase64Url(id) as BufferSource })),
        userVerification: allowSecurityKey ? 'preferred' : 'required',
        timeout: 60000,
        ...(allowSecurityKey ? {} : THIS_DEVICE_ONLY),
      },
    });
    return !!got;
  } catch {
    return false;
  }
}


// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// 2026-12-04 (docs/design/vaultRecoveryDesign.txt R8): a passkey as a RECOVERY method, through the WebAuthn PRF extension: the passkey returns a fixed 32-byte value for a fixed salt, which is the method's secret. A passkey that does not support the extension
// cannot be used (it gives no value): it is refused with a plain message and stays a sign-in step.
// ---------------------------------------------------------------------------------------------------------------------------------------------------------
const PRF_SALT = new TextEncoder().encode('merit-wallet-recovery-prf-v1');
const hexOf = (bytes: ArrayBuffer | Uint8Array): string => Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');

interface PrfResults { prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } } }
const prfOf = (credential: PublicKeyCredential | null): PrfResults['prf'] => (credential?.getClientExtensionResults?.() as PrfResults | undefined)?.prf;

/** Ask the passkey for its PRF value (the recovery secret as 64 hex characters). With no credential id the browser offers the passkeys it holds for this site. */
export async function derivePrfSecret(credentials: CredentialsContainer, credentialId?: string, random: (length: number) => Uint8Array = (length) => crypto.getRandomValues(new Uint8Array(length))): Promise<string> {
  const got = (await credentials.get({
    publicKey: {
      challenge: random(32) as BufferSource,
      ...(credentialId ? { allowCredentials: [{ type: 'public-key' as const, id: fromBase64Url(credentialId) as BufferSource }] } : {}),
      userVerification: 'required',
      timeout: 60000,
      ...THIS_DEVICE_ONLY,
      extensions: { prf: { eval: { first: PRF_SALT } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  const first = prfOf(got)?.results?.first;
  if (!first || new Uint8Array(first).length !== 32) throw new Error('This passkey cannot give a recovery key (it does not support the PRF extension). Use another method.');
  return hexOf(first);
}

/** Make a passkey for recovery and read its PRF value. Throws a plain message when the browser or the passkey does not support the extension. */
export async function registerPrfPasskey(user: { id: string; name: string }, credentials: CredentialsContainer, random: (length: number) => Uint8Array = (length) => crypto.getRandomValues(new Uint8Array(length))): Promise<{ credentialId: string; secret: string }> {
  const created = (await credentials.create({
    publicKey: {
      challenge: random(32) as BufferSource,
      rp: { name: 'Merit Wallet' },
      user: { id: new TextEncoder().encode(user.id) as BufferSource, name: user.name, displayName: user.name },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' },
      timeout: 60000,
      ...THIS_DEVICE_ONLY,
      extensions: { prf: { eval: { first: PRF_SALT } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  if (!created) throw new Error('The passkey was not created.');
  const credentialId = toBase64Url(created.rawId);
  const prf = prfOf(created);
  if (!prf?.enabled && !prf?.results?.first) throw new Error('This browser or passkey does not support recovery keys (the PRF extension). Use another method.');
  // some passkeys only return the value at sign-in, not at creation: ask once more
  const first = prf.results?.first;
  return { credentialId, secret: first && new Uint8Array(first).length === 32 ? hexOf(first) : await derivePrfSecret(credentials, credentialId, random) };
}
