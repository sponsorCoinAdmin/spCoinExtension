// File: src/security/mfaFactorsStore.ts
//
// 2026-11-14 (CI: method-duplication found enrollPasskey and readJson in BOTH the web app and the extension): the ONE implementation of where a host keeps the sign-in options and the enrolled second steps (authenticator app
// secret, passkeys). It was a copy in each app (components/wallet/lib/mfaFactors.ts and the extension's src/mfaFactors.ts). Each host now only supplies what differs: its key-value storage, its device passkey store and the
// name shown in the authenticator app. Browser storage only: nothing is sent to the Merit server; the unlock screen asks for a step when it is switched on AND set up (the password remains the vault key).
import type { SecuritySetupHost } from '../SecuritySetupScreen';
import { assertPasskey, type PasskeyRegistration } from './passkey';
import type { SignInHost, SignInOptions } from './signInOptions';
import { verifyTotp } from './totp';
import { consumeBackupCode, createBackupCodes } from './backupCodes';

const KEY = 'merit.mfaFactors.v1';
const OPTIONS_KEY = 'merit.signInOptions.v1';

export interface MfaFactors {
  totpSecret?: string;
  passkeys?: PasskeyRegistration[];
  /** 2026-12-04: SHA-256 hashes of the authenticator's unused backup codes (the codes themselves are shown once and not kept). */
  backupCodeHashes?: string[];
}

export type MfaStorage = Pick<Storage, 'getItem' | 'setItem'>;

export interface MfaFactorsHostParts {
  /** The host's synchronous key-value storage (undefined when it has none: nothing is kept). Read when used, so a host can hand it out late. */
  storage(): MfaStorage | undefined;
  /** The device's passkey store (the browser's navigator.credentials); undefined: the passkey is not offered. */
  credentials(): CredentialsContainer | undefined;
  /** The name shown in the authenticator app and the passkey list, e.g. 'Merit Wallet (Web App)'. */
  accountLabel: string;
}

export function createSecuritySetup(parts: MfaFactorsHostParts): SecuritySetupHost {
  const readJson = <T,>(key: string, fallback: T): T => {
    try {
      const raw = parts.storage()?.getItem(key);
      return raw ? ({ ...fallback, ...(JSON.parse(raw) as object) } as T) : fallback;
    } catch {
      return fallback;
    }
  };
  const readFactors = (): MfaFactors => readJson<MfaFactors>(KEY, {});
  const readOptions = (): SignInOptions => readJson<SignInOptions>(OPTIONS_KEY, { passkey: false, totp: false });
  const writeOption = (key: keyof SignInOptions, on: boolean): void => {
    parts.storage()?.setItem(OPTIONS_KEY, JSON.stringify({ ...readOptions(), [key]: on }));
  };

  const signIn: SignInHost = {
    options: readOptions,
    setOption: writeOption,
    enrolled: () => {
      const factors = readFactors();
      return { passkey: (factors.passkeys?.length ?? 0) > 0, totp: !!factors.totpSecret };
    },
    verifyTotp: async (code) => {
      const secret = readFactors().totpSecret;
      return !!secret && verifyTotp(secret, code);
    },
    passkeys: () => (readFactors().passkeys ?? []).map((p, i) => ({ credentialId: p.credentialId, name: p.name?.trim() || (p.kind === 'security-key' ? `Security key ${i + 1}` : `Passkey ${i + 1}`), addedAt: p.addedAt, kind: p.kind })),
    renamePasskey: (credentialId, name) => {
      const current = readFactors();
      const clean = name.trim().slice(0, 40);
      if (!clean) return;
      parts.storage()?.setItem(KEY, JSON.stringify({ ...current, passkeys: (current.passkeys ?? []).map((p) => (p.credentialId === credentialId ? { ...p, name: clean } : p)) }));
    },
    removePasskey: (credentialId) => {
      const current = readFactors();
      const left = (current.passkeys ?? []).filter((p) => p.credentialId !== credentialId);
      parts.storage()?.setItem(KEY, JSON.stringify({ ...current, passkeys: left }));
      if (left.length === 0) writeOption('passkey', false);
    },
    removeTotp: () => {
      const { totpSecret: _secret, backupCodeHashes: _codes, ...rest } = readFactors();
      parts.storage()?.setItem(KEY, JSON.stringify(rest));
      writeOption('totp', false);
    },
    backupCodesLeft: () => readFactors().backupCodeHashes?.length ?? 0,
    createBackupCodes: async () => {
      const made = await createBackupCodes();
      parts.storage()?.setItem(KEY, JSON.stringify({ ...readFactors(), backupCodeHashes: made.hashes }));
      return made.codes;
    },
    useBackupCode: async (code) => {
      const left = await consumeBackupCode(readFactors().backupCodeHashes ?? [], code);
      if (!left) return false;
      parts.storage()?.setItem(KEY, JSON.stringify({ ...readFactors(), backupCodeHashes: left }));
      return true;
    },
    verifyPasskey: async () => {
      const credentials = parts.credentials();
      if (!credentials) throw new Error('This device has no passkey store.');
      const registered = readFactors().passkeys ?? [];
      return assertPasskey(registered.map((p) => p.credentialId), credentials, undefined, registered.some((p) => p.kind === 'security-key'));
    },
  };

  return {
    // Setting a step up also switches it on (a passkey added at first run must be used at unlock).
    enrollTotp: async (secret) => {
      // a new authenticator starts without the old one's backup codes
      parts.storage()?.setItem(KEY, JSON.stringify({ ...readFactors(), totpSecret: secret, backupCodeHashes: [] }));
      writeOption('totp', true);
    },
    enrollPasskey: async (registration) => {
      const current = readFactors();
      parts.storage()?.setItem(KEY, JSON.stringify({ ...current, passkeys: [...(current.passkeys ?? []).filter((p) => p.credentialId !== registration.credentialId), { ...registration, addedAt: registration.addedAt ?? Date.now() }] }));
      writeOption('passkey', true);
    },
    get credentials() {
      return parts.credentials();
    },
    accountLabel: parts.accountLabel,
    signIn,
  };
}
