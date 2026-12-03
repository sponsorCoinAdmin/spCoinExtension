// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/WalletOnboardingPanel.tsx
//
// 2026-10-08 (docs/meritWalletNpmDesignToDo.txt, tables rows 21 and 23) -- first-run setup for a wallet that owns its keys, MetaMask's onboarding:
// choose a password and either create a new wallet (the Secret Recovery Phrase is shown ONCE, and the user must confirm they saved it before
// continuing) or import an existing phrase. Host-independent: the host supplies two async calls and gets told when setup is finished.
'use client';
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { useState } from 'react';
import PasswordField from './PasswordField';
import { usePlatform } from './platform/platform';
import { isValidMnemonic, normalizeMnemonic } from './vault/walletAccounts';
import { MIN_WALLET_PASSWORD_LENGTH } from './session/walletSession';
import { createRecoveryCode, recoveryCodeProblem } from './vault/vaultCrypto';
import RecoveryPhraseScreen from './RecoveryPhraseScreen';
import PanelTitle from './panels/PanelTitle';
const box = formKitStyle.box('12px');
// 2026-12-03 (owner): no white or light-blue fields. Chrome paints a saved login or email over a filled field (:-webkit-autofill); this keeps the dark field and white text. The placeholders are one pixel smaller so each fits its box.
const SETUP_CSS = [
    '#WALLET_ONBOARDING_CREATE input::placeholder, #WALLET_ONBOARDING_IMPORT input::placeholder, #WALLET_ONBOARDING_IMPORT textarea::placeholder { font-size: calc(1em - 1px); }',
    '#WALLET_ONBOARDING_CREATE input:-webkit-autofill, #WALLET_ONBOARDING_IMPORT input:-webkit-autofill, #WALLET_ONBOARDING_RESTORE input:-webkit-autofill { -webkit-box-shadow: 0 0 0 1000px #0b0e17 inset !important; box-shadow: 0 0 0 1000px #0b0e17 inset !important; -webkit-text-fill-color: #ffffff !important; caret-color: #ffffff; transition: background-color 9999s ease-out 0s; }',
].join(' ');
const primary = formKitStyle.primary;
const ghost = formKitStyle.ghost;
const field = formKitStyle.input;
const muted = formKitStyle.muted;
const err = formKitStyle.error;
export default function WalletOnboardingPanel({ createWallet, saveRecoveryEmail, discardWallet, completeSetup, importWallet, restoreBackup, onDone }) {
    const platform = usePlatform();
    const [step, setStep] = useState('choose');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [recoveryEmail, setRecoveryEmail] = useState('');
    // 2026-12-03 (owner): the code is optional. The field starts empty; the Create button next to it fills in a random one the person may edit.
    const [chosenCode, setChosenCode] = useState('');
    // The code the person typed or generated on the Create form was already seen there, so the phrase page does not show it again. A code the vault made (the box was blank) is shown on the phrase page, the only place it can be saved.
    const [codeChosenHere, setCodeChosenHere] = useState(false);
    const [phraseInput, setPhraseInput] = useState('');
    const [backupText, setBackupText] = useState('');
    const [backupName, setBackupName] = useState('');
    const [phrase, setPhrase] = useState('');
    const [recoveryCode, setRecoveryCode] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    // 2026-12-03 (owner): every setup panel has the same centered title and the back arrow at the top left (the PanelTitle of the wallet), not a Back button at the bottom.
    const goChoose = () => { setError(''); setStep('choose'); };
    const title = (text, back = true) => _jsx(PanelTitle, { title: text, onBackClick: back ? goChoose : undefined, hideBackButton: !back, hideMenuButton: true });
    const passwordProblem = () => password.length < MIN_WALLET_PASSWORD_LENGTH ? `Password must be at least ${MIN_WALLET_PASSWORD_LENGTH} characters.` : password !== confirm ? 'Passwords do not match.' : '';
    const passwordFields = (_jsxs(_Fragment, { children: [_jsx(PasswordField, { autoComplete: "new-password", placeholder: "Password", value: password, onChange: setPassword }), _jsx(PasswordField, { autoComplete: "new-password", placeholder: "Confirm password", value: confirm, onChange: setConfirm })] }));
    if (step === 'create') {
        return (_jsxs("form", { id: "WALLET_ONBOARDING_CREATE", style: box, onSubmit: (e) => {
                e.preventDefault();
                const problem = passwordProblem();
                if (problem)
                    return setError(problem);
                const codeProblem = chosenCode.trim() ? recoveryCodeProblem(chosenCode) : '';
                if (codeProblem)
                    return setError(codeProblem);
                setBusy(true);
                setError('');
                Promise.resolve(saveRecoveryEmail?.(recoveryEmail.trim()))
                    .then(() => createWallet(password, chosenCode.trim() || undefined))
                    .then((result) => {
                    setCodeChosenHere(!!chosenCode.trim());
                    setPhrase(result.recoveryPhrase);
                    setRecoveryCode(result.recoveryCode ?? '');
                    // the password stays in memory only until Continue or Back (Back needs it to discard the new wallet)
                    setStep('phrase');
                })
                    .catch((e2) => setError(e2 instanceof Error ? e2.message : 'The wallet could not be created.'))
                    .finally(() => setBusy(false));
            }, children: [title('Create wallet'), _jsx("style", { children: SETUP_CSS }), _jsx("p", { style: muted, children: "Choose a password. It unlocks this wallet on this device." }), passwordFields, saveRecoveryEmail ? (_jsx("input", { type: "email", autoComplete: "email", "aria-label": "Optional recovery email", placeholder: "Recovery Email: (Optional)", title: "The wallet is encrypted and stored in this browser. Your password is used locally, not saved or sent to a server. Your email is stored locally; there is no remote access.", value: recoveryEmail, onChange: (e) => setRecoveryEmail(e.target.value), style: field })) : null, _jsxs("div", { style: formKitStyle.codeRow, children: [_jsx("input", { type: "text", autoComplete: "off", name: "oneTimeRecoveryCode", "aria-label": "One-time recovery code (optional)", placeholder: "One-time recovery code: (Optional)", title: "Optional. Press Create to make a random one-time recovery code, or type your own: at least 4 letters or digits, 3 different characters. You need it together with your Secret Recovery Phrase to recover this wallet. It is shown once and cannot be shown again, so save it somewhere safe. Left blank, one is made for you.", value: chosenCode, onChange: (e) => setChosenCode(e.target.value), style: formKitStyle.codeInput }), _jsxs("button", { type: "button", style: formKitStyle.generateButton, onClick: () => setChosenCode(createRecoveryCode()), children: ["Generate", _jsx("br", {}), "Recovery"] })] }), error && _jsx("p", { style: err, children: error }), _jsx("button", { type: "submit", disabled: busy, style: formKitStyle.primaryDim(busy), children: busy ? 'Creating…' : 'Create wallet' })] }));
    }
    if (step === 'phrase') {
        const goBack = !discardWallet ? undefined : () => {
            if (platform.confirm && !platform.confirm('Going back discards this new wallet and its Secret Recovery Phrase, and you create it again. Go back?'))
                return;
            setBusy(true);
            discardWallet(password)
                .then(() => { setPhrase(''); setRecoveryCode(''); setError(''); setStep('create'); })
                .catch((e2) => setError(e2 instanceof Error ? e2.message : 'The new wallet could not be discarded.'))
                .finally(() => setBusy(false));
        };
        return _jsx(RecoveryPhraseScreen, { recoveryPhrase: phrase, recoveryCode: recoveryCode || undefined, hideCodeText: codeChosenHere, autoHide: false, onBack: busy ? undefined : goBack, onContinue: () => {
                setBusy(true);
                Promise.resolve(completeSetup?.())
                    .then(() => { setPhrase(''); setRecoveryCode(''); setPassword(''); setConfirm(''); setChosenCode(''); onDone(); })
                    .catch((e2) => setError(e2 instanceof Error ? e2.message : 'The wallet setup could not be finished.'))
                    .finally(() => setBusy(false));
            } });
    }
    if (step === 'restore' && restoreBackup) {
        return (_jsxs("form", { id: "WALLET_ONBOARDING_RESTORE", style: box, onSubmit: (e) => {
                e.preventDefault();
                if (!backupText)
                    return setError('Choose a backup file first.');
                setBusy(true);
                setError('');
                restoreBackup(backupText, password)
                    .then(() => {
                    setPassword('');
                    setBackupText('');
                    onDone();
                })
                    .catch((e2) => setError(e2 instanceof Error ? e2.message : 'The backup could not be restored.'))
                    .finally(() => setBusy(false));
            }, children: [title('Restore wallet'), _jsx("style", { children: SETUP_CSS }), _jsx("p", { style: muted, children: "Choose the backup file and enter the password it was made with." }), _jsx("input", { type: "file", accept: ".json,application/json", style: field, onChange: (event) => {
                        const file = event.target.files?.[0];
                        if (!file)
                            return;
                        setBackupName(file.name);
                        void file.text().then(setBackupText);
                    } }), backupName && _jsx("p", { style: muted, children: backupName }), _jsx(PasswordField, { autoComplete: "current-password", placeholder: "Backup password", value: password, onChange: setPassword }), error && _jsx("p", { style: err, children: error }), _jsx("button", { type: "submit", disabled: busy || !backupText || !password, style: formKitStyle.primaryDim(busy || !backupText || !password), children: busy ? 'Restoring…' : 'Restore wallet' })] }));
    }
    if (step === 'import') {
        const normalized = normalizeMnemonic(phraseInput);
        return (_jsxs("form", { id: "WALLET_ONBOARDING_IMPORT", style: box, onSubmit: (e) => {
                e.preventDefault();
                setBusy(true);
                setError('');
                void (async () => {
                    try {
                        if (!(await isValidMnemonic(normalized)))
                            throw new Error('That Secret Recovery Phrase is not valid.');
                        const problem = passwordProblem();
                        if (problem)
                            throw new Error(problem);
                        const imported = await importWallet(normalized, password);
                        if (imported && imported.recoveryCode) {
                            setPhrase(normalized);
                            setRecoveryCode(imported.recoveryCode);
                            setPassword('');
                            setConfirm('');
                            setPhraseInput('');
                            setStep('phrase');
                            return;
                        }
                        setPassword('');
                        setConfirm('');
                        setPhraseInput('');
                        onDone();
                    }
                    catch (e2) {
                        setError(e2 instanceof Error ? e2.message : 'The wallet could not be imported.');
                    }
                    finally {
                        setBusy(false);
                    }
                })();
            }, children: [title('Import wallet'), _jsx("style", { children: SETUP_CSS }), _jsx("p", { style: muted, children: "Enter your 12-word Secret Recovery Phrase, then choose a password for this device." }), _jsx("textarea", { rows: 3, placeholder: "Secret Recovery Phrase", value: phraseInput, onChange: (e) => setPhraseInput(e.target.value), style: formKitStyle.inputNoResize }), passwordFields, error && _jsx("p", { style: err, children: error }), _jsx("button", { type: "submit", disabled: busy || !phraseInput.trim(), style: formKitStyle.primaryDim(busy || !phraseInput.trim()), children: busy ? 'Importing…' : 'Import wallet' })] }));
    }
    return (_jsxs("div", { id: "WALLET_ONBOARDING", style: box, children: [title('Set up your wallet', false), _jsx("p", { style: muted, children: "This wallet keeps your keys on this device, encrypted with your password." }), _jsx("button", { type: "button", style: primary, onClick: () => { setError(''); setStep('create'); }, children: "Create a new wallet" }), _jsx("button", { type: "button", style: ghost, onClick: () => { setError(''); setStep('import'); }, children: "I already have a Secret Recovery Phrase" }), restoreBackup ? _jsx("button", { type: "button", style: ghost, onClick: () => { setError(''); setStep('restore'); }, children: "Restore from a backup file" }) : null] }));
}
