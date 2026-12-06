import { assertPasskey } from './passkey';
import { verifyTotp } from './totp';
import { consumeBackupCode, createBackupCodes } from './backupCodes';
const KEY = 'merit.mfaFactors.v1';
const OPTIONS_KEY = 'merit.signInOptions.v1';
export function createSecuritySetup(parts) {
    const readJson = (key, fallback) => {
        try {
            const raw = parts.storage()?.getItem(key);
            return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
        }
        catch {
            return fallback;
        }
    };
    const readFactors = () => readJson(KEY, {});
    const readOptions = () => readJson(OPTIONS_KEY, { passkey: false, totp: false });
    const writeOption = (key, on) => {
        parts.storage()?.setItem(OPTIONS_KEY, JSON.stringify({ ...readOptions(), [key]: on }));
    };
    const signIn = {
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
            if (!clean)
                return;
            parts.storage()?.setItem(KEY, JSON.stringify({ ...current, passkeys: (current.passkeys ?? []).map((p) => (p.credentialId === credentialId ? { ...p, name: clean } : p)) }));
        },
        removePasskey: (credentialId) => {
            const current = readFactors();
            const left = (current.passkeys ?? []).filter((p) => p.credentialId !== credentialId);
            parts.storage()?.setItem(KEY, JSON.stringify({ ...current, passkeys: left }));
            if (left.length === 0)
                writeOption('passkey', false);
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
            if (!left)
                return false;
            parts.storage()?.setItem(KEY, JSON.stringify({ ...readFactors(), backupCodeHashes: left }));
            return true;
        },
        verifyPasskey: async () => {
            const credentials = parts.credentials();
            if (!credentials)
                throw new Error('This device has no passkey store.');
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
