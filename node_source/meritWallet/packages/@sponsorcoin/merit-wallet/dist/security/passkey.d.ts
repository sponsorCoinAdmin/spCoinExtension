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
export declare function passkeysSupported(credentials: CredentialsContainer | undefined): boolean;
export declare function toBase64Url(bytes: ArrayBuffer | Uint8Array): string;
export declare function registerPasskey(user: {
    id: string;
    name: string;
}, credentials: CredentialsContainer, // injected by the host (the device is only touched in the host adapter)
random?: (length: number) => Uint8Array, kind?: 'device' | 'security-key'): Promise<PasskeyRegistration>;
export declare function fromBase64Url(text: string): Uint8Array;
/**
 * 2026-11-13 (owner: the passkey must be used at sign-in): asks the device to prove one of the registered passkeys (fingerprint, face, screen lock or key). True only when the device answered.
 * This is a check on THIS device: it proves the person is present, it is not a server check (the signature is not verified against a server challenge).
 */
export declare function assertPasskey(credentialIds: string[], credentials: CredentialsContainer, // injected by the host (the device is only touched in the host adapter)
random?: (length: number) => Uint8Array, 
/** 2026-12-05 (owner): a security key is among the registered credentials: the browser's dialog must then offer keys too (no "this device only" hint), and a key with no PIN cannot meet "required" verification, so it is only preferred. */
allowSecurityKey?: boolean): Promise<boolean>;
/** Ask the passkey for its PRF value (the recovery secret as 64 hex characters). With no credential id the browser offers the passkeys it holds for this site. */
export declare function derivePrfSecret(credentials: CredentialsContainer, credentialId?: string, random?: (length: number) => Uint8Array): Promise<string>;
/** Make a passkey for recovery and read its PRF value. Throws a plain message when the browser or the passkey does not support the extension. */
export declare function registerPrfPasskey(user: {
    id: string;
    name: string;
}, credentials: CredentialsContainer, random?: (length: number) => Uint8Array): Promise<{
    credentialId: string;
    secret: string;
}>;
