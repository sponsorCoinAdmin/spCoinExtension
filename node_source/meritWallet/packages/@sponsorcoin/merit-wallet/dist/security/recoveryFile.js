// 2026-12-04 (owner: a key with extra characters on the end passed the Test): the 64 hex characters must stand alone, not be the start (or end) of a longer run of hex digits. A recovery file still works: its key sits between quotes.
const KEY_PATTERN = /(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])/i;
/** The 64 hex characters in `text` (a pasted key, or the contents of a recovery file), or undefined. */
export function parseRecoveryKey(text) {
    const found = KEY_PATTERN.exec(String(text ?? '').replace(/[\s-]/g, ''));
    return found ? found[0].toLowerCase() : undefined;
}
export function recoveryFileText(key, kind, label, now = new Date()) {
    return JSON.stringify({
        format: 'merit-recovery-key',
        version: 1,
        kind,
        label,
        createdAt: now.toISOString(),
        key: key.toLowerCase(),
        note: 'Keep this file apart from your Secret Recovery Phrase. It cannot recover the wallet by itself: recovery needs the phrase and this key.',
    }, null, 2);
}
export function recoveryFileName(kind, now = new Date()) {
    return `merit-wallet-${kind}-${now.toISOString().slice(0, 10)}.json`;
}
/** The key as groups of 8 for reading aloud or copying from paper. */
export const groupRecoveryKey = (key) => key.toLowerCase().replace(/(.{8})(?=.)/g, '$1 ');
