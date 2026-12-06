export interface SignInOptions {
    passkey: boolean;
    totp: boolean;
}
export interface SignInEnrolled {
    passkey: boolean;
    totp: boolean;
}
export declare const NO_SIGN_IN_OPTIONS: SignInOptions;
/** The steps to ask for after the password. */
export declare function requiredSignInSteps(options: SignInOptions, enrolled: SignInEnrolled): SignInOptions;
export declare function anySignInStep(steps: SignInOptions): boolean;
/** What the host keeps and checks (the web app: localStorage; another host: its own store). */
export interface SignInHost {
    options(): SignInOptions;
    setOption(key: keyof SignInOptions, on: boolean): void;
    enrolled(): SignInEnrolled;
    verifyTotp(code: string): Promise<boolean>;
    verifyPasskey(): Promise<boolean>;
    /** 2026-12-04: how many unused authenticator backup codes are kept. Omitted: the host has none. */
    backupCodesLeft?(): number;
    /** Make a new set of backup codes (the old ones stop working) and return them to show once. */
    createBackupCodes?(): Promise<string[]>;
    /** 2026-12-04: the registered passkeys, to list, rename and remove. Omitted: the host does not manage them. */
    passkeys?(): {
        credentialId: string;
        name: string;
        addedAt?: number;
        kind?: 'device' | 'security-key';
    }[];
    renamePasskey?(credentialId: string, name: string): void;
    removePasskey?(credentialId: string): void;
    /** Remove the authenticator app (its key and its backup codes) and switch its step off. */
    removeTotp?(): void;
    /** Check a backup code in place of the authenticator's code; a code that matches is used up. */
    useBackupCode?(code: string): Promise<boolean>;
}
