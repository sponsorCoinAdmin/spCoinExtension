// File: src/UnlockSecondStep.tsx
//
// 2026-11-13 (owner request: sign-in options): after the password is typed on the unlock screen, the check the person switched on in Config -> Security (passkey, authenticator app) is asked for here, and only when it passes does the unlock go ahead (MeritWallet then calls the host's password submit). These steps are checked on this device.
// 2026-12-05 (owner): with more than one check switched on, ANY ONE of them lets the person in, and the screen offers the others ("Use my authenticator app instead"), so one that cannot be used (a lost phone, a failed passkey) does not lock the person out. A backup code stands in for the authenticator's code.
'use client';
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { configSectionStyle, formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePlatform, withPasskeyRoom } from './platform/platform';
import { createLockoutGuard, platformLockoutStore } from './security/unlockLockout';
const muted = formKitStyle.muted;
export default function UnlockSecondStep({ steps, signIn, onPassed, onCancel }) {
    const platform = usePlatform();
    const both = !!steps.passkey && !!steps.totp;
    const [method, setMethod] = useState(steps.passkey ? 'passkey' : 'totp');
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    // 2026-12-04: a backup code stands in for the authenticator's code when the phone is lost
    const [useBackup, setUseBackup] = useState(false);
    const started = useRef(false);
    // The passkey is used as soon as this step shows: no button to press, the device asks straight away (a Try again button appears only if it was refused).
    useEffect(() => {
        if (!steps.passkey || started.current)
            return;
        started.current = true;
        void unlockWithPasskey();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    // 2026-12-05 (owner): wrong codes and unconfirmed passkeys count toward a lockout (the password has its own, in the vault)
    const guard = useMemo(() => createLockoutGuard(platformLockoutStore(platform.storage)), [platform]);
    const unlockWithPasskey = async () => {
        const waiting = guard.blocked();
        if (waiting)
            return setError(waiting);
        setBusy(true);
        setError('');
        const ok = await withPasskeyRoom(platform, () => signIn.verifyPasskey());
        setBusy(false);
        if (!ok) {
            guard.failed();
            return setError(guard.blocked() || 'The passkey was not confirmed.');
        }
        onPassed();
    };
    const checkCode = async () => {
        const waiting = guard.blocked();
        if (waiting)
            return setError(waiting);
        setBusy(true);
        setError('');
        const ok = await signIn.verifyTotp(code);
        setBusy(false);
        if (!ok) {
            guard.failed();
            return setError(guard.blocked() || 'That code did not match. Check the code in your app and try again.');
        }
        onPassed();
    };
    const checkBackup = async () => {
        const waiting = guard.blocked();
        if (waiting)
            return setError(waiting);
        setBusy(true);
        setError('');
        const ok = (await signIn.useBackupCode?.(code)) ?? false;
        setBusy(false);
        if (!ok) {
            guard.failed();
            return setError(guard.blocked() || 'That backup code did not match, or it was already used.');
        }
        onPassed();
    };
    const choose = (next) => {
        setMethod(next);
        setCode('');
        setError('');
        setUseBackup(false);
        if (next === 'passkey')
            void unlockWithPasskey();
    };
    const codeReady = useBackup ? code.replace(/[^A-Za-z0-9]/g, '').length === 8 : code.replace(/\s/g, '').length === 6;
    return (_jsxs("div", { id: "WALLET_UNLOCK_SECOND_STEP", style: formKitStyle.box('12px'), children: [method === 'passkey' && (_jsxs(_Fragment, { children: [_jsx("p", { style: muted, children: error ? 'Your passkey was not confirmed.' : 'Confirm with your passkey on this device…' }), !busy && error && _jsx("button", { type: "button", id: "WALLET_UNLOCK_PASSKEY", style: formKitStyle.primary, onClick: () => void unlockWithPasskey(), children: "Try again" })] })), method === 'totp' && (_jsxs(_Fragment, { children: [_jsx("p", { style: formKitStyle.heading, children: "One more step" }), _jsx("p", { style: muted, children: useBackup ? 'Type one of your backup codes. Each works once.' : 'Type the 6 digit code from your authenticator app.' }), _jsx("input", { id: "WALLET_UNLOCK_TOTP_CODE", inputMode: useBackup ? 'text' : 'numeric', autoComplete: "one-time-code", maxLength: useBackup ? 32 : 12, placeholder: useBackup ? 'Backup code' : '6 digit code', value: code, onChange: (e) => setCode(e.target.value), style: formKitStyle.input }), _jsx("button", { type: "button", id: "WALLET_UNLOCK_TOTP", disabled: busy || !codeReady, style: formKitStyle.primaryDim(busy || !codeReady), onClick: () => void (useBackup ? checkBackup() : checkCode()), children: busy ? 'Checking…' : 'Unlock' }), signIn.useBackupCode && _jsx("a", { href: "#", id: "WALLET_UNLOCK_BACKUP_TOGGLE", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); setUseBackup((v) => !v); setCode(''); setError(''); }, children: useBackup ? 'Use the authenticator code instead' : 'Use a backup code instead' })] })), both && !busy && method === 'passkey' && _jsx("a", { href: "#", id: "WALLET_UNLOCK_USE_TOTP", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); choose('totp'); }, children: "Use my authenticator app instead" }), both && !busy && method === 'totp' && _jsx("a", { href: "#", id: "WALLET_UNLOCK_USE_PASSKEY", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); choose('passkey'); }, children: "Use my passkey instead" }), error && method === 'totp' && _jsx("p", { style: formKitStyle.error, children: error }), _jsx("button", { type: "button", id: "WALLET_UNLOCK_CANCEL", style: formKitStyle.ghost, onClick: onCancel, children: "Back" })] }));
}
