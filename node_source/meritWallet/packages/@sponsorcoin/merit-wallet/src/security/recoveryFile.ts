// File: src/security/recoveryFile.ts
//
// 2026-12-04 (docs/design/vaultRecoveryDesign.txt R6): the text of a recovery file (a 256-bit key as 64 hex characters, in a small JSON file that can be downloaded) and the way to read a key back from pasted text or a file.
// The file holds NO phrase: on its own it recovers nothing (the Secret Recovery Phrase is always required as well).
export type RecoveryKeyKind = 'recovery-file';

// 2026-12-04 (owner: a key with extra characters on the end passed the Test): the 64 hex characters must stand alone, not be the start (or end) of a longer run of hex digits. A recovery file still works: its key sits between quotes.
const KEY_PATTERN = /(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])/i;

/** The 64 hex characters in `text` (a pasted key, or the contents of a recovery file), or undefined. */
export function parseRecoveryKey(text: string): string | undefined {
  const found = KEY_PATTERN.exec(String(text ?? '').replace(/[\s-]/g, ''));
  return found ? found[0].toLowerCase() : undefined;
}

export function recoveryFileText(key: string, kind: RecoveryKeyKind, label: string, now: Date = new Date()): string {
  return JSON.stringify(
    {
      format: 'merit-recovery-key',
      version: 1,
      kind,
      label,
      createdAt: now.toISOString(),
      key: key.toLowerCase(),
      note: 'Keep this file apart from your Secret Recovery Phrase. It cannot recover the wallet by itself: recovery needs the phrase and this key.',
    },
    null,
    2,
  );
}

export function recoveryFileName(kind: RecoveryKeyKind, now: Date = new Date()): string {
  return `merit-wallet-${kind}-${now.toISOString().slice(0, 10)}.json`;
}

/** The key as groups of 8 for reading aloud or copying from paper. */
export const groupRecoveryKey = (key: string): string => key.toLowerCase().replace(/(.{8})(?=.)/g, '$1 ');
