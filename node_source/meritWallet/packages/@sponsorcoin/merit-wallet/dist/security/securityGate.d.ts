/** 2026-12-05 (owner): the three dropdowns of Wallet Security each have their own "Access Security Required" check box. */
export type SecurityAccessKey = 'signIn' | 'recovery' | 'manage';
export declare const SECURITY_ACCESS_LABELS: Record<SecurityAccessKey, string>;
/** Where each dropdown's setting is kept (the platform's small preference storage): checked (the default) asks for the password before the dropdown opens; 'false' opens it straight away. */
export declare const securityAccessStorageKey: (key: SecurityAccessKey) => string;
type Listener = (answer: (allowed: boolean) => void, key: SecurityAccessKey) => void;
export declare function registerSecurityGate(next: Listener): () => void;
/** The parts inside the Wallet Security section (the sign-in options, the recovery rows) fold themselves up each time the section is opened. */
export declare function onSecuritySectionOpened(next: () => void): () => void;
/** Opening the Wallet Security section itself is free (2026-12-05, owner): it only folds the dropdowns up. The password is asked per dropdown, by requestSecurityAccess. */
export declare function requestSecurityOpen(): Promise<boolean>;
/** Resolves true when the dropdown `key` may open: the listener (WalletSecuritySection) reads that dropdown's setting and asks for the wallet password when it is required. With no listener (no vault password to check) it opens. */
export declare function requestSecurityAccess(key: SecurityAccessKey): Promise<boolean>;
/** Run `open` once the dropdown `key` is allowed to open (after the password, when it is required). */
export declare const openWhenAllowed: (key: SecurityAccessKey, open: () => void) => void;
export declare const armSecurityResume: () => void;
export declare const securityResumeActive: () => boolean;
export declare function registerRecoveryOpener(next: () => void): () => void;
export declare const openRecoverySettings: () => void;
export declare function registerRecoveryFileOpener(next: () => void): () => void;
export declare const openRecoveryFile: () => void;
export declare function registerRecoveryPasskeyOpener(next: () => void): () => void;
export declare const openRecoveryPasskey: () => void;
export declare function registerRecoveryQuestionsOpener(next: () => void): () => void;
export declare const openRecoveryQuestions: () => void;
export {};
