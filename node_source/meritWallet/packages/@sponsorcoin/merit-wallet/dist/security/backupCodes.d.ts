export declare const BACKUP_CODE_COUNT = 10;
/** 'abcd-efgh', ' ABCD EFGH ' and 'ABCDEFGH' are the same code. */
export declare const normalizeBackupCode: (input: string) => string;
/** The code as shown: XXXX-XXXX. */
export declare const formatBackupCode: (code: string) => string;
export declare function hashBackupCode(input: string): Promise<string>;
/** `count` new codes: the codes to show (formatted) and the hashes to keep. */
export declare function createBackupCodes(count?: number): Promise<{
    codes: string[];
    hashes: string[];
}>;
/** The hashes that are left once `input` is used, or undefined when `input` is not one of them. */
export declare function consumeBackupCode(hashes: readonly string[], input: string): Promise<string[] | undefined>;
