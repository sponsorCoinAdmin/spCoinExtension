/** 2026-12-05 (owner): the three dropdowns of Wallet Security each have their own "Access Security Required" check box. */
export type SecurityAccessKey = 'wallet' | 'signIn' | 'recovery' | 'manage';
export declare const SECURITY_ACCESS_LABELS: Record<SecurityAccessKey, string>;
/** Where the one setting is kept (the platform's small preference storage): checked (the default) asks for the password before the dropdown opens; 'false' opens it straight away. */
export declare const securityAccessStorageKey: (_key: SecurityAccessKey) => string;
type Listener = (answer: (allowed: boolean) => void, key: SecurityAccessKey) => void;
export declare function registerSecurityGate(next: Listener): () => void;
/** The parts inside the Wallet Security section (the sign-in options, the recovery rows) fold themselves up each time the section is opened. */
export declare function onSecuritySectionOpened(next: () => void): () => void;
/** 2026-12-06 (owner): the one "Require password to open this" check box guards the PARENT, Wallet Security: opening that section asks for the wallet password (when the box is checked). The dropdowns inside it then open freely, and they fold themselves up each time the section opens. */
export declare function requestSecurityOpen(): Promise<boolean>;
/** Resolves true when the dropdown `key` may open: the listener (WalletSecuritySection) reads that dropdown's setting and asks for the wallet password when it is required. With no listener (no vault password to check) it opens. */
export declare function requestSecurityAccess(key: SecurityAccessKey): Promise<boolean>;
/** Opens a dropdown inside Wallet Security. The password was asked when the section itself opened (requestSecurityOpen), so there is nothing to ask here; kept as one call so every dropdown opens the same way. */
export declare const openWhenAllowed: (_key: SecurityAccessKey, open: () => void) => void;
export declare const armSecurityResume: () => void;
export declare const securityResumeActive: () => boolean;
export declare function registerRecoveryOpener(next: () => void): () => void;
export declare const openRecoverySettings: () => void;
export declare function registerPhraseFreeOpener(next: () => void): () => void;
export declare const openPhraseFreeSettings: () => void;
export declare function registerRecoveryFileOpener(next: () => void): () => void;
export declare const openRecoveryFile: () => void;
export declare function registerRecoveryPasskeyOpener(next: () => void): () => void;
export declare const openRecoveryPasskey: () => void;
export declare function registerRecoveryQuestionsOpener(next: () => void): () => void;
export declare const openRecoveryQuestions: () => void;
export {};
