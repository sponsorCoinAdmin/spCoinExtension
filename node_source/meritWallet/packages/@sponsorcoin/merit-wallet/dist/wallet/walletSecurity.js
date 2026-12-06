import { unlockErrorText } from './walletLock';
/** The API for the active account, or undefined when its backend can reveal neither the key nor the phrase (then there is nothing to show). */
export function createWalletSecurityApi(wallet, activeAddress) {
    // With no active account yet, any backend that can reveal counts: the section then shows its own 'select an account first' hint, as it always did.
    const canKey = wallet.can('revealKey', activeAddress);
    const canPhrase = wallet.can('revealPhrase', activeAddress);
    if (!canKey && !canPhrase)
        return undefined;
    const api = {
        async revealPrivateKey(password, address) {
            const vault = wallet.vaultFor(address);
            if (!vault || !wallet.can('revealKey', address))
                throw new Error('This account is held by a wallet that cannot show its private key.');
            try {
                return await vault.revealPrivateKey({ kind: 'password', value: password }, address);
            }
            catch (error) {
                throw new Error(unlockErrorText(error));
            }
        },
    };
    if (canPhrase) {
        api.revealPhrase = async (password) => {
            const vault = activeAddress ? wallet.vaultFor(activeAddress) : undefined;
            if (!vault)
                throw new Error('This account is held by a wallet that has no recovery phrase to show.');
            try {
                return await vault.revealRecoveryPhrase({ kind: 'password', value: password });
            }
            catch (error) {
                throw new Error(unlockErrorText(error));
            }
        };
    }
    const vaultOf = () => (activeAddress ? wallet.vaultFor(activeAddress) : undefined);
    const probe = vaultOf();
    const reveal = (pick) => async (password) => {
        const vault = vaultOf();
        if (!vault?.[pick])
            throw new Error('This wallet does not keep that item.');
        try {
            return await vault[pick]({ kind: 'password', value: password });
        }
        catch (error) {
            throw new Error(unlockErrorText(error));
        }
    };
    if (canPhrase && probe?.revealRecoveryCode)
        api.revealRecoveryCode = reveal('revealRecoveryCode');
    const update = (pick) => async (password, value) => {
        const vault = vaultOf();
        if (!vault?.[pick])
            throw new Error('This wallet cannot update that item.');
        try {
            await vault[pick](password === undefined ? undefined : { kind: 'password', value: password }, value);
        }
        catch (error) {
            throw new Error(unlockErrorText(error));
        }
    };
    // 2026-12-04: which recovery methods are set up, for the check box list in Wallet Recovery Security
    if (canPhrase && probe) {
        api.recoveryStatus = async () => {
            const vault = vaultOf();
            const status = await vault?.recoveryStatus().catch(() => undefined);
            const types = status?.recoveryMethodTypes ?? [];
            return { code: types.includes('recovery-code'), file: types.includes('recovery-file'), passkey: types.includes('passkey-prf'), questions: types.includes('personal-questions') };
        };
    }
    // 2026-12-04: Set Up Wallet Recovery (prepare shows the phrase and a generated code; enable keeps both as the recovery methods)
    if (canPhrase && probe) {
        api.recoverySetup = {
            prepare: async (password) => {
                try {
                    const made = await vaultOf().prepareRecovery({ kind: 'password', value: password });
                    return { phrase: made.recoveryPhrase, code: made.recoveryCode };
                }
                catch (error) {
                    throw new Error(unlockErrorText(error));
                }
            },
            enable: async (password, code) => {
                try {
                    await vaultOf().enableRecovery({ kind: 'password', value: password }, code);
                }
                catch (error) {
                    throw new Error(unlockErrorText(error));
                }
            },
        };
    }
    // 2026-12-04: the Recovery Methods page's calls
    if (canPhrase && probe?.listRecoveryMethods && probe.addRecoveryMethod && probe.removeRecoveryMethod && probe.checkRecoveryMethod) {
        const run = async (call) => {
            try {
                return await call();
            }
            catch (error) {
                throw new Error(unlockErrorText(error));
            }
        };
        api.methods = {
            list: async () => (await vaultOf().listRecoveryMethods()),
            // 2026-12-04 (owner): no password box on the recovery pages: no credential is sent, the unlocked wallet's own key is used (a password, when given, is still checked)
            add: (password, method) => run(() => vaultOf().addRecoveryMethod(password === undefined ? undefined : { kind: 'password', value: password }, method)),
            remove: (password, id) => run(() => vaultOf().removeRecoveryMethod(password === undefined ? undefined : { kind: 'password', value: password }, id)),
            check: (password, method) => run(() => vaultOf().checkRecoveryMethod(password === undefined ? undefined : { kind: 'password', value: password }, method)),
        };
        // 2026-12-04 (owner): the OPTIONAL recovery with two methods and no seed phrase
        if (probe.phraseFreeRecoveryMethods && probe.enablePhraseFreeRecovery && probe.disablePhraseFreeRecovery) {
            api.phraseFree = {
                methods: async () => (await vaultOf().phraseFreeRecoveryMethods()),
                enable: (methods) => run(() => vaultOf().enablePhraseFreeRecovery(undefined, methods)),
                disable: () => run(() => vaultOf().disablePhraseFreeRecovery(undefined)),
            };
        }
    }
    if (canPhrase && probe?.updateRecoveryCode)
        api.updateRecoveryCode = update('updateRecoveryCode');
    return api;
}
