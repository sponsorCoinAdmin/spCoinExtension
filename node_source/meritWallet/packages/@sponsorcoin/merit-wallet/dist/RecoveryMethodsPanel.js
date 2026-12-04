// File: src/RecoveryMethodsPanel.tsx
//
// 2026-12-04 (docs/design/vaultRecoveryDesign.txt R5 to R8, R11, R13): the Recovery Methods page: every way to recover this wallet besides the Secret Recovery Phrase, which is ALWAYS required. Any ONE of the methods listed here, together with the phrase, recovers the
// wallet. Each can be tested, removed (never the last one) and added: a recovery file or paper key and a passkey (PRF).
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { configSectionStyle, formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { useEffect, useState } from 'react';
import PasswordPromptDialog from './PasswordPromptDialog';
import { usePlatform } from './platform/platform';
import { createRecoveryKeyText } from './vault/vaultCrypto';
import { groupRecoveryKey, parseRecoveryKey } from './security/recoveryFile';
import { passkeysSupported, registerPrfPasskey, derivePrfSecret } from './security/passkey';
import { qrModules } from './security/qr';
import { SECRET_SHOWN_MAX_MS, useSecretClearing } from './security/secretClearing';
const TITLES = {
    'recovery-code': 'One-time recovery code',
    'recovery-file': 'Recovery file or paper key',
    'passkey-prf': 'Passkey',
};
const KEY_KINDS = ['recovery-file'];
const isKeyKind = (type) => KEY_KINDS.includes(type);
function KeyQr({ text }) {
    const modules = qrModules(text);
    const quiet = 4;
    const total = modules.length + quiet * 2;
    let path = '';
    modules.forEach((row, y) => row.forEach((dark, x) => { if (dark)
        path += `M${x + quiet} ${y + quiet}h1v1h-1z`; }));
    return (_jsx("svg", { role: "img", "aria-label": "QR code of the recovery key", viewBox: `0 0 ${total} ${total}`, shapeRendering: "crispEdges", style: configSectionStyle.qrImage, children: _jsx("path", { d: path, fill: configSectionStyle.qrInk }) }));
}
export default function RecoveryMethodsPanel({ api, credentials, accountLabel = 'Merit Wallet' }) {
    const platform = usePlatform();
    const [methods, setMethods] = useState([]);
    const [testKey, setTestKey] = useState('');
    const [label, setLabel] = useState('');
    const [ask, setAsk] = useState(null);
    const [shown, setShown] = useState(null);
    const [message, setMessage] = useState('');
    // no Done button: the key leaves the screen when the page is hidden or after a minute
    useSecretClearing(!!shown, () => setShown(null), SECRET_SHOWN_MAX_MS);
    const reload = () => { void api.list().then(setMethods).catch(() => undefined); };
    useEffect(reload, []);
    const extra = methods.filter((m) => m.id !== 'phrase');
    const nextId = (prefix) => { let n = 1; while (methods.some((m) => m.id === `${prefix}-${n}`))
        n++; return `${prefix}-${n}`; };
    const prfOk = !!credentials && passkeysSupported(credentials);
    const finish = (text) => { setMessage(text); setTestKey(''); setLabel(''); reload(); };
    const addKey = (type, name) => {
        const key = createRecoveryKeyText();
        setAsk({ title: 'Add recovery method', run: async (password) => {
                await api.add(password, { id: nextId('file'), type, secret: key });
                setShown({ key, kind: type, label: name });
                finish('');
            } });
    };
    const addPasskey = async () => {
        setMessage('');
        try {
            const made = await registerPrfPasskey({ id: accountLabel, name: `${accountLabel} recovery` }, credentials);
            setAsk({ title: 'Add passkey recovery', run: async (password) => {
                    await api.add(password, { id: 'passkey', type: 'passkey-prf', secret: made.secret });
                    finish('Passkey added as a recovery method.');
                } });
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'The passkey could not be added.');
        }
    };
    const test = (m) => {
        const secretFor = async () => {
            if (m.type === 'passkey-prf')
                return derivePrfSecret(credentials);
            throw new Error('Paste the key below to test it.');
        };
        void (async () => {
            setMessage('');
            try {
                let secret;
                if (m.type === 'passkey-prf')
                    secret = await secretFor();
                else
                    secret = parseRecoveryKey(testKey) ?? testKey;
                if (!secret.trim())
                    return setMessage('Type or paste the key in the box first, then press Test.');
                setAsk({ title: 'Test recovery method', run: async (password) => {
                        const ok = await api.check(password, { id: m.id, type: m.type, secret });
                        setMessage(ok ? `${TITLES[m.type] ?? m.type}: works.` : `${TITLES[m.type] ?? m.type}: that does not open it.`);
                        setAsk(null);
                    } });
            }
            catch (error) {
                setMessage(error instanceof Error ? error.message : 'The test could not run.');
            }
        })();
    };
    const remove = (m) => {
        if (platform.confirm && !platform.confirm(`Remove "${TITLES[m.type] ?? m.type}"? It will no longer recover this wallet.`))
            return;
        setAsk({ title: 'Remove recovery method', run: async (password) => {
                await api.remove(password, m.id);
                finish(`${TITLES[m.type] ?? m.type} removed.`);
            } });
    };
    const button = (id, text, onClick, off = false) => _jsx("button", { type: "button", id: id, disabled: off, style: formKitStyle.primaryDim(off), onClick: onClick, children: text });
    return (_jsxs("div", { id: "WALLET_RECOVERY_METHODS", style: configSectionStyle.securityColumn, children: [ask && _jsx(PasswordPromptDialog, { title: ask.title, message: "Enter your wallet password to continue.", confirmLabel: "Continue", onClose: () => setAsk(null), onConfirm: async (password) => { await ask.run(password); setAsk(null); } }), _jsx("p", { style: formKitStyle.heading, children: "Recovery Methods" }), _jsx("p", { style: formKitStyle.muted, children: "Your Secret Recovery Phrase is always needed to recover this wallet. Together with any ONE method below it recovers the wallet if you forget the password. Keep each method apart from the phrase." }), shown && (_jsxs("div", { id: "WALLET_RECOVERY_KEY_SHOWN", style: formKitStyle.box(0), children: [_jsx("p", { style: formKitStyle.heading, children: shown.label || TITLES[shown.kind] }), _jsx("p", { style: formKitStyle.muted, children: "Copy this key now. It is shown only once and cannot recover the wallet without your phrase." }), _jsxs("div", { style: configSectionStyle.qrBox, children: [_jsx(KeyQr, { text: shown.key }), _jsx("p", { id: "WALLET_RECOVERY_KEY_TEXT", style: configSectionStyle.totpKeyText, children: groupRecoveryKey(shown.key) })] }), _jsx("div", { style: configSectionStyle.totpActionRow, children: _jsx("div", { style: configSectionStyle.totpActionCell, children: button('WALLET_RECOVERY_KEY_COPY', 'Copy key', () => void platform.copyText(shown.key).catch(() => undefined)) }) })] })), _jsx("p", { style: formKitStyle.heading, children: "Your methods" }), extra.length === 0 && _jsx("p", { style: formKitStyle.muted, children: "None yet besides the phrase." }), extra.map((m) => (_jsxs("div", { id: `WALLET_RECOVERY_METHOD_${m.id}`, style: configSectionStyle.passkeyRow, children: [_jsx("span", { style: configSectionStyle.passkeyName, children: TITLES[m.type] ?? m.type }), _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); test(m); }, children: "Test" }), _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); remove(m); }, children: "Remove" })] }, m.id))), extra.length > 0 && _jsx("input", { id: "WALLET_RECOVERY_TEST_INPUT", autoComplete: "off", placeholder: "To test a key, paste it here", value: testKey, onChange: (e) => setTestKey(e.target.value), style: formKitStyle.input }), _jsx("p", { style: formKitStyle.heading, children: "Add a method" }), _jsxs("div", { style: configSectionStyle.manageGroup, children: [button('WALLET_ADD_FILE', 'Recovery file or paper key', () => addKey('recovery-file', 'Recovery file')), button('WALLET_ADD_PASSKEY', prfOk ? 'Passkey (fingerprint or face)' : 'Passkey (not available in this browser)', () => void addPasskey(), !prfOk)] }), message && _jsx("p", { id: "WALLET_RECOVERY_METHODS_MESSAGE", style: formKitStyle.muted, children: message })] }));
}
