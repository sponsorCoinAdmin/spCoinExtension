export interface ClientRecord {
    /** Lower case letters, digits and dashes. */
    clientId: string;
    /** The origins (https, or http for local development) that may open this wallet and talk to it. Exact matches only. */
    origins: string[];
    /** The chain ids this client may use. */
    chains: number[];
    /** Named features switched on for this client. */
    features?: string[];
    /** The longest an unlocked session may last, in minutes. */
    maxSessionMinutes?: number;
    /** A revoked client is refused. */
    revoked?: boolean;
    /** Epoch milliseconds: not valid before, and not valid after. */
    notBefore?: number;
    expiresAt?: number;
}
/** Turn parsed JSON into a client record, or say what is wrong with it. Every origin must be a plain, valid origin; nothing is guessed or defaulted. */
export declare function parseClientRecord(raw: unknown): {
    record?: ClientRecord;
    error?: string;
};
/** Is this record usable right now? A revoked, not-yet-valid or expired record is refused. */
export declare function checkRecordUsable(record: ClientRecord, now?: number): {
    ok: true;
} | {
    ok: false;
    reason: string;
};
/**
 * Verify the signature of a client record file and parse it. `text` is the file exactly as served; `signature` is the base64 signature; `publicKey` is our public key as a JSON Web Key (ECDSA P-256).
 * Returns the record only when the signature is valid AND the record parses AND it is usable now.
 */
export declare function verifyClientRecord(text: string, signature: string, publicKey: JsonWebKey, now?: number): Promise<{
    record?: ClientRecord;
    error?: string;
}>;
export interface LoadRecordOptions {
    /** Where the signed record is served (the wallet's own origin). */
    recordUrl: string;
    /** Where its signature is served. */
    signatureUrl: string;
    /** Our public key. */
    publicKey: JsonWebKey;
    /** Replaces fetch, for tests. */
    fetchFn?: (url: string, init?: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'text'>>;
}
/** Fetch the record and its signature (never from the browser's cache) and verify them. */
export declare function loadClientRecord({ recordUrl, signatureUrl, publicKey, fetchFn }: LoadRecordOptions): Promise<{
    record?: ClientRecord;
    error?: string;
}>;
