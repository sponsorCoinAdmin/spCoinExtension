let listener;
// 2026-12-04 (owner): the "Access Security Required" check box in Wallet Security. Checked (the default): opening the section asks for the password. Unchecked: it opens straight away.
let accessRequired = true;
export const isAccessRequired = () => accessRequired;
export const setAccessRequired = (next) => {
    accessRequired = next;
};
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
/** Resolves true when the section may open. */
export function requestSecurityOpen() {
    return new Promise((resolve) => {
        if (!listener || !accessRequired)
            return resolve(true);
        listener(resolve);
    }).then((allowed) => {
        if (allowed)
            openedListeners.forEach((notify) => notify());
        return allowed;
    });
}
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
// 2026-12-04: the Recovery Methods page; the "Use other recovery methods" check box opens it.
let methodsOpener;
export function registerMethodsOpener(next) {
    methodsOpener = next;
    return () => {
        if (methodsOpener === next)
            methodsOpener = undefined;
    };
}
export const openRecoveryMethods = () => methodsOpener?.();
