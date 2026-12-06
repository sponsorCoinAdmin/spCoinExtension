// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/security/securityGate.ts
//
// 2026-12-03 (owner): the wallet password is asked before a part of Wallet Security opens. 2026-12-05 (owner): per dropdown, not for the whole section (each dropdown has its own "Access Security Required" check box). The Wallet Security content, which is always mounted,
// registers the listener that shows the password dialog. With nothing registered (a wallet that has no vault password to check) a dropdown simply opens.
/** 2026-12-05 (owner): the three dropdowns of Wallet Security each have their own "Access Security Required" check box. */
export type SecurityAccessKey = 'signIn' | 'recovery' | 'manage';
export const SECURITY_ACCESS_LABELS: Record<SecurityAccessKey, string> = { signIn: 'Sign In Security', recovery: 'Wallet Recovery Security', manage: 'Manage Security Options' };
/** Where each dropdown's setting is kept (the platform's small preference storage): checked (the default) asks for the password before the dropdown opens; 'false' opens it straight away. */
export const securityAccessStorageKey = (key: SecurityAccessKey): string => `meritWallet.accessRequired.${key}`;

type Listener = (answer: (allowed: boolean) => void, key: SecurityAccessKey) => void;

let listener: Listener | undefined;

export function registerSecurityGate(next: Listener): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = undefined;
  };
}

const openedListeners = new Set<() => void>();

/** The parts inside the Wallet Security section (the sign-in options, the recovery rows) fold themselves up each time the section is opened. */
export function onSecuritySectionOpened(next: () => void): () => void {
  openedListeners.add(next);
  return () => {
    openedListeners.delete(next);
  };
}

/** Opening the Wallet Security section itself is free (2026-12-05, owner): it only folds the dropdowns up. The password is asked per dropdown, by requestSecurityAccess. */
export function requestSecurityOpen(): Promise<boolean> {
  openedListeners.forEach((notify) => notify());
  return Promise.resolve(true);
}

/** Resolves true when the dropdown `key` may open: the listener (WalletSecuritySection) reads that dropdown's setting and asks for the wallet password when it is required. With no listener (no vault password to check) it opens. */
export function requestSecurityAccess(key: SecurityAccessKey): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (!listener) return resolve(true);
    listener(resolve, key);
  });
}

/** Run `open` once the dropdown `key` is allowed to open (after the password, when it is required). */
export const openWhenAllowed = (key: SecurityAccessKey, open: () => void): void => {
  void requestSecurityAccess(key).then((allowed) => { if (allowed) open(); });
};

// 2026-12-04 (owner): the passkey and authenticator setup pages replace the Config tab while they are up, so Config is built again when Back returns. Closing a setup page arms this for a moment so that Config comes back with Wallet Security open (no second password) and the sign-in options shown.
let resumeUntil = 0;
export const armSecurityResume = (): void => {
  resumeUntil = Date.now() + 3000;
};
export const securityResumeActive = (): boolean => Date.now() < resumeUntil;

// 2026-12-04 (owner): the Recovery Settings page (the reveal and update rows) is a pushed panel; the recovery check boxes in Wallet Security open it when one that is not set up is ticked. MeritWallet registers how to open it.
let recoveryOpener: (() => void) | undefined;
export function registerRecoveryOpener(next: () => void): () => void {
  recoveryOpener = next;
  return () => {
    if (recoveryOpener === next) recoveryOpener = undefined;
  };
}
export const openRecoverySettings = (): void => recoveryOpener?.();

// 2026-12-04 (owner): each recovery method has its own page; the recovery file and recovery passkey check boxes open them.
let fileOpener: (() => void) | undefined;
export function registerRecoveryFileOpener(next: () => void): () => void {
  fileOpener = next;
  return () => {
    if (fileOpener === next) fileOpener = undefined;
  };
}
export const openRecoveryFile = (): void => fileOpener?.();
let passkeyRecoveryOpener: (() => void) | undefined;
export function registerRecoveryPasskeyOpener(next: () => void): () => void {
  passkeyRecoveryOpener = next;
  return () => {
    if (passkeyRecoveryOpener === next) passkeyRecoveryOpener = undefined;
  };
}
export const openRecoveryPasskey = (): void => passkeyRecoveryOpener?.();
let questionsOpener: (() => void) | undefined;
export function registerRecoveryQuestionsOpener(next: () => void): () => void {
  questionsOpener = next;
  return () => {
    if (questionsOpener === next) questionsOpener = undefined;
  };
}
export const openRecoveryQuestions = (): void => questionsOpener?.();
