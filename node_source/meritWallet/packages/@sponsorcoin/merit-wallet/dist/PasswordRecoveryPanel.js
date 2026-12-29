'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { passwordRecoveryStyle } from '@sponsorcoin/spcoin-common/styles';
import PasswordField from './PasswordField';
import { useEffect, useMemo, useState } from 'react';
import { usePlatform } from './platform/platform';
import { loadQuestionKit } from './security/personalQuestions';
import QuestionsInputs from './QuestionsInputs';
import { isValidMnemonic, normalizeMnemonic, firstAddressOfMnemonic } from './vault/walletAccounts';
import { MIN_WALLET_PASSWORD_LENGTH } from './session/walletSession';
import { meritDebug } from './debug/debugStore';
import PhraseFreeRecovery from './PhraseFreeRecovery';
import { readRecoveryOff } from './security/recoveryOff';
/** What a recovery method asks the person for (2026-12-04, docs/design/vaultRecoveryDesign.txt): a typed secret, a key (pasted or from the recovery file), or a device action that returns the key. */
const METHOD_LABELS = {
    'recovery-code': { title: 'One-time recovery code', placeholder: 'One-time recovery code', key: false, device: false },
    'recovery-file': { title: 'Recovery file or paper key', placeholder: 'Recovery key (64 characters), or choose the file', key: true, device: false },
    'personal-questions': { title: 'Personal questions', placeholder: '', key: false, device: false },
    'passkey-prf': { title: 'Passkey (fingerprint or face)', placeholder: 'Press Get key and confirm with your passkey', key: true, device: true },
};
/** 2026-12-28 (owner: "add these recovery options to the recovery wallet page"): every option is listed: green when this wallet has it, red with where to set it up when it does not. */
const SETUP_PAGES = [['recovery-code', 'One-Time Recovery Code'], ['recovery-file', 'Recovery File or Paper Key'], ['personal-questions', 'Personal Questions'], ['passkey-prf', 'Recovery Passkey']];
/** 2026-12-05 (owner): each step is a dropdown. Its title is red until the step is filled in (and checked, where it can be), then green. */
function StepDropdown({ id, n, title, ok, saved, open, onToggle, children }) {
    return _jsxs("div", { id: id, style: passwordRecoveryStyle.stepBox, children: [_jsxs("button", { type: "button", "aria-expanded": open, style: passwordRecoveryStyle.stepHead(open), onClick: onToggle, children: [_jsx("span", { style: passwordRecoveryStyle.stepIcon(ok || !!saved), "aria-hidden": "true", children: ok ? '✓' : n }), _jsx("span", { style: passwordRecoveryStyle.stepName, children: title }), _jsx("span", { style: passwordRecoveryStyle.stepChevron(open), "aria-hidden": "true", children: '▼' })] }), _jsx("div", { style: passwordRecoveryStyle.stepBody(open), children: children })] });
}
/** 2026-12-05 (owner): the two ways back in are two sections, like the Config sections: Recover wallet (keeps everything) and Rebuild wallet (phrase only). */
function SectionDropdown({ id, icon, title, open, onToggle, children }) {
    return _jsxs("div", { id: id, style: passwordRecoveryStyle.stepBox, children: [_jsxs("button", { type: "button", "aria-expanded": open, style: passwordRecoveryStyle.stepHead(open), onClick: onToggle, children: [_jsx("span", { style: passwordRecoveryStyle.groupIcon, "aria-hidden": "true", children: icon }), _jsx("span", { style: passwordRecoveryStyle.stepName, children: title }), _jsx("span", { style: passwordRecoveryStyle.stepChevron(open), "aria-hidden": "true", children: '\u25BC' })] }), open ? _jsx("div", { style: passwordRecoveryStyle.stepBody(true), children: children }) : null] });
}
export default function PasswordRecoveryPanel({ recover, availableMethods = [], recoverLegacy, secretProviders, phraseFree, cancelText = 'Back to login', onCancel, onRecovered }) {
    const platform = usePlatform();
    const questionKit = useMemo(() => loadQuestionKit(platform.storage), [platform]);
    const [noPhrase, setNoPhrase] = useState(false);
    // 2026-12-28 (owner): options switched off in Config are not offered
    const off = useMemo(() => readRecoveryOff(platform.storage), [platform]);
    const methods = availableMethods.filter((method) => !off.includes(method.type));
    // which of the two sections is open ('' = none), and whether the Rebuild warning is showing
    const [section, setSection] = useState('');
    const [rebuildAsk, setRebuildAsk] = useState(false);
    const [stepOpen, setStepOpen] = useState({});
    // every step starts closed, and closes again when the other section is opened
    useEffect(() => { setStepOpen({}); }, [section]);
    const toggleStep = (n) => setStepOpen((cur) => ({ ...cur, [n]: !cur[n] }));
    const [phrase, setPhrase] = useState('');
    // 2026-12-05 (owner): every saved item is its own numbered step; only ONE of them is filled in, the one used to recover
    const [codes, setCodes] = useState({});
    const setCodeFor = (id, value) => setCodes({ [id]: value });
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [acknowledged, setAcknowledged] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [mode, setMode] = useState('whole-vault');
    // the seed phrase plus any ONE extra method the wallet holds
    const secondOptions = methods.filter((method) => method.id !== 'phrase' && method.type !== 'phrase');
    const second = secondOptions.find((m) => (codes[m.id] ?? '').trim()) ?? secondOptions.find((m) => m.type === 'recovery-code') ?? secondOptions[0];
    const recoveryCode = second ? codes[second.id] ?? '' : '';
    const labelOf = (type) => METHOD_LABELS[type] ?? { title: 'Recovery method', placeholder: 'Recovery secret', key: false, device: false };
    const wholeVaultAvailable = methods.some((method) => method.id === 'phrase' && method.type === 'phrase') && !!second;
    const getKey = async (m) => {
        setError('');
        try {
            const provider = secretProviders?.[m.type];
            if (!provider)
                throw new Error('This device cannot get that key.');
            setCodeFor(m.id, await provider(m.id));
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : 'The key could not be fetched.');
        }
    };
    const readKeyFile = (m, file) => {
        if (!file)
            return;
        void file.text().then((text) => {
            const found = /[0-9a-f]{64}/i.exec(text);
            if (found)
                setCodeFor(m.id, found[0]);
            else
                setError('That file does not hold a recovery key.');
        });
    };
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
    const submit = (event) => {
        event.preventDefault();
        const missing = [];
        if (!address)
            missing.push('valid-recovery-phrase');
        if (password.length < MIN_WALLET_PASSWORD_LENGTH)
            missing.push('new-password-too-short');
        if (password !== confirm)
            missing.push('password-confirmation-mismatch');
        if (mode === 'phrase-only' && !acknowledged)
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
        meritDebug.log('passwordRecovery', `submit started; mode=${mode}; methodTypes=${mode === 'whole-vault' ? `phrase,${second?.type ?? ''}` : 'phrase'}`);
        const operation = Promise.resolve().then(() => mode === 'whole-vault'
            ? recover([
                { id: 'phrase', type: 'phrase', secret: normalized },
                { id: second.id, type: second.type, secret: recoveryCode },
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
    const twoStep = section === 'recover' && wholeVaultAvailable;
    const notSetUp = SETUP_PAGES.filter(([type]) => !methods.some((m) => m.type === type));
    const passwordOk = password.length >= MIN_WALLET_PASSWORD_LENGTH && password === confirm;
    // the security request is met: a valid phrase and the saved item (Recover), or a valid phrase and the checked warning (Rebuild); only then is the new password asked for
    const securityMet = !!address && (mode === 'whole-vault' ? !!recoveryCode.trim() : acknowledged);
    const steps = _jsxs(_Fragment, { children: [_jsxs(StepDropdown, { id: "WALLET_RECOVERY_STEP_1", n: 1, title: "Secret Recovery Phrase", ok: !!address, saved: true, open: !!stepOpen['1'], onToggle: () => toggleStep('1'), children: [_jsx("textarea", { "aria-label": "Secret Recovery Phrase", autoComplete: "off", placeholder: "Type your 12 or 24 words, separated by spaces", value: phrase, onChange: (event) => setPhrase(event.target.value), rows: 3, style: passwordRecoveryStyle.textarea }), address ? (mode === 'phrase-only' ? _jsxs("p", { style: passwordRecoveryStyle.address, children: ["Check that this is the first address of your wallet: ", address] }) : null) : phrase.trim() ? _jsx("p", { style: passwordRecoveryStyle.problem, children: "That recovery phrase is not valid." }) : null] }), twoStep ? secondOptions.map((m, index) => {
                const label = labelOf(m.type);
                const value = codes[m.id] ?? '';
                return _jsxs(StepDropdown, { id: `WALLET_RECOVERY_STEP_${index + 2}`, n: index + 2, title: label.title, ok: !!value.trim(), saved: true, open: !!stepOpen[`m:${m.id}`], onToggle: () => toggleStep(`m:${m.id}`), children: [m.type === 'personal-questions' ? _jsx(QuestionsInputs, { kit: questionKit, onKey: (key) => setCodeFor(m.id, key) }) : _jsx("input", { "aria-label": label.title, autoComplete: "off", placeholder: label.placeholder, value: value, onChange: (event) => setCodeFor(m.id, event.target.value), style: passwordRecoveryStyle.input }), label.device ? _jsx("button", { type: "button", id: "WALLET_RECOVERY_GET_KEY", onClick: () => void getKey(m), style: passwordRecoveryStyle.link, children: "Get key" }) : null, label.key && !label.device ? _jsx("input", { type: "file", id: "WALLET_RECOVERY_KEY_FILE", "aria-label": "Recovery key file", accept: ".txt,.json,text/plain,application/json", onChange: (event) => readKeyFile(m, event.target.files?.[0]), style: passwordRecoveryStyle.input }) : null] }, m.id);
            }) : null, twoStep ? notSetUp.map(([type, page], index) => _jsxs("div", { id: type === 'passkey-prf' ? 'WALLET_RECOVERY_STEP_PASSKEY_OFF' : `WALLET_RECOVERY_STEP_OFF_${type}`, style: passwordRecoveryStyle.stepBox, children: [_jsxs("div", { style: passwordRecoveryStyle.stepHeadOff, children: [_jsx("span", { style: passwordRecoveryStyle.stepIcon(false), "aria-hidden": "true", children: secondOptions.length + 2 + index }), _jsx("span", { style: passwordRecoveryStyle.stepName, children: METHOD_LABELS[type].title })] }), _jsx("p", { style: passwordRecoveryStyle.stepNote, children: availableMethods.some((m) => m.type === type) ? 'Turned off. Turn it on in Config, Wallet Security, Wallet Recovery Security.' : `Not set up on this wallet. Set one up in Config, Wallet Security, Manage Security Options, ${page}, to use it here.` })] }, type)) : null] });
    if (noPhrase && phraseFree)
        return _jsx(PhraseFreeRecovery, { methods: phraseFree.methods, recover: phraseFree.recover, secretProviders: secretProviders, onBack: () => setNoPhrase(false), onRecovered: onRecovered });
    return _jsxs("form", { id: "WALLET_PASSWORD_RECOVERY", onSubmit: submit, style: passwordRecoveryStyle.form, children: [_jsx("p", { style: passwordRecoveryStyle.title, children: "Recover wallet access" }), _jsx("p", { style: passwordRecoveryStyle.intro, children: "Forgot your password? Choose how to get back in." }), wholeVaultAvailable ? _jsxs(SectionDropdown, { id: "WALLET_RECOVER_SECTION", icon: '\uD83D\uDD13', title: "Recover wallet", open: section === 'recover', onToggle: () => { setRebuildAsk(false); setAcknowledged(false); if (section === 'recover')
                    setSection('');
                else {
                    setMode('whole-vault');
                    setSection('recover');
                } }, children: [_jsx("p", { style: passwordRecoveryStyle.detail, children: "Recommended. Keeps your accounts, imported accounts and settings, and only changes the password. You need your phrase and one other item you saved." }), section === 'recover' ? steps : null] }) : _jsx("div", { style: passwordRecoveryStyle.card, children: _jsx("p", { style: passwordRecoveryStyle.detail, children: "This wallet has no recovery code, file or passkey saved, so it cannot be recovered with its old vault. Rebuilding from your phrase is the only way back in." }) }), recoverLegacy ? _jsxs(SectionDropdown, { id: "WALLET_REBUILD_SECTION", icon: '\uD83E\uDDF1', title: "Rebuild wallet", open: section === 'rebuild', onToggle: () => { setAcknowledged(false); if (section === 'rebuild') {
                    setSection('');
                    setRebuildAsk(false);
                }
                else
                    setRebuildAsk(true); }, children: [_jsx("p", { style: passwordRecoveryStyle.warn, children: "This builds a new wallet from your phrase. It cannot restore imported accounts or your settings." }), section === 'rebuild' ? steps : null, _jsxs("label", { style: passwordRecoveryStyle.ackRow, children: [_jsx("input", { type: "checkbox", checked: acknowledged, onChange: (event) => setAcknowledged(event.target.checked), style: passwordRecoveryStyle.ackBox }), "I understand imported accounts and settings may be lost."] }), section === 'rebuild' && !securityMet ? _jsx("p", { id: "WALLET_REBUILD_HINT", style: passwordRecoveryStyle.detail, children: !address ? 'Enter your recovery phrase in step 1 above to continue.' : 'Tick the box above to continue.' }) : null] }) : null, rebuildAsk ? _jsxs("div", { id: "WALLET_REBUILD_WARNING", role: "alertdialog", style: passwordRecoveryStyle.confirmBox, children: [_jsx("p", { style: passwordRecoveryStyle.confirmTitle, children: "WARNING: Rebuilding replaces your wallet" }), _jsxs("p", { style: passwordRecoveryStyle.detail, children: ["Any imported accounts and your settings will be lost. Only the accounts made from your phrase come back. ", wholeVaultAvailable ? 'Recover wallet is the better choice: it keeps everything.' : ''] }), wholeVaultAvailable ? _jsx("button", { type: "button", id: "WALLET_REBUILD_USE_RECOVER", style: passwordRecoveryStyle.submit(false), onClick: () => { setRebuildAsk(false); setMode('whole-vault'); setSection('recover'); }, children: "Use Recover wallet instead" }) : null, _jsx("button", { type: "button", id: "WALLET_REBUILD_CONTINUE", style: passwordRecoveryStyle.link, onClick: () => { setRebuildAsk(false); setMode('phrase-only'); setSection('rebuild'); }, children: "Rebuild anyway" }), _jsx("button", { type: "button", id: "WALLET_REBUILD_CANCEL", style: passwordRecoveryStyle.cancel, onClick: () => setRebuildAsk(false), children: "Cancel" })] }) : null, error && !(section && securityMet) ? _jsx("p", { role: "alert", style: passwordRecoveryStyle.alert, children: error }) : null, section && securityMet ? _jsxs("div", { id: "WALLET_RECOVERY_NEW_PASSWORD", style: passwordRecoveryStyle.stepBox, children: [_jsxs("div", { style: passwordRecoveryStyle.stepHeadOff, children: [_jsx("span", { style: passwordRecoveryStyle.stepIconDone, "aria-hidden": "true", children: '✓' }), _jsx("span", { style: passwordRecoveryStyle.stepName, children: "Choose a new password" })] }), _jsxs("div", { style: passwordRecoveryStyle.stepBody(true), children: [_jsx(PasswordField, { autoComplete: "new-password", ariaLabel: "New password", placeholder: "Password", value: password, onChange: setPassword, style: passwordRecoveryStyle.input }), _jsx(PasswordField, { autoComplete: "new-password", ariaLabel: "Confirm new password", placeholder: "Confirm Password", value: confirm, onChange: setConfirm, style: passwordRecoveryStyle.input }), password && password.length < MIN_WALLET_PASSWORD_LENGTH ? _jsxs("p", { style: passwordRecoveryStyle.problem, children: ["Password must be at least ", MIN_WALLET_PASSWORD_LENGTH, " characters."] }) : null, confirm && password !== confirm ? _jsx("p", { style: passwordRecoveryStyle.problem, children: "Passwords do not match." }) : null, error ? _jsx("p", { role: "alert", style: passwordRecoveryStyle.alert, children: error }) : null, _jsx("button", { type: "submit", disabled: busy || !address || !passwordOk || (mode === 'phrase-only' && !acknowledged) || (mode === 'whole-vault' && (!wholeVaultAvailable || !recoveryCode.trim())) || (mode === 'phrase-only' && !recoverLegacy), style: passwordRecoveryStyle.submit(busy || !address || !passwordOk || (mode === 'phrase-only' && !acknowledged) || (mode === 'whole-vault' && !wholeVaultAvailable)), children: busy ? 'Recovering...' : mode === 'whole-vault' ? 'Recover existing vault' : 'Rebuild from phrase' })] })] }) : null, phraseFree && phraseFree.methods.length === 2 && !off.includes('phrase-free') && phraseFree.methods.every((m) => !off.includes(m.type)) ? _jsx("button", { type: "button", id: "WALLET_RECOVERY_NO_PHRASE", onClick: () => setNoPhrase(true), style: passwordRecoveryStyle.link, children: "I do not have my seed phrase" }) : null, _jsx("button", { type: "button", onClick: onCancel, disabled: busy, style: passwordRecoveryStyle.cancel, children: cancelText })] });
}
