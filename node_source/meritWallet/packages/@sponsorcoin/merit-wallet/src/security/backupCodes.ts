// File: src/security/backupCodes.ts
//
// 2026-12-04 (owner: "do it all", the authenticator backup codes): one-time codes that stand in for the authenticator app's 6 digit code when the phone is lost. Ten codes of 8 letters and digits (no 0, O, 1 or I), shown ONCE when they are made; only their
// SHA-256 hashes are kept, and a code that is used is removed. Pure functions: the host store (mfaFactorsStore.ts) keeps the hashes.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 characters, so one random byte maps evenly with a mask
export const BACKUP_CODE_COUNT = 10;
const CODE_LENGTH = 8;

/** 'abcd-efgh', ' ABCD EFGH ' and 'ABCDEFGH' are the same code. */
export const normalizeBackupCode = (input: string): string => input.replace(/[^A-Za-z0-9]/g, '').toUpperCase();

/** The code as shown: XXXX-XXXX. */
export const formatBackupCode = (code: string): string => `${code.slice(0, 4)}-${code.slice(4)}`;

export async function hashBackupCode(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(normalizeBackupCode(input));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => ALPHABET[b & 31]).join('');
}

/** `count` new codes: the codes to show (formatted) and the hashes to keep. */
export async function createBackupCodes(count = BACKUP_CODE_COUNT): Promise<{ codes: string[]; hashes: string[] }> {
  const raw: string[] = [];
  while (raw.length < count) {
    const next = randomCode();
    if (!raw.includes(next)) raw.push(next);
  }
  return { codes: raw.map(formatBackupCode), hashes: await Promise.all(raw.map(hashBackupCode)) };
}

/** The hashes that are left once `input` is used, or undefined when `input` is not one of them. */
export async function consumeBackupCode(hashes: readonly string[], input: string): Promise<string[] | undefined> {
  if (normalizeBackupCode(input).length !== CODE_LENGTH) return undefined;
  const hash = await hashBackupCode(input);
  const at = hashes.indexOf(hash);
  return at < 0 ? undefined : hashes.filter((_, i) => i !== at);
}
