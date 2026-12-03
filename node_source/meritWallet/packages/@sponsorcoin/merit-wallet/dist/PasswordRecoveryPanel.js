'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import PasswordField from './PasswordField';
import { useEffect, useMemo, useState } from 'react';
import { isValidMnemonic, normalizeMnemonic, firstAddressOfMnemonic } from './vault/walletAccounts';
import { MIN_WALLET_PASSWORD_LENGTH } from './session/walletSession';
import { meritDebug } from './debug/debugStore';
export default function PasswordRecoveryPanel({ recover, availableMethods = [], recoverLegacy, onCancel, onRecovered }) {
    const [phrase, setPhrase] = useState('');
    const [recoveryCode, setRecoveryCode] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [acknowledged, setAcknowledged] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [mode, setMode] = useState('whole-vault');
    const wholeVaultAvailable = availableMethods.some((method) => method.id === 'phrase' && method.type === 'phrase')
        && availableMethods.some((method) => method.id === 'recovery-code' && method.type === 'recovery-code');
    useEffect(() => {
        meritDebug.log('passwordRecovery', `form opened; wholeVaultAvailable=${wholeVaultAvailable}; methods=${availableMethods.map(({ type }) => type).join(',') || 'none'}`);
    }, [wholeVaultAvailable, availableMethods]);
    const normalized = useMemo(() => normalizeMnemonic(phrase), [phrase]);
    const [validPhrase, setValidPhrase] = useState(false);
    useEffect(() => {
        let current = true;
        setValidPhrase(false);
        void isValidMnemonic(normalized).then((valid) => { if (current)
            setValidPhrase(valid); });
        return () => { current = false; };
    }, [normalized]);
    const address = useMemo(() => {
        if (!normalized || !validPhrase)
            return '';
        try {
            return firstAddressOfMnemonic(normalized);
        }
        catch {
            return '';
        }
    }, [normalized, validPhrase]);
    const card = { padding: 12, borderRadius: 8, border: '1px solid #475569', background: '#111827' };
    const label = { display: 'block', fontSize: 14, fontWeight: 600 };
    const detail = { margin: '4px 0 0', color: '#a8b2c5', fontSize: 12, lineHeight: 1.45 };
    const input = { width: '100%', boxSizing: 'border-box', padding: 12, borderRadius: 8, border: '1px solid #475569', background: '#111827', color: '#e2e8f0', font: 'inherit' };
    const submit = (event) => {
        event.preventDefault();
        const missing = [];
        if (!address)
            missing.push('valid-recovery-phrase');
        if (password.length < MIN_WALLET_PASSWORD_LENGTH)
            missing.push('new-password-too-short');
        if (password !== confirm)
            missing.push('password-confirmation-mismatch');
        if (!acknowledged)
            missing.push('address-confirmation-required');
        if (mode === 'whole-vault' && !wholeVaultAvailable)
            missing.push('whole-vault-recovery-not-enrolled');
        if (mode === 'whole-vault' && !recoveryCode.trim())
            missing.push('recovery-code-required');
        if (mode === 'phrase-only' && !recoverLegacy)
            missing.push('legacy-rebuild-unavailable');
        if (busy)
            missing.push('recovery-already-in-progress');
        if (missing.length) {
            meritDebug.log('passwordRecovery', `submit blocked; mode=${mode}; reasons=${missing.join(',')}`);
            return;
        }
        setBusy(true);
        setError('');
        meritDebug.log('passwordRecovery', `submit started; mode=${mode}; methodTypes=${mode === 'whole-vault' ? 'phrase,recovery-code' : 'phrase'}`);
        const operation = Promise.resolve().then(() => mode === 'whole-vault'
            ? recover([
                { id: 'phrase', type: 'phrase', secret: normalized },
                { id: 'recovery-code', type: 'recovery-code', secret: recoveryCode },
            ], password)
            : recoverLegacy(normalized, password));
        void operation.then(() => {
            meritDebug.log('passwordRecovery', `submit succeeded; mode=${mode}`);
            onRecovered();
        }).catch((cause) => {
            const message = cause instanceof Error ? cause.message : 'Wallet recovery failed.';
            const safeMessage = message.replace(/\b[0-9A-F]{64}\b/gi, '[redacted]').replace(/(?:\b[a-z]+\s+){11,23}[a-z]+/gi, '[redacted phrase]');
            meritDebug.log('passwordRecovery', `submit failed; mode=${mode}; error=${safeMessage}`);
            setError(message);
        }).finally(() => setBusy(false));
    };
    return _jsxs("form", { id: "WALLET_PASSWORD_RECOVERY", onSubmit: submit, style: { display: 'flex', flexDirection: 'column', gap: 12, padding: 20, color: '#e2e8f0', background: '#0b1020', minHeight: '100%', boxSizing: 'border-box' }, children: [_jsx("p", { style: { fontSize: 20, fontWeight: 700, margin: '0 0 4px' }, children: "Recover wallet access" }), _jsx("p", { style: { fontSize: 13, lineHeight: 1.5, color: '#a8b2c5', margin: 0 }, children: "Choose the recovery path for this wallet." }), wholeVaultAvailable ? _jsxs("button", { type: "button", "aria-pressed": mode === 'whole-vault', onClick: () => { setMode('whole-vault'); setAcknowledged(false); }, style: { ...card, textAlign: 'left', color: 'inherit', font: 'inherit', borderColor: mode === 'whole-vault' ? '#8095dc' : '#475569', cursor: 'pointer' }, children: [_jsxs("span", { style: { ...label, display: 'flex', justifyContent: 'space-between', gap: 8 }, children: ["Secret Recovery Phrase + recovery code ", _jsx("span", { style: { color: '#86efac', fontSize: 12, fontWeight: 400 }, children: "Whole-vault recovery" })] }), _jsx("span", { style: { ...detail, display: 'block' }, children: "Both methods are required. This changes the password while preserving the existing encrypted vault, including imported accounts and settings." })] }) : _jsxs("div", { style: card, children: [_jsxs("span", { style: { ...label, display: 'flex', justifyContent: 'space-between', gap: 8 }, children: ["Whole-vault recovery ", _jsx("span", { style: { color: '#fbbf24', fontSize: 12, fontWeight: 400 }, children: "Not set up" })] }), _jsx("p", { style: detail, children: "This wallet has no enrolled recovery shares. Phrase-only recovery rebuilds the wallet and may omit imported accounts and settings." })] }), _jsxs("div", { style: card, children: [_jsxs("span", { style: { ...label, display: 'flex', justifyContent: 'space-between', gap: 8 }, children: ["Email ", _jsx("span", { style: { color: '#fbbf24', fontSize: 12, fontWeight: 400 }, children: "Not available" })] }), _jsx("p", { style: detail, children: "The optional email is stored locally. This app does not send recovery emails." })] }), _jsxs("div", { style: card, children: [_jsxs("span", { style: { ...label, display: 'flex', justifyContent: 'space-between', gap: 8 }, children: ["Passkey or authenticator app ", _jsx("span", { style: { color: '#fbbf24', fontSize: 12, fontWeight: 400 }, children: "Sign-in check" })] }), _jsx("p", { style: detail, children: "These are not yet enrolled as vault-recovery methods." })] }), _jsxs(_Fragment, { children: [_jsx("p", { style: { fontSize: 13, lineHeight: 1.5, color: '#a8b2c5', margin: '4px 0 0' }, children: "Enter both methods saved during wallet setup. Check the derived address against one you recognize." }), _jsx("textarea", { "aria-label": "Secret Recovery Phrase", autoComplete: "off", placeholder: "Secret Recovery Phrase", value: phrase, onChange: (event) => setPhrase(event.target.value), rows: 3, style: { ...input, resize: 'vertical' } })] }), mode === 'whole-vault' && wholeVaultAvailable ? _jsx("input", { "aria-label": "One-time recovery code", autoComplete: "off", placeholder: "One-time recovery code", value: recoveryCode, onChange: (event) => setRecoveryCode(event.target.value), style: input }) : null, recoverLegacy ? _jsxs("button", { type: "button", onClick: () => { setMode((current) => current === 'whole-vault' ? 'phrase-only' : 'whole-vault'); setAcknowledged(false); }, "aria-pressed": mode === 'phrase-only', style: { ...card, textAlign: 'left', color: 'inherit', font: 'inherit', borderColor: mode === 'phrase-only' ? '#fbbf24' : '#475569', cursor: 'pointer' }, children: [_jsxs("span", { style: { ...label, display: 'flex', justifyContent: 'space-between', gap: 8 }, children: ["Secret Recovery Phrase only ", _jsx("span", { style: { color: '#fbbf24', fontSize: 12, fontWeight: 400 }, children: "Legacy rebuild" })] }), _jsx("span", { style: { ...detail, display: 'block' }, children: "This replaces the vault and can lose imported accounts and wallet settings." })] }) : null, mode === 'phrase-only' ? _jsx("p", { style: { fontSize: 13, lineHeight: 1.5, color: '#fbbf24', margin: 0 }, children: "This rebuilds the wallet from the phrase. It cannot restore imported private keys or all settings. Use only when you cannot access the original vault." }) : null, address ? _jsxs("p", { style: { fontSize: 12, overflowWrap: 'anywhere', margin: 0 }, children: ["First account: ", address] }) : phrase.trim() ? _jsx("p", { style: { color: '#fca5a5', fontSize: 12, margin: 0 }, children: "That recovery phrase is not valid." }) : null, _jsx(PasswordField, { autoComplete: "new-password", ariaLabel: "New password", placeholder: "New password", value: password, onChange: setPassword, style: input }), _jsx(PasswordField, { autoComplete: "new-password", ariaLabel: "Confirm new password", placeholder: "Confirm new password", value: confirm, onChange: setConfirm, style: input }), password && password.length < MIN_WALLET_PASSWORD_LENGTH ? _jsxs("p", { style: { color: '#fca5a5', fontSize: 12, margin: 0 }, children: ["Password must be at least ", MIN_WALLET_PASSWORD_LENGTH, " characters."] }) : null, confirm && password !== confirm ? _jsx("p", { style: { color: '#fca5a5', fontSize: 12, margin: 0 }, children: "Passwords do not match." }) : null, _jsxs("label", { style: { display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12, lineHeight: 1.5 }, children: [_jsx("input", { type: "checkbox", checked: acknowledged, onChange: (event) => setAcknowledged(event.target.checked), style: { marginTop: 3 } }), mode === 'whole-vault' ? 'I checked the address and understand both enrolled recovery methods are required.' : 'I understand this rebuild may not restore imported accounts or wallet settings.'] }), error ? _jsx("p", { role: "alert", style: { color: '#fca5a5', fontSize: 13, margin: 0 }, children: error }) : null, _jsx("button", { type: "submit", disabled: busy || !address || password.length < MIN_WALLET_PASSWORD_LENGTH || password !== confirm || !acknowledged || (mode === 'whole-vault' && (!wholeVaultAvailable || !recoveryCode.trim())) || (mode === 'phrase-only' && !recoverLegacy), style: { padding: 13, border: 0, borderRadius: 8, color: '#fff', background: '#405493', font: 'inherit', fontWeight: 700, cursor: 'pointer', opacity: busy || !address || password.length < MIN_WALLET_PASSWORD_LENGTH || password !== confirm || !acknowledged || (mode === 'whole-vault' && !wholeVaultAvailable) ? 0.55 : 1 }, children: busy ? 'Recovering...' : mode === 'whole-vault' ? 'Recover existing vault' : 'Rebuild from phrase' }), _jsx("button", { type: "button", onClick: onCancel, disabled: busy, style: { padding: 10, border: 0, background: 'transparent', color: '#a8b2c5', font: 'inherit', cursor: 'pointer' }, children: "Back to login" })] });
}
