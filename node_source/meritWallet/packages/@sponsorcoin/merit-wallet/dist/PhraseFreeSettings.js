// File: src/PhraseFreeSettings.tsx
//
// 2026-12-04 (owner: "an alternate way to open the vault if the seed phrase and password are lost"; docs/design/vaultRecoveryDesign.txt section 11): the section of Seed Phrase Recovery Settings that turns the OPTIONAL phrase-free recovery on and off.
// On: TWO of the wallet's extra methods, together and with no seed phrase, can recover the wallet. Off by default. Turning it on asks for the two methods' secrets once (they are checked and locked together); replacing or removing either one switches it off again.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { configSectionStyle, formKitStyle, statusCheckBox } from '@sponsorcoin/spcoin-common/styles';
import { useEffect, useMemo, useState } from 'react';
import { usePlatform, withPasskeyRoom } from './platform/platform';
import { derivePrfSecret, passkeysSupported } from './security/passkey';
import { parseRecoveryKey } from './security/recoveryFile';
import QuestionsInputs from './QuestionsInputs';
import { loadQuestionKit } from './security/personalQuestions';
const TITLES = {
    'recovery-code': 'One-time recovery code',
    'recovery-file': 'Recovery file or paper key',
    'passkey-prf': 'Recovery passkey',
    'personal-questions': 'Personal questions',
};
const nameOf = (m) => (m.type === 'passkey-prf' && m.id !== 'passkey' ? 'Recovery passkey 2' : TITLES[m.type] ?? m.type);
const ELIGIBLE = Object.keys(TITLES);
export default function PhraseFreeSettings({ api, credentials }) {
    const platform = usePlatform();
    const questionKit = useMemo(() => loadQuestionKit(platform.storage), [platform]);
    const [available, setAvailable] = useState([]);
    const [pair, setPair] = useState([]);
    const [chosen, setChosen] = useState([]);
    const [secrets, setSecrets] = useState({});
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const reload = () => {
        void api.methods?.list().then((list) => setAvailable(list.filter((m) => ELIGIBLE.includes(m.type)))).catch(() => undefined);
        void api.phraseFree?.methods().then(setPair).catch(() => undefined);
    };
    useEffect(reload, []);
    const on = pair.length === 2;
    const setSecret = (id, value) => setSecrets((previous) => ({ ...previous, [id]: value }));
    const toggle = (id, checked) => setChosen((previous) => (checked ? [...previous, id].slice(-2) : previous.filter((x) => x !== id)));
    const ready = chosen.length === 2 && chosen.every((id) => (secrets[id] ?? '').trim());
    const readFromDevice = async (id) => {
        setMessage('');
        try {
            setSecret(id, await withPasskeyRoom(platform, () => derivePrfSecret(credentials)));
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'The passkey could not be used.');
        }
    };
    const turnOn = async () => {
        setBusy(true);
        setMessage('');
        try {
            await api.phraseFree.enable(chosen.map((id) => {
                const method = available.find((m) => m.id === id);
                const raw = secrets[id];
                return { id, type: method.type, secret: method.type === 'recovery-file' ? (parseRecoveryKey(raw) ?? raw) : raw };
            }));
            setChosen([]);
            setSecrets({});
            setMessage('Turned on. Keep both methods safe: together they can open your wallet without the seed phrase.');
            reload();
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'That did not work.');
        }
        finally {
            setBusy(false);
        }
    };
    const turnOff = async () => {
        setBusy(true);
        setMessage('');
        try {
            await api.phraseFree.disable();
            setMessage('Turned off.');
            reload();
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'That did not work.');
        }
        finally {
            setBusy(false);
        }
    };
    const button = (id, text, onClick, off = false) => _jsx("button", { type: "button", id: id, disabled: off, style: formKitStyle.primaryDim(off), onClick: onClick, children: text });
    return (_jsxs("div", { id: "WALLET_PHRASE_FREE_SETTINGS", style: configSectionStyle.revealGroup, children: [_jsx("span", { style: configSectionStyle.revealGroupTitle, children: "Recover without the seed phrase" }), _jsx("span", { style: configSectionStyle.hint, children: "Optional, and off by default. If the password AND the seed phrase are both lost, TWO of your other methods together can still recover the wallet. It is weaker than the phrase route: anyone who gets both of those methods could open your wallet." }), on ? (_jsxs(_Fragment, { children: [_jsxs("p", { id: "WALLET_PHRASE_FREE_ON", style: formKitStyle.muted, children: ["On: ", pair.map(nameOf).join(' + '), ". Replacing or removing either one switches it off."] }), button('WALLET_PHRASE_FREE_OFF', 'Turn off', () => void turnOff(), busy)] })) : available.length < 2 ? (_jsx("p", { style: formKitStyle.muted, children: "Set up two of these first: one-time recovery code, recovery file or paper key, recovery passkey, personal questions." })) : (_jsxs(_Fragment, { children: [_jsx("p", { style: formKitStyle.muted, children: "Choose two methods and give each one now. They are checked, then locked together." }), available.map((method) => (_jsxs("div", { children: [_jsxs("label", { style: configSectionStyle.accessRequiredRow, children: [_jsx("input", { type: "checkbox", id: `WALLET_PHRASE_FREE_PICK_${method.id}`, checked: chosen.includes(method.id), onChange: (event) => toggle(method.id, event.target.checked), style: statusCheckBox(chosen.includes(method.id)) }), nameOf(method)] }), chosen.includes(method.id) && (method.type === 'personal-questions' ? (_jsx(QuestionsInputs, { kit: questionKit, onKey: (key) => setSecret(method.id, key) })) : method.type === 'passkey-prf' ? (credentials && passkeysSupported(credentials)
                                ? _jsx("div", { children: button(`WALLET_PHRASE_FREE_USE_${method.id}`, secrets[method.id] ? 'Passkey confirmed' : method.id === 'passkey' ? 'Use my passkey' : 'Use my second passkey', () => void readFromDevice(method.id), !!secrets[method.id]) })
                                : _jsx("p", { style: formKitStyle.muted, children: "A passkey is not available in this browser." })) : (_jsx("input", { id: `WALLET_PHRASE_FREE_SECRET_${method.id}`, autoComplete: "off", placeholder: method.type === 'recovery-code' ? 'Type the one-time recovery code' : 'Paste the recovery key', value: secrets[method.id] ?? '', onChange: (event) => setSecret(method.id, event.target.value), style: formKitStyle.input })))] }, method.id))), button('WALLET_PHRASE_FREE_ON_BUTTON', busy ? 'Turning on...' : 'Turn on', () => void turnOn(), !ready || busy)] })), message && _jsx("p", { id: "WALLET_PHRASE_FREE_MESSAGE", style: formKitStyle.muted, children: message })] }));
}
