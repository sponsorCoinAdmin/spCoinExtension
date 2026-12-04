// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/WalletSecuritySection.tsx
//
// 2026-10-09 -- the Config tab's "Wallet Security" content for a host whose keys live in the wallet itself (the extension's vault), written once in the package.
// The web app's WalletSecurityPanel does the same job against its server keystore; this is the vault's version, modelled on MetaMask's Security & privacy
// screen: every reveal asks for the wallet password, a revealed key stays hidden until the user chooses Show, and Copy puts it on the clipboard. Two rows:
// the active account's private key, and (as in MetaMask) the Secret Recovery Phrase. No host imports: the host passes the two reveal calls.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { configSectionStyle, formKitStyle, recoveryPhraseStyle } from '@sponsorcoin/spcoin-common/styles';
import { STATIC_INFO_ICON_URL } from '@sponsorcoin/spcoin-feeds/shared';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import PasswordField from './PasswordField';
import { onSecuritySectionOpened, openRecoveryMethods, openRecoverySettings, registerSecurityGate } from './security/securityGate';
import { createRecoveryCode, recoveryCodeProblem } from './vault/vaultCrypto';
import { useCopyFeedback } from './platform/useCopyFeedback';
import { SmallYellowButton } from '@sponsorcoin/spcoin-panels';
import PasswordPromptDialog from './PasswordPromptDialog';
import { OptionTitle } from './securitySetupParts';
import RecoveryMethodsPanel from './RecoveryMethodsPanel';
import { NEW_PHRASE_SHOWN_MAX_MS, SECRET_SHOWN_MAX_MS, useSecretClearing } from './security/secretClearing';
import { LOCAL_STORAGE_WARNING } from './SecurityWarningScreen';
function RevealRow({ title, hint, dialogTitle, dialogMessage, disabled, reveal, note, }) {
    const [asking, setAsking] = useState(false);
    const [secret, setSecret] = useState('');
    const [visible, setVisible] = useState(false);
    const [noteOpen, setNoteOpen] = useState(false);
    const { copied, copy: copyToClipboard } = useCopyFeedback();
    const clear = () => {
        setSecret('');
        setVisible(false);
    };
    // a revealed secret does not stay on the screen: it is cleared when the page is hidden or after a minute
    useSecretClearing(!!secret, clear, SECRET_SHOWN_MAX_MS);
    const copy = () => {
        if (!secret)
            return;
        copyToClipboard(secret);
    };
    return (_jsxs("div", { style: configSectionStyle.revealRow, children: [_jsxs("span", { style: configSectionStyle.revealTitle, children: [title, note ? (_jsx("button", { type: "button", "aria-label": `About ${title}`, "aria-expanded": noteOpen, title: note.heading, onClick: () => setNoteOpen((open) => !open), style: recoveryPhraseStyle.optionInfo, children: _jsx("img", { src: STATIC_INFO_ICON_URL, alt: "Info", style: recoveryPhraseStyle.optionInfoImage }) })) : null] }), note && noteOpen ? (_jsxs("div", { role: "note", children: [_jsx("p", { style: formKitStyle.error, children: note.heading }), note.lines.map((line) => _jsx("p", { style: formKitStyle.muted, children: line }, line))] })) : null, hint && _jsx("span", { style: configSectionStyle.hint, children: hint }), secret ? (_jsxs(_Fragment, { children: [_jsx("div", { style: configSectionStyle.secretBox, children: visible ? secret : '•'.repeat(Math.min(secret.length, 48)) }), _jsxs("div", { style: configSectionStyle.buttons, children: [_jsx(SmallYellowButton, { onClick: () => setVisible((v) => !v), children: visible ? 'Hide' : 'Show' }), _jsx(SmallYellowButton, { onClick: copy, children: copied ? 'Copied' : 'Copy' }), _jsx(SmallYellowButton, { onClick: clear, children: "Clear" })] })] })) : (_jsx("div", { children: _jsx(SmallYellowButton, { disabled: disabled, onClick: () => setAsking(true), children: "Reveal" }) })), asking && (_jsx(PasswordPromptDialog, { title: dialogTitle, message: dialogMessage, confirmLabel: "Reveal", onClose: () => setAsking(false), onConfirm: async (password) => {
                    const value = await reveal(password);
                    setSecret(value);
                    setVisible(false);
                    setAsking(false);
                } }))] }));
}
/** 2026-12-03 (owner): an Update row. Update opens the new value, Cancel / Confirm; Confirm shows red "Bad ..." with the reason on hover when the value is wrong, green when it is fine, and the wallet password is asked in the same dialog the Reveal rows use. */
function UpdateRow({ title, hint, newLabel, oldLabel, generate, check, badLabel, save }) {
    const [open, setOpen] = useState(false);
    const [oldValue, setOldValue] = useState('');
    const [value, setValue] = useState('');
    const [asking, setAsking] = useState(false);
    const [hover, setHover] = useState(false);
    const [message, setMessage] = useState('');
    const problem = check(value);
    const close = () => { setOpen(false); setOldValue(''); setValue(''); setAsking(false); setHover(false); };
    return (_jsxs("div", { style: configSectionStyle.revealRow, children: [_jsx("span", { style: configSectionStyle.revealTitle, children: title }), hint && _jsx("span", { style: configSectionStyle.hint, children: hint }), open ? (_jsxs("div", { style: configSectionStyle.updateForm, children: [oldLabel ? _jsx("input", { style: formKitStyle.input, placeholder: oldLabel, "aria-label": oldLabel, value: oldValue, onChange: (e) => setOldValue(e.target.value), autoComplete: "off" }) : null, _jsxs("div", { style: formKitStyle.codeRow, children: [_jsx("input", { style: formKitStyle.codeInput, placeholder: newLabel, "aria-label": newLabel, value: value, onChange: (e) => setValue(e.target.value), autoComplete: "off" }), generate ? _jsxs("button", { type: "button", style: formKitStyle.generateButton, onClick: () => setValue(generate()), children: ["Generate", _jsx("br", {}), "Recovery"] }) : null] }), _jsxs("div", { style: configSectionStyle.buttons, children: [_jsx(SmallYellowButton, { onClick: () => { close(); setMessage(''); }, children: "Cancel" }), _jsx("button", { type: "button", title: problem, onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false), onClick: () => { if (!problem)
                                    setAsking(true); }, style: configSectionStyle.confirmButton(hover ? (problem ? 'bad' : 'good') : 'idle'), children: hover && problem ? badLabel : 'Confirm' })] })] })) : (_jsx("div", { children: _jsx(SmallYellowButton, { onClick: () => { setMessage(''); setOpen(true); }, children: "Update" }) })), message ? _jsx("span", { style: formKitStyle.muted, children: message }) : null, asking && (_jsx(PasswordPromptDialog, { title: title, message: "Enter your wallet password to confirm.", confirmLabel: "Confirm", onClose: () => setAsking(false), onConfirm: async (password) => {
                    await save(password, value.trim(), oldValue.trim());
                    close();
                    setMessage('Saved.');
                } }))] }));
}
const RECOVERY_PHRASE_INFO = 'Your Secret Recovery Phrase is always required to recover this wallet and cannot be switched off. With it, any ONE of the methods below recovers the wallet if you forget your password.';
const RECOVERY_CODE_INFO = 'A one-time recovery code you keep. With your Secret Recovery Phrase it recovers the wallet if you forget your password. Tick it to set one up under Update One-Time Recovery Code.';
const RECOVERY_OTHER_INFO = 'More ways to recover with your Secret Recovery Phrase: a recovery file or paper key, or a passkey. Tick it to add one under Recovery Methods.';
/** The Seed Phrase Recovery Settings page: reveal the seed phrase. */
function SeedPhraseRows({ api }) {
    return (_jsx(_Fragment, { children: api.revealPhrase && _jsx("div", { style: configSectionStyle.revealGroup, children: _jsx(RevealRow, { title: "Reveal Seed Phrase", hint: "The phrase restores every account of this wallet.", dialogTitle: "Reveal Secret Recovery Phrase", dialogMessage: "Anyone with this phrase controls every account. Enter your wallet password to continue.", note: { heading: 'Stored only on this device', lines: LOCAL_STORAGE_WARNING }, reveal: (password) => api.revealPhrase(password) }) }) }));
}
/** Replace the one-time recovery code (a wallet that already has one). */
/**
 * 2026-12-04 (owner): ONE page for the one-time recovery code. A wallet that has none sets it up here (the phrase and a code, shown once, saved as the wallet's recovery methods); a wallet that has one can replace it.
 */
