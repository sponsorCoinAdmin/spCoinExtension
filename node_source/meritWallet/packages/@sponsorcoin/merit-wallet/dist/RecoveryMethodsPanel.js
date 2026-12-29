// File: src/RecoveryMethodsPanel.tsx
//
// 2026-12-04 (docs/design/vaultRecoveryDesign.txt R5 to R8; owner: every recovery method has its own page): one page for the Recovery File or Paper Key (`which="file"`) and one for the Recovery Passkey (`which="passkey"`). The Secret Recovery Phrase is ALWAYS required; any ONE
// method, together with the phrase, recovers the wallet. Each method exists once: making it again replaces the old one. It can be tested and removed.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { configSectionStyle, formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { useEffect, useState } from 'react';
import { usePlatform, withPasskeyRoom } from './platform/platform';
import { createRecoveryKeyText } from './vault/vaultCrypto';
import { groupRecoveryKey, parseRecoveryKey, recoveryFileName, recoveryFileText } from './security/recoveryFile';
import { passkeysSupported, registerPrfPasskey, derivePrfSecret } from './security/passkey';
import { qrModules } from './security/qr';
import { SECRET_SHOWN_MAX_MS, useSecretClearing } from './security/secretClearing';
const TITLES = {
    'recovery-code': 'One-time recovery code',
    'recovery-file': 'Recovery file or paper key',
    'passkey-prf': 'Recovery passkey',
};
/** 2026-12-04 (owner: "do what is viable"): up to TWO recovery passkeys (for example a phone and a laptop), ids 'passkey' and 'passkey-2'. */
const MAX_PASSKEYS = 2;
const methodTitle = (m) => (m.type === 'passkey-prf' && m.id !== 'passkey' ? `Recovery passkey ${m.id.replace(/^passkey-?/, '') || '2'}` : TITLES[m.type] ?? m.type);
export function KeyQr({ text }) {
    const modules = qrModules(text);
    const quiet = 4;
    const total = modules.length + quiet * 2;
    let path = '';
    modules.forEach((row, y) => row.forEach((dark, x) => { if (dark)
        path += `M${x + quiet} ${y + quiet}h1v1h-1z`; }));
    return (_jsx("svg", { role: "img", "aria-label": "QR code of the recovery key", viewBox: `0 0 ${total} ${total}`, shapeRendering: "crispEdges", style: configSectionStyle.qrImage, children: _jsx("path", { d: path, fill: configSectionStyle.qrInk }) }));
}
export default function RecoveryMethodsPanel({ which, api, credentials, accountLabel = 'Merit Wallet' }) {
    const platform = usePlatform();
    const [methods, setMethods] = useState([]);
    const [testKey, setTestKey] = useState('');
    // 2026-12-04 (owner): a passing Test shows its line in throbbing green
    const [testResult, setTestResult] = useState('');
    const [, setLabel] = useState('');
    const [shown, setShown] = useState(null);
    const [message, setMessage] = useState('');
    // 2026-12-28 (owner: "it does not tell me where the Recovery File is to be stored"): the name of the file just saved, with the key it holds
    const [savedFile, setSavedFile] = useState(null);
    // 2026-12-04 (owner: replace the browser's confirm box): making a new key when one exists first shows a yellow warning in the message spot, with Continue and Cancel
    const [replaceAsk, setReplaceAsk] = useState(false);
    // 2026-12-04 (owner: the passkey step should be our page, in the panel): pressing Passkey opens this step first; the browser's own confirmation only opens when Continue is pressed
    const [passkeyStep, setPasskeyStep] = useState('closed');
    // no Done button: the key leaves the screen when the page is hidden or after a minute
    useSecretClearing(!!shown, () => setShown(null), SECRET_SHOWN_MAX_MS);
    const reload = () => { void api.list().then(setMethods).catch(() => undefined); };
    useEffect(reload, []);
    const mine = methods.filter((m) => (which === 'file' ? m.type === 'recovery-file' : m.type === 'passkey-prf'));
    const prfOk = !!credentials && passkeysSupported(credentials);
    // 2026-12-04 (owner): no wallet-password box on these pages: each action is made at once, with the unlocked wallet's own key; an error shows as a message
    const act = async (run) => {
        setMessage('');
        try {
            await run();
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'That did not work.');
        }
    };
    const finish = (text) => { setReplaceAsk(false); setTestResult(''); setMessage(text); setTestKey(''); setLabel(''); setPasskeyStep('closed'); reload(); };
    // 2026-12-04 (owner): ONE recovery key. Pressing the button again makes a new key that replaces the old one (the old key stops working); an older wallet that holds several keeps the first and drops the rest.
    const files = methods.filter((m) => m.type === 'recovery-file');
    const addKey = (type, name, confirmed = false) => {
        if (files.length && !confirmed) {
            setMessage('');
            setTestResult('');
            setReplaceAsk(true);
            return;
        }
        setReplaceAsk(false);
        const key = createRecoveryKeyText();
        void act(async () => {
            await api.add(undefined, { id: files[0]?.id ?? 'file', type, secret: key });
            for (const other of files.slice(1))
                await api.remove(undefined, other.id);
            setShown({ key, kind: type, label: name });
            finish('');
        });
    };
    const addPasskey = async () => {
        setMessage('');
        setPasskeyStep('waiting');
        try {
            const made = await withPasskeyRoom(platform, () => registerPrfPasskey({ id: accountLabel, name: `${accountLabel} recovery` }, credentials));
            setPasskeyStep('closed');
            const id = mine.some((m) => m.id === 'passkey') ? 'passkey-2' : 'passkey';
            await api.add(undefined, { id, type: 'passkey-prf', secret: made.secret });
            finish('Passkey added as a recovery method.');
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'The passkey could not be added.');
            setPasskeyStep('closed');
        }
    };
    const test = (m) => {
        const secretFor = async () => {
            if (m.type === 'passkey-prf')
                return withPasskeyRoom(platform, () => derivePrfSecret(credentials));
            throw new Error('Paste the key below to test it.');
        };
        void (async () => {
            setTestResult('');
            setMessage('Testing...');
            try {
                let secret;
                if (m.type === 'passkey-prf')
                    secret = await secretFor();
                else
                    secret = parseRecoveryKey(testKey) ?? testKey;
                if (!secret.trim())
                    return setMessage('Type or paste the key in the box first, then press Test.');
                const ok = await api.check(undefined, { id: m.id, type: m.type, secret });
                setTestResult(ok ? 'ok' : 'bad');
                setMessage(ok ? `${methodTitle(m)}: works.` : m.type === 'passkey-prf' ? 'ERROR: Invalid passkey. Try another passkey or create a new one.' : 'ERROR: Invalid key. Try another key or create a new one.');
            }
            catch (error) {
                setMessage(error instanceof Error ? error.message : 'The test could not run.');
            }
        })();
    };
    const remove = (m) => {
        if (platform.confirm && !platform.confirm(`Remove "${methodTitle(m)}"? It will no longer recover this wallet.`))
            return;
        void act(async () => {
            await api.remove(undefined, m.id);
            finish(`${methodTitle(m)} removed.`);
        });
    };
    const fileOf = (s) => [recoveryFileName(s.kind), recoveryFileText(s.key, s.kind, s.label || TITLES[s.kind]), 'application/json'];
    const download = (s) => {
        const [name, content, type] = fileOf(s);
        platform.saveFile(name, content, type);
        setSavedFile({ key: s.key, note: `Downloaded ${name}. Look in your Downloads folder.` });
    };
    const saveAs = (s) => {
        const note = (text) => setSavedFile({ key: s.key, note: text });
        setSavedFile(null);
        platform.saveFileAs(...fileOf(s)).then((result) => note(result === 'saved' ? 'Recovery file saved.' : result === 'cancelled' ? 'Not saved.' : 'This browser cannot open a save window. Use Download.'), () => note('The file could not be saved. Use Download.'));
    };
    const button = (id, text, onClick, off = false) => _jsx("button", { type: "button", id: id, disabled: off, style: formKitStyle.primaryDim(off), onClick: onClick, children: text });
    return (_jsxs("div", { id: which === 'file' ? 'WALLET_RECOVERY_FILE' : 'WALLET_RECOVERY_PASSKEY', style: configSectionStyle.securityColumn, children: [_jsx("p", { style: formKitStyle.heading, children: which === 'file' ? 'Recovery File or Paper Key' : 'Recovery passkey' }), _jsx("p", { style: formKitStyle.muted, children: which === 'file'
                    ? 'A random recovery key you keep as a file or on paper. Your Secret Recovery Phrase is always needed as well: together they recover this wallet if you forget the password. Keep the key apart from the phrase. There is one key; making a new one replaces the old one, and switches off recovery without the seed phrase if it used this key.'
                    : 'A passkey on your device or in your password manager that gives a recovery key. Your Secret Recovery Phrase is always needed as well: together they recover this wallet if you forget the password. You can keep two (for example a phone and a laptop). Each one works on its own; removing one switches off recovery without the seed phrase if it used that passkey.' }), shown && (_jsxs("div", { id: "WALLET_RECOVERY_KEY_SHOWN", style: formKitStyle.box(0), children: [_jsx("p", { style: formKitStyle.heading, children: shown.label || TITLES[shown.kind] }), _jsx("p", { style: formKitStyle.muted, children: "Save this key now. It is shown only once and cannot recover the wallet without your phrase." }), _jsx("p", { style: formKitStyle.muted, children: "Keep it somewhere safe and private, apart from your Secret Recovery Phrase: a USB stick or your password manager. Or write the key on paper. Save recovery file lets you choose the folder; Download puts it in your browser's Downloads folder." }), _jsxs("div", { style: configSectionStyle.qrBox, children: [_jsx(KeyQr, { text: shown.key }), _jsx("p", { id: "WALLET_RECOVERY_KEY_TEXT", style: configSectionStyle.totpKeyText, children: groupRecoveryKey(shown.key) })] }), _jsx("div", { style: configSectionStyle.totpActionRow, children: _jsx("div", { style: configSectionStyle.totpActionCell, children: button('WALLET_RECOVERY_KEY_COPY', 'Copy key', () => void platform.copyText(shown.key).catch(() => undefined)) }) }), _jsxs("div", { style: configSectionStyle.totpActionRow, children: [platform.saveFileAs && _jsx("div", { style: configSectionStyle.totpActionCell, children: button('WALLET_RECOVERY_KEY_SAVE', 'Save recovery file', () => saveAs(shown)) }), _jsx("div", { style: configSectionStyle.totpActionCell, children: button('WALLET_RECOVERY_KEY_DOWNLOAD', 'Download', () => download(shown)) })] }), savedFile?.key === shown.key && _jsx("p", { id: "WALLET_RECOVERY_FILE_SAVED", style: formKitStyle.muted, children: savedFile.note })] })), mine.length === 0 && _jsx("p", { style: formKitStyle.muted, children: "Not set up yet." }), mine.map((m) => (_jsxs("div", { id: `WALLET_RECOVERY_METHOD_${m.id}`, style: configSectionStyle.passkeyRow, children: [_jsx("span", { style: configSectionStyle.passkeyName, children: methodTitle(m) }), _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); test(m); }, children: "Test" }), _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); remove(m); }, children: "Remove" })] }, m.id))), which === 'file' && mine.length > 0 && _jsx("input", { id: "WALLET_RECOVERY_TEST_INPUT", autoComplete: "off", placeholder: "To test the key, paste it here", value: testKey, onChange: (e) => setTestKey(e.target.value), style: formKitStyle.input }), replaceAsk && (_jsxs(_Fragment, { children: [_jsx("style", { children: configSectionStyle.throbKeyframes }), _jsxs("p", { id: "WALLET_RECOVERY_REPLACE_WARNING", style: configSectionStyle.throbWarn, children: ["WARNING: A new key replaces your current recovery key", _jsx("br", {}), "The old key stops working."] })] })), !replaceAsk && message && testResult && (_jsxs(_Fragment, { children: [_jsx("style", { children: configSectionStyle.throbKeyframes }), _jsx("p", { id: "WALLET_RECOVERY_METHODS_MESSAGE", style: testResult === 'ok' ? configSectionStyle.throbOk : configSectionStyle.throbError, children: message })] })), !replaceAsk && message && !testResult && _jsx("p", { id: "WALLET_RECOVERY_METHODS_MESSAGE", style: formKitStyle.muted, children: message }), which === 'file' && replaceAsk && (_jsxs("div", { style: configSectionStyle.totpActionRow, children: [_jsx("div", { style: configSectionStyle.totpActionCell, children: button('WALLET_REPLACE_CONTINUE', 'Continue', () => addKey('recovery-file', 'Recovery file', true)) }), _jsx("div", { style: configSectionStyle.totpActionCell, children: button('WALLET_REPLACE_CANCEL', 'Cancel', () => setReplaceAsk(false)) })] })), which === 'file' && !replaceAsk && button('WALLET_ADD_FILE', files.length ? 'Create a new recovery file or paper key' : 'Create a recovery file or paper key', () => addKey('recovery-file', 'Recovery file')), which === 'passkey' && button('WALLET_ADD_PASSKEY', !prfOk ? 'Passkey (not available in this browser)' : mine.length >= MAX_PASSKEYS ? 'Two recovery passkeys is the most (remove one to add another)' : mine.length ? 'Add a second recovery passkey' : 'Create a recovery passkey', () => {
                setMessage('');
                setPasskeyStep('ready');
            }, !prfOk || mine.length >= MAX_PASSKEYS || passkeyStep !== 'closed'), which === 'passkey' && passkeyStep !== 'closed' && (_jsxs("div", { id: "WALLET_PASSKEY_STEP", style: formKitStyle.box(0), children: [_jsx("p", { style: formKitStyle.heading, children: "Add a passkey" }), _jsx("p", { style: formKitStyle.muted, children: "Your device will ask you to confirm with your fingerprint, face or screen lock. The passkey is kept by your device or password manager, and it makes a recovery key that works together with your Secret Recovery Phrase. Your device may call this \"signing in\"; here it creates a recovery key." }), _jsxs("div", { style: configSectionStyle.totpActionRow, children: [_jsx("div", { style: configSectionStyle.totpActionCell, children: button('WALLET_PASSKEY_CONTINUE', passkeyStep === 'waiting' ? 'Waiting for your device...' : 'Continue', () => void addPasskey(), passkeyStep === 'waiting') }), _jsx("div", { style: configSectionStyle.totpActionCell, children: button('WALLET_PASSKEY_CANCEL', 'Cancel', () => setPasskeyStep('closed')) })] })] }))] }));
}
