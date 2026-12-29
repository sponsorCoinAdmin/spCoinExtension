// File: src/securitySetupParts.tsx
//
// 2026-12-04 (owner): the pieces of the sign-in options that the passkey and the authenticator app each own: the option's title row, the setup bodies, and SecuritySetupPage, the page the Config rows open (a panel pushed on the display stack:
// SECURITY_PASSKEY_PANEL / SECURITY_AUTHENTICATOR_PANEL, so Back returns to Wallet Security). First-run setup (no panels) shows the same bodies inline under their rows. State lives in the body, so closing the page drops the new key.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { configSectionStyle, formKitStyle, recoveryPhraseStyle, statusCheckBox, mergeStyle, tableDataScaleZoomStyle } from '@sponsorcoin/spcoin-common/styles';
import { useMessagePanelsScale, usePinchMessagePanels } from '@sponsorcoin/spcoin-panels';
import { STATIC_INFO_ICON_URL } from '@sponsorcoin/spcoin-feeds/shared';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { usePlatform, withPasskeyRoom } from './platform/platform';
import { passkeysSupported, registerPasskey } from './security/passkey';
import { onSecuritySectionOpened, openWhenAllowed, securityAccessStorageKey, securityResumeActive } from './security/securityGate';
import { generateTotpSecret, otpauthUri, verifyTotp } from './security/totp';
import { qrModules, qrSvg } from './security/qr';
export const TOTP_INFO = 'An authenticator app keeps a secret key and turns it into a 6 digit code that changes every 30 seconds. When a second step is asked for, you type the current code. Someone who knows your password still cannot approve without your phone. If you lose the phone, set it up again.';
export const PASSKEY_INFO = 'A passkey is a private key held by this device, your phone or a security key, and unlocked with your fingerprint, face or screen lock. It never leaves the device and cannot be phished. Approving means unlocking the device instead of typing a code. If you lose the device, set it up again.';
export const SIGN_IN_SECURITY_INFO = 'What the wallet asks for when you unlock it: your password, and optionally a second step (a passkey or an authenticator app code). A second step proves it is really you, so a password alone is not enough.';
export const MANAGE_SECURITY_INFO = 'The settings pages for this wallet: the password, the seed phrase and the ways to recover it (one-time code, recovery file or paper key, recovery passkeys), and your sign-in passkeys and authenticator app.';
export const PASSWORD_INFO = 'The password unlocks this wallet on this device and protects its keys, so it is always on and cannot be switched off.';
export const muted = formKitStyle.muted;
export const box = formKitStyle.box('12px');
const passwordCard = formKitStyle.box('12px 0 12px 12px');
/** 2026-12-05 (owner): the "Access Security Required" check box of one dropdown. Checked (the default): the wallet password is asked before the dropdown opens. It sits inside the dropdown, so it can only be changed once the dropdown is open. */
export function AccessRequiredCheckbox({ accessKey = 'manage' }) {
    const platform = usePlatform();
    const [on, setOn] = useState(() => platform.storage.get(securityAccessStorageKey(accessKey)) !== 'false');
    return (_jsxs("label", { id: `WALLET_ACCESS_REQUIRED_${accessKey}`, style: configSectionStyle.accessRequiredRowEnd, children: ["Require password to open this", _jsx("input", { type: "checkbox", checked: on, style: statusCheckBox(on), onChange: (event) => {
                    setOn(event.target.checked);
                    platform.storage.set(securityAccessStorageKey(accessKey), String(event.target.checked));
                } })] }));
}
/** 2026-12-04 (owner): a collapsible section heading laid out like Wallet Recovery Security: the title, the info icon at its end, then the chevron; pressing the icon shows or hides what the section is for under the row. */
export function HeadingWithInfo({ id, title, info, open, onToggle }) {
    const [shown, setShown] = useState(false);
    return (_jsxs(_Fragment, { children: [_jsxs("div", { style: configSectionStyle.revealGroupTitleRow, children: [_jsxs("span", { style: configSectionStyle.revealGroupTitle, children: [title, ' ', _jsx("button", { type: "button", id: id, "aria-label": `About ${title}`, "aria-expanded": shown, onClick: () => setShown((v) => !v), style: recoveryPhraseStyle.optionInfo, children: _jsx("img", { src: STATIC_INFO_ICON_URL, alt: "Info", style: recoveryPhraseStyle.optionInfoImage }) })] }), _jsx("button", { type: "button", id: `${id}_COLLAPSE`, "aria-label": open ? `Hide ${title}` : `Show ${title}`, "aria-expanded": open, onClick: onToggle, style: recoveryPhraseStyle.chevronButton, children: open ? _jsx(ChevronUp, { size: 18 }) : _jsx(ChevronDown, { size: 18 }) })] }), shown && _jsx("p", { id: `${id}_TEXT`, style: muted, children: info })] }));
}
/**
 * An option's header line: its name (press it to open or close the option), a check box that only says whether the method is ACTIVE, and the info icon at the end of the line (the same icon the lists use);
 * pressing the icon shows what the option is for. An option with no `expanded` (coming soon) has a plain name.
 */