function RecoveryCodePage({ api }) {
    const [has, setHas] = useState(undefined);
    useEffect(() => {
        if (!api.recoveryStatus) {
            setHas(!!api.updateRecoveryCode);
            return;
        }
        void api.recoveryStatus().then((status) => setHas(status.code)).catch(() => setHas(!!api.updateRecoveryCode));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    if (has === undefined)
        return null;
    if (!has && api.recoverySetup)
        return _jsx(RecoverySetupPanel, { api: api });
    return api.updateRecoveryCode ? _jsx("div", { style: configSectionStyle.securityColumn, children: _jsx(RecoveryCodeRows, { api: api }) }) : null;
}
function RecoveryCodeRows({ api }) {
    return (_jsx(_Fragment, { children: api.updateRecoveryCode && (_jsx("div", { style: configSectionStyle.revealGroup, children: _jsx(UpdateRow, { title: "Update One-Time Recovery Code", hint: "Replaces the one-time recovery code. The old code stops working.", newLabel: "New one-time recovery code", generate: createRecoveryCode, check: (v) => recoveryCodeProblem(v), badLabel: "Bad Code", save: (password, value) => api.updateRecoveryCode(password, value) }) })) }));
}
/**
 * 2026-12-04 (owner): Wallet Recovery Security is a check box list of the recovery methods (like the sign-in options): the seed phrase (always), the one-time recovery code and the other methods (ticked once they are set up; ticking one that is not opens
 * Recovery Settings). The settings themselves (reveal the phrase, update the code) are the Recovery Settings page under Manage Security Options: `view="settings"`.
 */
/**
 * 2026-12-04 (owner: "put it back, in a panel under Manage Security Options"): the Set Up Wallet Recovery screen that used to follow login. The password is asked first, then the Secret Recovery Phrase is shown with a one-time recovery code you can choose yourself
 * (or generate); both are kept as the wallet's two recovery methods once you confirm each is saved. A wallet that already has both says so. The secrets leave the screen when it is hidden or after a few minutes.
 */
function RecoverySetupPanel({ api }) {
    const setup = api.recoverySetup;
    const [done, setDone] = useState(undefined);
    const [password, setPassword] = useState('');
    const [phrase, setPhrase] = useState('');
    const [code, setCode] = useState('');
    const [phraseSaved, setPhraseSaved] = useState(false);
    const [codeSaved, setCodeSaved] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => { void api.recoveryStatus?.().then((s) => setDone(s.code)).catch(() => setDone(false)); }, []);
    const clear = () => { setPhrase(''); setCode(''); setPassword(''); setPhraseSaved(false); setCodeSaved(false); };
    useSecretClearing(!!phrase, clear, NEW_PHRASE_SHOWN_MAX_MS);
    const problem = code.trim() ? recoveryCodeProblem(code) : 'Type a one-time recovery code, or press Generate.';
    const prepare = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            const made = await setup.prepare(password);
            setPhrase(made.phrase);
            setCode(made.code);
            setPhraseSaved(false);
            setCodeSaved(false);
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Recovery setup could not start.');
        }
        finally {
            setBusy(false);
        }
    };
    const finish = async () => {
        setBusy(true);
        setError('');
        try {
            await setup.enable(password, code.trim());
            clear();
            setDone(true);
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Recovery setup could not be saved.');
        }
        finally {
            setBusy(false);
        }
    };
    return (_jsxs("div", { id: "WALLET_RECOVERY_SETUP", style: configSectionStyle.securityColumn, children: [_jsx("p", { style: formKitStyle.heading, children: "Set Up Wallet Recovery" }), done === true && _jsx("p", { id: "WALLET_RECOVERY_SETUP_DONE", style: formKitStyle.muted, children: "Wallet recovery is set up: your Secret Recovery Phrase and a one-time recovery code recover this wallet together. To change the code, use Update One-Time Recovery Code." }), done === false && !phrase && (_jsxs("form", { onSubmit: (e) => void prepare(e), style: formKitStyle.box(0), children: [_jsx("p", { style: formKitStyle.muted, children: "Save both your Secret Recovery Phrase and a one-time recovery code. Together they can change the password while keeping every account. Enter your wallet password to show them." }), _jsx(PasswordField, { placeholder: "Current wallet password", ariaLabel: "Current wallet password", autoComplete: "current-password", value: password, onChange: setPassword }), _jsx("button", { type: "submit", id: "WALLET_RECOVERY_SETUP_SHOW", disabled: busy || !password, style: formKitStyle.primaryDim(busy || !password), children: busy ? 'Checking…' : 'Show recovery materials' })] })), done === false && !!phrase && (_jsxs("div", { style: formKitStyle.box(0), children: [_jsx("p", { style: formKitStyle.muted, children: "Secret Recovery Phrase" }), _jsx("textarea", { id: "WALLET_RECOVERY_SETUP_PHRASE", readOnly: true, value: phrase, rows: 3, style: formKitStyle.inputNoResize }), _jsx("p", { style: formKitStyle.muted, children: "One-time recovery code: type your own (at least 4 letters or digits, 3 different characters) or generate one." }), _jsxs("div", { style: formKitStyle.codeRow, children: [_jsx("input", { id: "WALLET_RECOVERY_SETUP_CODE", type: "text", autoComplete: "off", "aria-label": "One-time recovery code", value: code, onChange: (e) => setCode(e.target.value), style: formKitStyle.codeInput }), _jsxs("button", { type: "button", id: "WALLET_RECOVERY_SETUP_GENERATE", style: formKitStyle.generateButton, onClick: () => setCode(createRecoveryCode()), children: ["Generate", _jsx("br", {}), "Recovery"] })] }), problem && _jsx("p", { style: formKitStyle.error, children: problem }), _jsxs("label", { style: configSectionStyle.accessRequiredRow, children: [_jsx("input", { id: "WALLET_RECOVERY_SETUP_PHRASE_SAVED", type: "checkbox", checked: phraseSaved, style: configSectionStyle.accessRequiredBox, onChange: (e) => setPhraseSaved(e.target.checked) }), " I saved the phrase securely."] }), _jsxs("label", { style: configSectionStyle.accessRequiredRow, children: [_jsx("input", { id: "WALLET_RECOVERY_SETUP_CODE_SAVED", type: "checkbox", checked: codeSaved, style: configSectionStyle.accessRequiredBox, onChange: (e) => setCodeSaved(e.target.checked) }), " I saved the recovery code separately."] }), _jsx("button", { type: "button", id: "WALLET_RECOVERY_SETUP_FINISH", disabled: busy || !phraseSaved || !codeSaved || !!problem, style: formKitStyle.primaryDim(busy || !phraseSaved || !codeSaved || !!problem), onClick: () => void finish(), children: busy ? 'Saving…' : 'Finish recovery setup' }), _jsx("button", { type: "button", id: "WALLET_RECOVERY_SETUP_HIDE", disabled: busy, style: formKitStyle.ghost, onClick: clear, children: "Hide these materials" })] })), error && _jsx("p", { role: "alert", style: formKitStyle.error, children: error })] }));
}
export default function WalletSecuritySection({ api, view = 'status', host }) {
    const [bodyShown, setBodyShown] = useState(false);
    const [infoShown, setInfoShown] = useState(false);
    // opening the Wallet Security section asks for the wallet password first (the section row calls requestSecurityOpen); the dialog is this component's, which stays mounted while the section is closed
    const [gate, setGate] = useState(undefined);
    const [status, setStatus] = useState({ code: false, other: false });
    const readStatus = () => { void api.recoveryStatus?.().then(setStatus).catch(() => undefined); };
    useEffect(() => {
        if (view !== 'status')
            return undefined;
        readStatus();
        return onSecuritySectionOpened(() => { setBodyShown(false); readStatus(); });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [view]);
    const canVerify = !!api.revealPhrase;
    useEffect(() => (view === 'status' && canVerify ? registerSecurityGate((answer) => setGate(() => answer)) : undefined), [canVerify, view]);
    const canUpdate = !!api.updateRecoveryCode;
    if (view === 'methods')
        return api.methods ? _jsx(RecoveryMethodsPanel, { api: api.methods, credentials: host?.credentials, accountLabel: host?.accountLabel }) : null;
    if (view === 'code')
        return api.updateRecoveryCode || api.recoverySetup ? _jsx(RecoveryCodePage, { api: api }) : null;
    if (!api.revealPhrase && !canUpdate)
        return null;
    if (view === 'settings')
        return _jsx("div", { style: configSectionStyle.securityColumn, children: _jsx(SeedPhraseRows, { api: api }) });
    return (_jsxs("div", { style: configSectionStyle.securityColumn, children: [gate && (_jsx(PasswordPromptDialog, { title: "Wallet Security", message: "Enter your wallet password to open Wallet Security.", confirmLabel: "Open", onClose: () => { gate(false); setGate(undefined); }, onConfirm: async (password) => {
                    await api.revealPhrase(password);
                    gate(true);
                    setGate(undefined);
                } })), _jsxs("div", { style: configSectionStyle.revealGroupTitleRow, children: [_jsxs("span", { style: configSectionStyle.revealGroupTitle, children: ["Wallet Recovery Security", ' ', _jsx("button", { type: "button", id: "WALLET_RECOVERY_INFO", "aria-label": "About Wallet Recovery Security", "aria-expanded": infoShown, onClick: () => setInfoShown((v) => !v), style: recoveryPhraseStyle.optionInfo, children: _jsx("img", { src: STATIC_INFO_ICON_URL, alt: "Info", style: recoveryPhraseStyle.optionInfoImage }) })] }), _jsx("button", { type: "button", "aria-label": bodyShown ? 'Hide the recovery options' : 'Show the recovery options', "aria-expanded": bodyShown, onClick: () => setBodyShown((v) => !v), style: recoveryPhraseStyle.chevronButton, children: bodyShown ? _jsx(ChevronUp, { size: 18 }) : _jsx(ChevronDown, { size: 18 }) })] }), infoShown && _jsx("p", { id: "WALLET_RECOVERY_INFO_TEXT", style: formKitStyle.muted, children: RECOVERY_PHRASE_INFO }), bodyShown && (_jsx("div", { id: "WALLET_RECOVERY_OPTIONS", style: configSectionStyle.manageGroup, children: api.recoveryStatus && (_jsxs(_Fragment, { children: [_jsx(OptionTitle, { id: "WALLET_RECOVERY_CODE", title: "Use one-time recovery code", info: RECOVERY_CODE_INFO, active: { checked: status.code, disabled: status.code, onChange: (on) => { if (on)
                                    openRecoverySettings(); } } }), _jsx(OptionTitle, { id: "WALLET_RECOVERY_OTHER", title: "Use other recovery methods", info: RECOVERY_OTHER_INFO, active: { checked: status.other, disabled: status.other, onChange: (on) => { if (on)
                                    openRecoveryMethods(); } } })] })) }))] }));
}
