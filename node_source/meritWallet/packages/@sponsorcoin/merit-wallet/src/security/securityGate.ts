// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/security/securityGate.ts
//
// 2026-12-03 (owner): opening the Config tab's "Wallet Security" section asks for the wallet password first. The section row (in the panels package) calls requestSecurityOpen(); the Wallet Security content, which is always mounted,
// registers the listener that shows the password dialog. With nothing registered (a wallet that has no vault password to check) the section simply opens.
type Listener = (answer: (allowed: boolean) => void) => void;

let listener: Listener | undefined;

// 2026-12-04 (owner): the "Access Security Required" check box in Wallet Security. Checked (the default): opening the section asks for the password. Unchecked: it opens straight away.
let accessRequired = true;
export const isAccessRequired = (): boolean => accessRequired;
export const setAccessRequired = (next: boolean): void => {
  accessRequired = next;
};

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

/** Resolves true when the section may open. */
export function requestSecurityOpen(): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (!listener || !accessRequired) return resolve(true);
    listener(resolve);
  }).then((allowed) => {
    if (allowed) openedListeners.forEach((notify) => notify());
    return allowed;
  });
}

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

// 2026-12-04: the Recovery Methods page; the "Use other recovery methods" check box opens it.
let methodsOpener: (() => void) | undefined;
export function registerMethodsOpener(next: () => void): () => void {
  methodsOpener = next;
  return () => {
    if (methodsOpener === next) methodsOpener = undefined;
  };
}
export const openRecoveryMethods = (): void => methodsOpener?.();
