// File: src/wallet/walletSecurity.ts
//
// 2026-10-11 (docs/design/accountAuthDesign.txt section 15.7, item W1b) -- the Config tab's "Wallet Security" (reveal a private key, reveal the recovery phrase) DERIVED FROM THE WALLET, for the active account: the
// account's own backend (Wallet.vaultFor) does the reveal behind the password, and the screen offers only what that backend supports (its flags decide; a signing-only backend such as MetaMask gets no section at all).
// Replaces the hand-written WalletSecurityApi each host built (the web's route call, the extension's message calls). MetaMask: Security & privacy.
import type { WalletSecurityApi } from '../WalletSecuritySection';
import { unlockErrorText } from './walletLock';
import type { Wallet } from './wallet';

/** The API for the active account, or undefined when its backend can reveal neither the key nor the phrase (then there is nothing to show). */
export function createWalletSecurityApi(wallet: Wallet, activeAddress: string | undefined): WalletSecurityApi | undefined {
  // With no active account yet, any backend that can reveal counts: the section then shows its own 'select an account first' hint, as it always did.
  const canKey = wallet.can('revealKey', activeAddress);
  const canPhrase = wallet.can('revealPhrase', activeAddress);
  if (!canKey && !canPhrase) return undefined;
  const api: WalletSecurityApi = {
    async revealPrivateKey(password, address) {
      const vault = wallet.vaultFor(address);
      if (!vault || !wallet.can('revealKey', address)) throw new Error('This account is held by a wallet that cannot show its private key.');
      try {
        return await vault.revealPrivateKey({ kind: 'password', value: password }, address);
      } catch (error) {
        throw new Error(unlockErrorText(error));
      }
    },
  };
  if (canPhrase) {
    api.revealPhrase = async (password) => {
      const vault = activeAddress ? wallet.vaultFor(activeAddress) : undefined;
      if (!vault) throw new Error('This account is held by a wallet that has no recovery phrase to show.');
      try {
        return await vault.revealRecoveryPhrase({ kind: 'password', value: password });
      } catch (error) {
        throw new Error(unlockErrorText(error));
      }
    };
  }
  const vaultOf = () => (activeAddress ? wallet.vaultFor(activeAddress) : undefined);
  const probe = vaultOf();
  const reveal = (pick: 'revealRecoveryCode') => async (password: string) => {
    const vault = vaultOf();
    if (!vault?.[pick]) throw new Error('This wallet does not keep that item.');
    try {
      return await vault[pick]!({ kind: 'password', value: password });
    } catch (error) {
      throw new Error(unlockErrorText(error));
    }
  };
  if (canPhrase && probe?.revealRecoveryCode) api.revealRecoveryCode = reveal('revealRecoveryCode');
  const update = (pick: 'updateRecoveryCode') => async (password: string | undefined, value: string) => {
    const vault = vaultOf();
    if (!vault?.[pick]) throw new Error('This wallet cannot update that item.');
    try {
      await vault[pick]!(password === undefined ? undefined : { kind: 'password', value: password }, value);
    } catch (error) {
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
          const made = await vaultOf()!.prepareRecovery({ kind: 'password', value: password });
          return { phrase: made.recoveryPhrase, code: made.recoveryCode };
        } catch (error) {
          throw new Error(unlockErrorText(error));
        }
      },
      enable: async (password, code) => {
        try {
          await vaultOf()!.enableRecovery({ kind: 'password', value: password }, code);
        } catch (error) {
          throw new Error(unlockErrorText(error));
        }
      },
    };
  }
  // 2026-12-04: the Recovery Methods page's calls
  if (canPhrase && probe?.listRecoveryMethods && probe.addRecoveryMethod && probe.removeRecoveryMethod && probe.checkRecoveryMethod) {
    const run = async <R,>(call: () => Promise<R>): Promise<R> => {
      try {
        return await call();
      } catch (error) {
        throw new Error(unlockErrorText(error));
      }
    };
    api.methods = {
      list: async () => (await vaultOf()!.listRecoveryMethods!()),
      // 2026-12-04 (owner): no password box on the recovery pages: no credential is sent, the unlocked wallet's own key is used (a password, when given, is still checked)
      add: (password, method) => run(() => vaultOf()!.addRecoveryMethod!(password === undefined ? undefined : { kind: 'password', value: password }, method)),
      remove: (password, id) => run(() => vaultOf()!.removeRecoveryMethod!(password === undefined ? undefined : { kind: 'password', value: password }, id)),
      check: (password, method) => run(() => vaultOf()!.checkRecoveryMethod!(password === undefined ? undefined : { kind: 'password', value: password }, method)),
    };
    // 2026-12-04 (owner): the OPTIONAL recovery with two methods and no seed phrase
    if (probe.phraseFreeRecoveryMethods && probe.enablePhraseFreeRecovery && probe.disablePhraseFreeRecovery) {
      api.phraseFree = {
        methods: async () => (await vaultOf()!.phraseFreeRecoveryMethods!()),
        enable: (methods) => run(() => vaultOf()!.enablePhraseFreeRecovery!(undefined, methods as never)),
        disable: () => run(() => vaultOf()!.disablePhraseFreeRecovery!(undefined)),
      };
    }
  }
  if (canPhrase && probe?.updateRecoveryCode) api.updateRecoveryCode = update('updateRecoveryCode');
  return api;
}