export function OptionTitle({ id, title, info, details, expanded, onToggle, onOpen, active, collapse }) {
    const [shown, setShown] = useState(false);
    return (_jsxs(_Fragment, { children: [_jsxs("div", { style: recoveryPhraseStyle.titleRow, children: [_jsxs("div", { style: recoveryPhraseStyle.saveLabel, children: [expanded === undefined && !onOpen ? (_jsx("span", { style: formKitStyle.heading, children: title })) : (_jsx("button", { type: "button", id: `${id}_HEADER`, "aria-expanded": onOpen ? undefined : expanded, onClick: onOpen ?? onToggle, style: recoveryPhraseStyle.iconButton('inherit'), children: _jsx("span", { style: formKitStyle.heading, children: onOpen ? `${title} ›` : `${expanded ? '▾' : '▸'} ${title}` }) })), _jsx("button", { type: "button", id: id, "aria-label": `About ${title}`, title: info, onClick: () => setShown((open) => !open), style: recoveryPhraseStyle.optionInfo, children: _jsx("img", { src: STATIC_INFO_ICON_URL, alt: "Info", style: recoveryPhraseStyle.optionInfoImage }) }), collapse ? (_jsx("button", { type: "button", id: `${id}_COLLAPSE`, "aria-label": collapse.open ? 'Hide the options above' : 'Show the options above', "aria-expanded": collapse.open, onClick: collapse.onToggle, style: recoveryPhraseStyle.chevronButton, children: collapse.open ? _jsx(ChevronUp, { size: 18 }) : _jsx(ChevronDown, { size: 18 }) })) : null] }), active && _jsx("input", { type: "checkbox", id: `${id}_CHECK`, "aria-label": `${title}: active`, title: active.checked ? 'Active' : 'Not active', checked: active.checked, disabled: active.disabled, style: statusCheckBox(active.checked), onChange: (e) => active.onChange(e.target.checked) })] }), shown && _jsx("p", { id: `${id}_TEXT`, style: muted, children: info }), shown && details] }));
}
/** 2026-12-04 (owner): the setup link as a QR code an authenticator app scans (it carries the name "Merit Wallet" too). */
function TotpQr({ text }) {
    const modules = useMemo(() => qrModules(text), [text]);
    const quiet = 4;
    const total = modules.length + quiet * 2;
    let path = '';
    modules.forEach((row, y) => row.forEach((dark, x) => { if (dark)
        path += `M${x + quiet} ${y + quiet}h1v1h-1z`; }));
    return (_jsx("svg", { id: "WALLET_SECURITY_TOTP_QR", role: "img", "aria-label": "QR code for your authenticator app", viewBox: `0 0 ${total} ${total}`, shapeRendering: "crispEdges", style: configSectionStyle.qrImage, children: _jsx("path", { d: path, fill: configSectionStyle.qrInk }) }));
}
/** The steps behind the authenticator's info icon. */
export const totpSteps = (_jsxs(_Fragment, { children: [_jsx("p", { style: muted, children: "A free app on your phone (Google Authenticator, Microsoft Authenticator, 1Password or Authy) that shows a new 6 digit code every 30 seconds." }), _jsx("p", { style: muted, children: "1. Open your authenticator app and choose \"Add account\" then \"Enter a setup key\", or scan the QR code." }), _jsx("p", { style: muted, children: "2. Name the entry \"Merit Wallet\" and type or copy the key into it." })] }));
export function AuthenticatorSetupBody({ host, onEnrolled, onClose, makeSecret = generateTotpSecret, mode }) {
    const { enrollTotp, accountLabel = 'Merit Wallet', signIn } = host;
    const platform = usePlatform();
    const [, setTick] = useState(0);
    const [done, setDone] = useState(false);
    const enrolled = signIn ? signIn.enrolled().totp : done;
    // "Set up again" starts a new key even though the authenticator is already set up
    const [again, setAgain] = useState(() => mode === 'new' && enrolled);
    const [secret, setSecret] = useState(() => (mode === 'test' || (enrolled && mode !== 'new') ? '' : makeSecret()));
    const [testCode, setTestCode] = useState('');
    const [testResult, setTestResult] = useState('');
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [qrCopied, setQrCopied] = useState(false);
    const [openTried, setOpenTried] = useState(false);
    // 2026-12-04: the backup codes, shown once when they are made
    const [codes, setCodes] = useState(null);
    const [codesCopied, setCodesCopied] = useState(false);
    const settingUp = !!secret && (!enrolled || again);
    const link = otpauthUri(secret, accountLabel);
    // Copy QR Code puts the picture on the clipboard; a device that cannot gets the setup link as text instead
    const copyQr = async () => {
        try {
            if (platform.copyImage)
                await platform.copyImage(qrSvg(link));
            else
                await platform.copyText(link);
        }
        catch {
            try {
                await platform.copyText(link);
            }
            catch {
                return;
            }
        }
        setQrCopied(true);
        setTimeout(() => setQrCopied(false), 1500);
    };
    // leaving the setup drops the new key: an authenticator that is already set up stays; one that was never set up leaves
    const cancel = () => {
        setError('');
        setCode('');
        setAgain(false);
        if (mode === 'new' && onClose)
            onClose();
        else if (enrolled)
            setSecret('');
        else if (onClose)
            onClose();
        else
            setSecret(makeSecret());
    };
    const startAgain = () => {
        setError('');
        setAgain(true);
        setSecret(makeSecret());
        setCode('');
    };
    const confirm = async () => {
        setBusy(true);
        setError('');
        try {
            if (!(await verifyTotp(secret, code)))
                throw new Error('That code did not match. Check the code in your app and try again.');
            await enrollTotp?.(secret);
            const made = await signIn?.createBackupCodes?.();
            if (made)
                setCodes(made);
            setDone(true);
            setSecret('');
            setCode('');
            setAgain(false);
            onEnrolled?.();
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'The authenticator app could not be added.');
        }
        finally {
            setBusy(false);
            setTick((n) => n + 1);
        }
    };
    const test = async () => { setTestResult((await signIn?.verifyTotp?.(testCode)) ? 'ok' : 'bad'); };
    const testReady = testCode.replace(/\s/g, '').length === 6;
    const makeCodes = async () => {
        setBusy(true);
        setError('');
        try {
            const made = await signIn?.createBackupCodes?.();
            if (made)
                setCodes(made);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'The backup codes could not be made.');
        }
        finally {
            setBusy(false);
            setTick((n) => n + 1);
        }
    };
    const copyCodes = async () => {
        try {
            await platform.copyText((codes ?? []).join('\n'));
            setCodesCopied(true);
            setTimeout(() => setCodesCopied(false), 1500);
        }
        catch {
            /* the codes are on the screen to copy by hand */
        }
    };
    const codeReady = code.replace(/\s/g, '').length === 6;
    return (_jsxs("div", { id: "WALLET_SECURITY_TOTP_CARD", style: box, children: [codes ? (_jsxs("div", { id: "WALLET_SECURITY_BACKUP_CODES", style: box, children: [_jsx("p", { style: formKitStyle.heading, children: "Backup codes" }), _jsx("p", { style: muted, children: "If you lose your phone, each of these codes works once in place of the authenticator's 6 digit code. They are shown only now: save them somewhere safe, away from this device." }), _jsx("div", { style: configSectionStyle.backupCodeGrid, children: codes.map((c) => _jsx("p", { style: configSectionStyle.backupCode, children: c }, c)) }), _jsxs("div", { style: configSectionStyle.totpActionRow, children: [_jsx("div", { style: configSectionStyle.totpActionCell, children: _jsx("button", { type: "button", id: "WALLET_SECURITY_BACKUP_COPY", style: formKitStyle.primaryDim(false), onClick: () => void copyCodes(), children: codesCopied ? 'Copied' : 'Copy codes' }) }), _jsx("div", { style: configSectionStyle.totpActionCell, children: _jsx("button", { type: "button", id: "WALLET_SECURITY_BACKUP_SAVED", style: formKitStyle.primaryDim(false), onClick: () => setCodes(null), children: "I saved them" }) })] })] })) : settingUp ? (_jsxs("div", { id: "WALLET_SECURITY_TOTP", style: box, children: [_jsx("p", { style: formKitStyle.heading, children: "Set up Authentication" }), _jsxs("div", { style: configSectionStyle.qrBox, children: [_jsx("p", { style: muted, children: "Scan with Your Authenticator" }), _jsx(TotpQr, { text: link }), _jsx("p", { id: "WALLET_SECURITY_TOTP_SECRET", style: configSectionStyle.totpKeyText, children: secret })] }), _jsx("a", { href: link, id: "WALLET_SECURITY_TOTP_OPEN", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); platform.openUrl(link, { sameTab: true }); setOpenTried(true); }, children: "Open in an authenticator app on this device" }), openTried && _jsx("p", { style: muted, children: "If nothing opened, this device has no authenticator app that takes the link. Scan the QR code or type the key from another device." }), _jsx("p", { style: muted, children: "Type the 6 digit code the app now shows:" }), _jsx("input", { id: "WALLET_SECURITY_TOTP_CODE", inputMode: "numeric", autoComplete: "one-time-code", maxLength: 7, placeholder: "6 digit code", value: code, onChange: (e) => setCode(e.target.value), style: formKitStyle.input }), _jsxs("div", { style: configSectionStyle.totpActionStack, children: [_jsx("div", { style: configSectionStyle.totpActionCell, children: _jsx("button", { type: "button", disabled: busy || !codeReady, style: formKitStyle.primaryDim(busy || !codeReady), onClick: () => void confirm(), children: busy ? 'Checking…' : 'Verify and add' }) }), _jsx("div", { style: configSectionStyle.totpActionCell, children: _jsx("button", { type: "button", id: "WALLET_SECURITY_TOTP_COPY_QR", style: formKitStyle.primaryDim(false), onClick: () => void copyQr(), children: qrCopied ? 'Copied' : 'Copy QR Code' }) }), _jsx("div", { style: configSectionStyle.totpActionCell, children: _jsx("button", { type: "button", id: "WALLET_SECURITY_TOTP_CANCEL", style: formKitStyle.primaryDim(false), onClick: cancel, children: "Cancel" }) })] })] })) : (_jsxs(_Fragment, { children: [_jsx("p", { id: "WALLET_SECURITY_TOTP_DONE", style: muted, children: "Authenticator app is set up. The wallet asks for its code when you unlock." }), mode === 'test' && _jsxs(_Fragment, { children: [_jsx("p", { style: muted, children: "Type the 6 digit code your app shows now:" }), _jsx("input", { id: "WALLET_SECURITY_TOTP_TEST_CODE", inputMode: "numeric", autoComplete: "one-time-code", maxLength: 7, placeholder: "6 digit code", value: testCode, onChange: (e) => { setTestCode(e.target.value); setTestResult(''); }, style: formKitStyle.input }), _jsx("button", { type: "button", id: "WALLET_SECURITY_TOTP_TEST", disabled: !testReady, style: formKitStyle.primaryDim(!testReady), onClick: () => void test(), children: "Test code" }), testResult === 'ok' && _jsx("p", { style: muted, children: "That code is correct." }), testResult === 'bad' && _jsx("p", { style: formKitStyle.error, children: "That code did not match." })] }), signIn?.createBackupCodes && _jsxs("p", { id: "WALLET_SECURITY_BACKUP_LEFT", style: muted, children: [signIn.backupCodesLeft?.() ?? 0, " backup codes left."] }), signIn?.createBackupCodes && _jsx("a", { href: "#", id: "WALLET_SECURITY_BACKUP_MAKE", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); if (!busy)
                            void makeCodes(); }, children: "Generate 10 one-time Authentication codes" }), mode !== 'test' && _jsx("a", { href: "#", id: "WALLET_SECURITY_TOTP_ADD", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); if (!busy)
                            startAgain(); }, children: "Set up new Authentication" }), signIn?.removeTotp && _jsx("a", { href: "#", id: "WALLET_SECURITY_TOTP_REMOVE", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); if (platform.confirm?.('Remove the authenticator authorization and its backup codes? The wallet will stop asking for an authenticator code when you unlock. Your authenticator app itself is not changed.') ?? true) {
                            signIn.removeTotp?.();
                            setDone(false);
                            setSecret('');
                            setTick((n) => n + 1);
                            onEnrolled?.();
                        } }, children: "Remove Authorization" })] })), error && _jsx("p", { style: formKitStyle.error, children: error })] }));
}
/** 2026-12-28 (owner: "it should not assume I want to set up a new authentication"): the Authenticator Settings page is two dropdowns, both closed. A new key and QR code are made only when the second one is opened. */
function AuthenticatorChoices({ host, onEnrolled, makeSecret }) {
    const [open, setOpen] = useState('');
    const [added, setAdded] = useState(false);
    const enrolled = host.signIn ? host.signIn.enrolled().totp : added;
    const changed = () => { setAdded(true); onEnrolled(); };
    return (_jsxs(_Fragment, { children: [_jsx(HeadingWithInfo, { id: "WALLET_TOTP_TEST_SECTION", title: "Test authentication", info: "Check a code from the authenticator app already saved for this wallet in this browser.", open: open === 'test', onToggle: () => setOpen(open === 'test' ? '' : 'test') }), open === 'test' && (enrolled ? _jsx(AuthenticatorSetupBody, { host: host, makeSecret: makeSecret, mode: "test", onEnrolled: onEnrolled }) : _jsx("p", { id: "WALLET_TOTP_TEST_NONE", style: muted, children: "No authenticator is saved for this wallet in this browser. It is saved only after you press Verify and add." })), _jsx(HeadingWithInfo, { id: "WALLET_TOTP_NEW_SECTION", title: "Set up new authentication", info: "Makes a new key and QR code. It replaces the current authenticator once you press Verify and add.", open: open === 'new', onToggle: () => setOpen(open === 'new' ? '' : 'new') }), open === 'new' && _jsx(AuthenticatorSetupBody, { host: host, makeSecret: makeSecret, mode: "new", onEnrolled: changed, onClose: () => setOpen('') })] }));
}
export function PasskeySetupBody({ host, onEnrolled }) {
    const { enrollPasskey, credentials, accountLabel = 'Merit Wallet', signIn } = host;
    const platform = usePlatform();
    // 2026-12-04: the registered passkeys, each renamable and removable
    const [renaming, setRenaming] = useState(null);
    const listed = signIn?.passkeys?.() ?? [];
    const [, setTick] = useState(0);
    const [done, setDone] = useState(false);
    const enrolled = signIn ? signIn.enrolled().passkey : done;
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const add = async (kind = 'device') => {
        setBusy(true);
        setError('');
        try {
            const made = await withPasskeyRoom(platform, () => registerPasskey({ id: accountLabel, name: accountLabel }, credentials, undefined, kind));
            await enrollPasskey?.(kind === 'security-key' ? { ...made, name: made.name ?? 'Security key' } : made);
            setDone(true);
            onEnrolled?.();
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'The passkey could not be added.');
        }
        finally {
            setBusy(false);
            setTick((n) => n + 1);
        }
    };
    return (_jsxs("div", { id: "WALLET_SECURITY_PASSKEY_CARD", style: box, children: [enrolled ? (_jsxs(_Fragment, { children: [_jsx("p", { id: "WALLET_SECURITY_PASSKEY_DONE", style: muted, children: "Passkey is set up. The wallet asks for it when you unlock." }), listed.map((p) => (_jsx("div", { id: "WALLET_SECURITY_PASSKEY_ROW", style: configSectionStyle.passkeyRow, children: renaming?.id === p.credentialId ? (_jsxs(_Fragment, { children: [_jsx("input", { id: "WALLET_SECURITY_PASSKEY_NAME", maxLength: 40, value: renaming.name, onChange: (e) => setRenaming({ id: p.credentialId, name: e.target.value }), style: formKitStyle.input }), _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); signIn?.renamePasskey?.(p.credentialId, renaming.name); setRenaming(null); setTick((n) => n + 1); }, children: "Save" }), _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); setRenaming(null); }, children: "Cancel" })] })) : (_jsxs(_Fragment, { children: [_jsxs("span", { style: configSectionStyle.passkeyName, children: [p.name, p.addedAt ? ` (added ${new Date(p.addedAt).toLocaleDateString()})` : ''] }), signIn?.renamePasskey && _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); setRenaming({ id: p.credentialId, name: p.name }); }, children: "Rename" }), signIn?.removePasskey && _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); if (platform.confirm?.(`Remove "${p.name}"? It will no longer be accepted when you unlock.`) ?? true) {
                                        signIn.removePasskey?.(p.credentialId);
                                        setDone(false);
                                        setTick((n) => n + 1);
                                        onEnrolled?.();
                                    } }, children: "Remove" })] })) }, p.credentialId))), _jsx("button", { type: "button", id: "WALLET_SECURITY_PASSKEY_ADD", disabled: busy, style: formKitStyle.primaryDim(busy), onClick: () => void add(), children: busy ? 'Waiting for your device…' : 'Add another sign-in passkey' }), _jsx("button", { type: "button", id: "WALLET_SECURITY_SECURITY_KEY_ADD", disabled: busy, style: formKitStyle.primaryDim(busy), onClick: () => void add('security-key'), children: busy ? 'Waiting for your key…' : 'Add a security key (USB or NFC)' })] })) : (_jsxs(_Fragment, { children: [_jsx("p", { style: muted, children: "Use your fingerprint, face or screen lock, or a security key, instead of typing a code. Nothing to type or remember." }), _jsx("button", { type: "button", id: "WALLET_SECURITY_PASSKEY_ADD", disabled: busy, style: formKitStyle.primaryDim(busy), onClick: () => void add(), children: busy ? 'Waiting for your device…' : 'Add a sign-in passkey' }), _jsx("button", { type: "button", id: "WALLET_SECURITY_SECURITY_KEY_ADD", disabled: busy, style: formKitStyle.primaryDim(busy), onClick: () => void add('security-key'), children: busy ? 'Waiting for your key…' : 'Add a security key (USB or NFC)' })] })), error && _jsx("p", { style: formKitStyle.error, children: error })] }));
}
/** The page a Config row opens: the option's title row (its info icon and an "active" check box that works once it is set up) over its setup body. */
export function SecuritySetupPage(props) {
    // 2026-12-04 (owner): an X in the top right corner of every security page closes it, the same as the back arrow
    // 2026-12-28 (owner): the pages opened from Config follow the Message Panels slider, pinch and Ctrl+scroll, like the Config tab itself
    const scale = useMessagePanelsScale();
    const pinch = usePinchMessagePanels();
    return (_jsxs("div", { ref: pinch.ref, style: mergeStyle(mergeStyle(configSectionStyle.securityPageFrame, tableDataScaleZoomStyle(scale)), pinch.style), children: [_jsx("button", { type: "button", id: "WALLET_SECURITY_PAGE_CLOSE", "aria-label": "Close", title: "Close", onClick: props.onClose, style: configSectionStyle.securityPageClose, children: _jsx(X, { size: 16 }) }), _jsx(SecuritySetupPageBody, { ...props })] }));
}
function SecuritySetupPageBody({ kind, host, makeSecret, passwordContent, recoveryContent, codeContent, fileContent, passkeyRecoveryContent, questionsContent }) {
    if (kind === 'questions') {
        return (_jsx("div", { id: "RECOVERY_QUESTIONS_SETTINGS", "data-panel": "RECOVERY_QUESTIONS_SETTINGS", style: box, children: questionsContent }));
    }
    if (kind === 'passkeyRecovery') {
        return (_jsx("div", { id: "RECOVERY_PASSKEY_SETTINGS", "data-panel": "RECOVERY_PASSKEY_SETTINGS", style: box, children: passkeyRecoveryContent }));
    }
    if (kind === 'file') {
        return (_jsx("div", { id: "RECOVERY_FILE_SETTINGS", "data-panel": "RECOVERY_FILE_SETTINGS", style: box, children: fileContent }));
    }
    if (kind === 'code') {
        return (_jsx("div", { id: "RECOVERY_CODE_SETTINGS", "data-panel": "RECOVERY_CODE_SETTINGS", style: box, children: codeContent }));
    }
    if (kind === 'recovery') {
        return (_jsx("div", { id: "RECOVERY_SETTINGS", "data-panel": "RECOVERY_SETTINGS", style: box, children: recoveryContent }));
    }
    if (kind === 'password') {
        return (_jsxs("div", { id: "PASSWORD_SETTINGS", "data-panel": "PASSWORD_SETTINGS", style: box, children: [_jsx(OptionTitle, { id: "WALLET_SIGN_IN_PASSWORD", title: "Use password", info: PASSWORD_INFO, active: { checked: true, disabled: true, onChange: () => undefined } }), _jsx("div", { id: "WALLET_SIGN_IN_PASSWORD_CARD", style: passwordCard, children: passwordContent })] }));
    }
    return _jsx(SecurityOptionPage, { kind: kind, host: host, makeSecret: makeSecret });
}
function SecurityOptionPage({ kind, host, makeSecret }) {
    const [, setTick] = useState(0);
    const [, setLocalOn] = useState(false);
    const totp = kind === 'totp';
    const supported = totp || (!!host.credentials && passkeysSupported(host.credentials));
    const refresh = () => setTick((n) => n + 1);
    return (_jsxs("div", { id: totp ? 'SECURITY_AUTHENTICATOR_PANEL' : 'SECURITY_PASSKEY_PANEL', "data-panel": totp ? 'SECURITY_AUTHENTICATOR_PANEL' : 'SECURITY_PASSKEY_PANEL', style: box, children: [_jsx(OptionTitle, { id: totp ? 'WALLET_SIGN_IN_TOTP' : 'WALLET_SIGN_IN_PASSKEY', title: totp ? 'Use authenticator app' : supported ? 'Use passkey (fingerprint or face unlock)' : 'Use passkey (not available in this browser)', info: totp ? TOTP_INFO : PASSKEY_INFO, details: totp ? totpSteps : undefined }), totp ? _jsx(AuthenticatorChoices, { host: host, makeSecret: makeSecret, onEnrolled: () => { setLocalOn(true); refresh(); } }) : _jsx(PasskeySetupBody, { host: host, onEnrolled: () => { setLocalOn(true); refresh(); } })] }));
}
/**
 * 2026-12-04 (owner): the LAST entry of Wallet Security: Manage Security Options, a heading with a chevron over Password Settings, Sign-In Passkeys and Authenticator Settings, each opening its own page (a pushed panel). Collapsed on every open of Wallet Security;
 * coming back from one of the pages leaves it open.
 */
