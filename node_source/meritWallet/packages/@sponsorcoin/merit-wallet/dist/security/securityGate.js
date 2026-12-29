export const SECURITY_ACCESS_LABELS = { wallet: 'Wallet Security', signIn: 'Sign In Security', recovery: 'Wallet Recovery Security', manage: 'Manage Security Options' };
/** Where the one setting is kept (the platform's small preference storage): checked (the default) asks for the password before the dropdown opens; 'false' opens it straight away. */
// 2026-12-06 (owner): ONE "Require password to open this" check box, under Password Settings, covers all three dropdowns, so every dropdown reads the same stored value.
export const securityAccessStorageKey = (_key) => 'meritWallet.accessRequired';
let listener;
export function registerSecurityGate(next) {
    listener = next;
    return () => {
        if (listener === next)
            listener = undefined;
    };
}
const openedListeners = new Set();
/** The parts inside the Wallet Security section (the sign-in options, the recovery rows) fold themselves up each time the section is opened. */
export function onSecuritySectionOpened(next) {
    openedListeners.add(next);
    return () => {
        openedListeners.delete(next);
    };
}
/** 2026-12-06 (owner): the one "Require password to open this" check box guards the PARENT, Wallet Security: opening that section asks for the wallet password (when the box is checked). The dropdowns inside it then open freely, and they fold themselves up each time the section opens. */
export function requestSecurityOpen() {
    return requestSecurityAccess('wallet').then((allowed) => {
        if (allowed)
            openedListeners.forEach((notify) => notify());
        return allowed;
    });
}
/** Resolves true when the dropdown `key` may open: the listener (WalletSecuritySection) reads that dropdown's setting and asks for the wallet password when it is required. With no listener (no vault password to check) it opens. */
export function requestSecurityAccess(key) {
    return new Promise((resolve) => {
        if (!listener)
            return resolve(true);
        listener(resolve, key);
    });
}
/** Opens a dropdown inside Wallet Security. The password was asked when the section itself opened (requestSecurityOpen), so there is nothing to ask here; kept as one call so every dropdown opens the same way. */
export const openWhenAllowed = (_key, open) => open();
// 2026-12-04 (owner): the passkey and authenticator setup pages replace the Config tab while they are up, so Config is built again when Back returns. Closing a setup page arms this for a moment so that Config comes back with Wallet Security open (no second password) and the sign-in options shown.
let resumeUntil = 0;
export const armSecurityResume = () => {
    resumeUntil = Date.now() + 3000;
};
export const securityResumeActive = () => Date.now() < resumeUntil;
// 2026-12-04 (owner): the Recovery Settings page (the reveal and update rows) is a pushed panel; the recovery check boxes in Wallet Security open it when one that is not set up is ticked. MeritWallet registers how to open it.
let recoveryOpener;
export function registerRecoveryOpener(next) {
    recoveryOpener = next;
    return () => {
        if (recoveryOpener === next)
            recoveryOpener = undefined;
    };
}
export const openRecoverySettings = () => recoveryOpener?.();
// 2026-12-28: recovery without the seed phrase is turned on in Seed Phrase Recovery Settings, not on the one-time code page
let phraseFreeOpener;
export function registerPhraseFreeOpener(next) {
    phraseFreeOpener = next;
    return () => {
        if (phraseFreeOpener === next)
            phraseFreeOpener = undefined;
    };
}
export const openPhraseFreeSettings = () => phraseFreeOpener?.();
// 2026-12-04 (owner): each recovery method has its own page; the recovery file and recovery passkey check boxes open them.
let fileOpener;
export function registerRecoveryFileOpener(next) {
    fileOpener = next;
    return () => {
        if (fileOpener === next)
            fileOpener = undefined;
    };
}
export const openRecoveryFile = () => fileOpener?.();
let passkeyRecoveryOpener;
export function registerRecoveryPasskeyOpener(next) {
    passkeyRecoveryOpener = next;
    return () => {
        if (passkeyRecoveryOpener === next)
            passkeyRecoveryOpener = undefined;
    };
}
export const openRecoveryPasskey = () => passkeyRecoveryOpener?.();
let questionsOpener;
export function registerRecoveryQuestionsOpener(next) {
    questionsOpener = next;
    return () => {
        if (questionsOpener === next)
            questionsOpener = undefined;
    };
}
export const openRecoveryQuestions = () => questionsOpener?.();
