// File: src/PhraseFreeRecovery.tsx
//
// 2026-12-04 (owner: "an alternate way to open the vault if the seed phrase and password are lost"; docs/design/vaultRecoveryDesign.txt section 11): the recovery screen for the OPTIONAL phrase-free route. The wallet turned it on with TWO of its extra methods, and those two together, with no seed phrase,
// recover the vault. Each method asks for what it needs (a typed code, a pasted or chosen key, or a passkey tap); then a new password is set and the wallet unlocks.
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { passwordRecoveryStyle } from '@sponsorcoin/spcoin-common/styles';
import { useMemo, useState } from 'react';
import PasswordField from './PasswordField';
import QuestionsInputs from './QuestionsInputs';
import { usePlatform } from './platform/platform';
import { loadQuestionKit } from './security/personalQuestions';
import { MIN_WALLET_PASSWORD_LENGTH } from './session/walletSession';
const LABELS = {
    'recovery-code': { title: 'One-time recovery code', placeholder: 'One-time recovery code', typed: true, device: false },
    'recovery-file': { title: 'Recovery file or paper key', placeholder: 'Recovery key (64 characters), or choose the file', typed: false, device: false },
    'passkey-prf': { title: 'Recovery passkey', placeholder: 'Press Use my passkey and confirm on your device', typed: false, device: true },
    'personal-questions': { title: 'Personal questions', placeholder: '', typed: true, device: false },
};
export default function PhraseFreeRecovery({ methods, recover, secretProviders, onBack, onRecovered }) {
    const platform = usePlatform();
    const questionKit = useMemo(() => loadQuestionKit(platform.storage), [platform]);
    const [secrets, setSecrets] = useState({});
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [acknowledged, setAcknowledged] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const setSecret = (id, value) => setSecrets((previous) => ({ ...previous, [id]: value }));
    const readFromDevice = async (method) => {
        setError('');
        try {
            const provider = secretProviders?.[method.type];
            if (!provider)
                throw new Error('This device cannot get that key.');
            setSecret(method.id, await provider(method.id));
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : 'The key could not be fetched.');
        }
    };
    const readKeyFile = (method, file) => {
        if (!file)
            return;
        void file.text().then((text) => {
            const found = /[0-9a-f]{64}/i.exec(text);
            if (found)
                setSecret(method.id, found[0]);
            else
                setError('That file does not hold a recovery key.');
        });
    };
    const haveBoth = methods.length === 2 && methods.every((m) => (secrets[m.id] ?? '').trim());
    const ready = haveBoth && password.length >= MIN_WALLET_PASSWORD_LENGTH && password === confirm && acknowledged && !busy;
    const submit = (event) => {
        event.preventDefault();
        if (!ready)
            return;
        setBusy(true);
        setError('');
        void recover(methods.map((m) => ({ id: m.id, type: m.type, secret: secrets[m.id] })), password)
            .then(() => onRecovered())
            .catch((cause) => setError(cause instanceof Error ? cause.message : 'Wallet recovery failed.'))
            .finally(() => setBusy(false));
    };
    return (_jsxs("form", { id: "WALLET_PHRASE_FREE_RECOVERY", onSubmit: submit, style: passwordRecoveryStyle.form, children: [_jsx("p", { style: passwordRecoveryStyle.title, children: "Recover without the seed phrase" }), _jsx("p", { style: passwordRecoveryStyle.intro, children: "You turned this on for your wallet. It needs BOTH of these methods together. One alone cannot open the wallet." }), methods.map((method) => {
                const label = LABELS[method.type] ?? { title: 'Recovery method', placeholder: 'Recovery secret', typed: false, device: false };
                return (_jsxs("div", { style: passwordRecoveryStyle.card, children: [_jsx("span", { style: passwordRecoveryStyle.labelRow, children: method.type === 'passkey-prf' && method.id !== 'passkey' ? `${label.title} 2` : label.title }), method.type === 'personal-questions' ? _jsx(QuestionsInputs, { kit: questionKit, onKey: (key) => setSecret(method.id, key) }) : _jsx("input", { "aria-label": label.title, autoComplete: "off", placeholder: label.placeholder, value: secrets[method.id] ?? '', onChange: (event) => setSecret(method.id, event.target.value), readOnly: label.device, style: passwordRecoveryStyle.input }), label.device ? _jsx("button", { type: "button", id: `WALLET_PHRASE_FREE_GET_${method.id}`, onClick: () => void readFromDevice(method), style: passwordRecoveryStyle.link, children: "Use my passkey" }) : null, !label.typed && !label.device ? _jsx("input", { type: "file", "aria-label": "Recovery key file", accept: ".txt,.json,text/plain,application/json", onChange: (event) => readKeyFile(method, event.target.files?.[0]), style: passwordRecoveryStyle.input }) : null] }, method.id));
            }), _jsx(PasswordField, { autoComplete: "new-password", ariaLabel: "New password", placeholder: "New password", value: password, onChange: setPassword, style: passwordRecoveryStyle.input }), _jsx(PasswordField, { autoComplete: "new-password", ariaLabel: "Confirm new password", placeholder: "Confirm new password", value: confirm, onChange: setConfirm, style: passwordRecoveryStyle.input }), password && password.length < MIN_WALLET_PASSWORD_LENGTH ? _jsxs("p", { style: passwordRecoveryStyle.problem, children: ["Password must be at least ", MIN_WALLET_PASSWORD_LENGTH, " characters."] }) : null, confirm && password !== confirm ? _jsx("p", { style: passwordRecoveryStyle.problem, children: "Passwords do not match." }) : null, _jsxs("label", { style: passwordRecoveryStyle.ackRow, children: [_jsx("input", { type: "checkbox", checked: acknowledged, onChange: (event) => setAcknowledged(event.target.checked), style: passwordRecoveryStyle.ackBox }), "I understand this recovers the existing wallet with a new password, without my seed phrase."] }), error ? _jsx("p", { role: "alert", style: passwordRecoveryStyle.alert, children: error }) : null, _jsx("button", { type: "submit", disabled: !ready, style: passwordRecoveryStyle.submit(!ready), children: busy ? 'Recovering...' : 'Recover the wallet' }), _jsx("button", { type: "button", onClick: onBack, disabled: busy, style: passwordRecoveryStyle.cancel, children: "Back" })] }));
}
