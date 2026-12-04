export type RecoveryKeyKind = 'recovery-file';
/** The 64 hex characters in `text` (a pasted key, or the contents of a recovery file), or undefined. */
export declare function parseRecoveryKey(text: string): string | undefined;
export declare function recoveryFileText(key: string, kind: RecoveryKeyKind, label: string, now?: Date): string;
export declare function recoveryFileName(kind: RecoveryKeyKind, now?: Date): string;
/** The key as groups of 8 for reading aloud or copying from paper. */
export declare const groupRecoveryKey: (key: string) => string;