/** 2026-12-05 (owner): Password Settings and Reset Password sit at the top of Wallet Security, above the three dropdowns: the password is the base protection, not one of the optional protocols. Opening either asks for the wallet password the same way the Manage Security Options dropdown does (its "Require password to open this" setting). */
export function PasswordRows({ onOpenSetup }) {
    return (_jsxs("div", { id: "WALLET_PASSWORD_ROWS", style: configSectionStyle.passwordRows, children: [_jsx(AccessRequiredCheckbox, {}), _jsx("button", { type: "button", id: "WALLET_MANAGE_PASSWORD", onClick: () => openWhenAllowed('manage', () => onOpenSetup('password')), style: configSectionStyle.manageRow, children: _jsx("span", { style: configSectionStyle.revealGroupTitle, children: "Password Settings \u203A" }) })] }));
}
export function ManageSecurityOptions({ host, onOpenSetup, showRecovery = false, showRecoveryCode = false, showRecoveryFile = false, showRecoveryPasskey = false, showRecoveryQuestions = false }) {
    const [shown, setShown] = useState(() => securityResumeActive());
    useEffect(() => onSecuritySectionOpened(() => setShown(false)), []);
    const canPasskey = !!host.enrollPasskey && !!host.credentials && passkeysSupported(host.credentials);
    if (!host.enrollPasskey && !host.enrollTotp && !showRecovery && !showRecoveryCode && !showRecoveryFile && !showRecoveryPasskey && !showRecoveryQuestions)
        return null;
    return (_jsxs("div", { style: configSectionStyle.securityColumn, children: [_jsx(HeadingWithInfo, { id: "WALLET_MANAGE_SECURITY_INFO", title: "Manage Security Options", info: MANAGE_SECURITY_INFO, open: shown, onToggle: () => (shown ? setShown(false) : openWhenAllowed('manage', () => setShown(true))) }), shown && (_jsxs("div", { style: configSectionStyle.manageGroup, children: [_jsx("p", { id: "WALLET_MANAGE_PROTOCOLS_HEADING", style: formKitStyle.muted, children: "Available Security Protocols" }), showRecovery && (_jsx("button", { type: "button", id: "WALLET_MANAGE_RECOVERY", onClick: () => onOpenSetup('recovery'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "Seed Phrase Recovery Settings \u203A" }) })), showRecoveryCode && (_jsx("button", { type: "button", id: "WALLET_MANAGE_RECOVERY_CODE", onClick: () => onOpenSetup('code'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "One-Time Recovery Code \u203A" }) })), showRecoveryFile && (_jsx("button", { type: "button", id: "WALLET_MANAGE_RECOVERY_FILE", onClick: () => onOpenSetup('file'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "Recovery File or Paper Key \u203A" }) })), host.enrollPasskey && (canPasskey ? (_jsx("button", { type: "button", id: "WALLET_MANAGE_PASSKEY", onClick: () => onOpenSetup('passkey'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "Sign-In Passkeys (Face or Fingerprint) \u203A" }) })) : (_jsx("span", { id: "WALLET_MANAGE_PASSKEY", style: formKitStyle.heading, children: "Sign-In Passkeys (Face or Fingerprint, not available in this browser)" }))), showRecoveryPasskey && (_jsx("button", { type: "button", id: "WALLET_MANAGE_RECOVERY_PASSKEY", onClick: () => onOpenSetup('passkeyRecovery'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "Recovery Passkey \u203A" }) })), showRecoveryQuestions && (_jsx("button", { type: "button", id: "WALLET_MANAGE_RECOVERY_QUESTIONS", onClick: () => onOpenSetup('questions'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "Personal Questions \u203A" }) })), host.enrollTotp && (_jsx("button", { type: "button", id: "WALLET_MANAGE_TOTP", onClick: () => onOpenSetup('totp'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "Authenticator Settings \u203A" }) }))] }))] }));
}
