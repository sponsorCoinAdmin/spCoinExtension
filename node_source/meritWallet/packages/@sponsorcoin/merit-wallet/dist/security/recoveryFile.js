const KEY_PATTERN = /[0-9a-f]{64}/i;
/** The 64 hex characters in `text` (a pasted key, or the contents of a recovery file), or undefined. */
export function parseRecoveryKey(text) {
    const found = KEY_PATTERN.exec(String(text ?? '').replace(/[\s-]/g, ''));
    return found ? found[0].toLowerCase() : undefined;
}
/** The key as groups of 8 for reading aloud or copying from paper. */
export const groupRecoveryKey = (key) => key.toLowerCase().replace(/(.{8})(?=.)/g, '$1 ');
