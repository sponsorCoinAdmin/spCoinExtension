// File: src/securitySetupParts.tsx
//
// 2026-12-04 (owner): the pieces of the sign-in options that the passkey and the authenticator app each own: the option's title row, the setup bodies, and SecuritySetupPage, the page the Config rows open (a panel pushed on the display stack:
// SECURITY_PASSKEY_PANEL / SECURITY_AUTHENTICATOR_PANEL, so Back returns to Wallet Security). First-run setup (no panels) shows the same bodies inline under their rows. State lives in the body, so closing the page drops the new key.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { configSectionStyle, formKitStyle, recoveryPhraseStyle } from '@sponsorcoin/spcoin-common/styles';
import { STATIC_INFO_ICON_URL } from '@sponsorcoin/spcoin-feeds/shared';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { usePlatform } from './platform/platform';
import { passkeysSupported, registerPasskey } from './security/passkey';
import { onSecuritySectionOpened, securityResumeActive } from './security/securityGate';
import { generateTotpSecret, otpauthUri, verifyTotp } from './security/totp';
import { qrModules, qrSvg } from './security/qr';
export const TOTP_INFO = 'An authenticator app keeps a secret key and turns it into a 6 digit code that changes every 30 seconds. When a second step is asked for, you type the current code. Someone who knows your password still cannot approve without your phone. If you lose the phone, set it up again.';
export const PASSKEY_INFO = 'A passkey is a private key held by this device, your phone or a security key, and unlocked with your fingerprint, face or screen lock. It never leaves the device and cannot be phished. Approving means unlocking the device instead of typing a code. If you lose the device, set it up again.';
export const PASSWORD_INFO = 'The password unlocks this wallet on this device and protects its keys, so it is always on and cannot be switched off.';
export const muted = formKitStyle.muted;
export const box = formKitStyle.box('12px');
const passwordCard = formKitStyle.box('12px 0 12px 12px');
/**
 * An option's header line: its name (press it to open or close the option), a check box that only says whether the method is ACTIVE, and the info icon at the end of the line (the same icon the lists use);
 * pressing the icon shows what the option is for. An option with no `expanded` (coming soon) has a plain name.
 */
export function OptionTitle({ id, title, info, details, expanded, onToggle, onOpen, active, collapse }) {
    const [shown, setShown] = useState(false);
    return (_jsxs(_Fragment, { children: [_jsxs("div", { style: recoveryPhraseStyle.titleRow, children: [_jsxs("div", { style: recoveryPhraseStyle.saveLabel, children: [expanded === undefined && !onOpen ? (_jsx("span", { style: formKitStyle.heading, children: title })) : (_jsx("button", { type: "button", id: `${id}_HEADER`, "aria-expanded": onOpen ? undefined : expanded, onClick: onOpen ?? onToggle, style: recoveryPhraseStyle.iconButton('inherit'), children: _jsx("span", { style: formKitStyle.heading, children: onOpen ? `${title} ›` : `${expanded ? '▾' : '▸'} ${title}` }) })), _jsx("button", { type: "button", id: id, "aria-label": `About ${title}`, title: info, onClick: () => setShown((open) => !open), style: recoveryPhraseStyle.optionInfo, children: _jsx("img", { src: STATIC_INFO_ICON_URL, alt: "Info", style: recoveryPhraseStyle.optionInfoImage }) }), collapse ? (_jsx("button", { type: "button", id: `${id}_COLLAPSE`, "aria-label": collapse.open ? 'Hide the options above' : 'Show the options above', "aria-expanded": collapse.open, onClick: collapse.onToggle, style: recoveryPhraseStyle.chevronButton, children: collapse.open ? _jsx(ChevronUp, { size: 18 }) : _jsx(ChevronDown, { size: 18 }) })) : null] }), _jsx("input", { type: "checkbox", id: `${id}_CHECK`, "aria-label": `${title}: active`, title: active.checked ? 'Active' : 'Not active', checked: active.checked, disabled: active.disabled, onChange: (e) => active.onChange(e.target.checked) })] }), shown && _jsx("p", { id: `${id}_TEXT`, style: muted, children: info }), shown && details] }));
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
export function AuthenticatorSetupBody({ host, onEnrolled, onClose, makeSecret = generateTotpSecret }) {
    const { enrollTotp, accountLabel = 'Merit Wallet', signIn } = host;
    const platform = usePlatform();
    const [, setTick] = useState(0);
    const [done, setDone] = useState(false);
    const enrolled = signIn ? signIn.enrolled().totp : done;
    // "Set up again" starts a new key even though the authenticator is already set up
    const [again, setAgain] = useState(false);
    const [secret, setSecret] = useState(() => (enrolled ? '' : makeSecret()));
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
        if (enrolled)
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
    return (_jsxs("div", { id: "WALLET_SECURITY_TOTP_CARD", style: box, children: [codes ? (_jsxs("div", { id: "WALLET_SECURITY_BACKUP_CODES", style: box, children: [_jsx("p", { style: formKitStyle.heading, children: "Backup codes" }), _jsx("p", { style: muted, children: "If you lose your phone, each of these codes works once in place of the authenticator's 6 digit code. They are shown only now: save them somewhere safe, away from this device." }), _jsx("div", { style: configSectionStyle.backupCodeGrid, children: codes.map((c) => _jsx("p", { style: configSectionStyle.backupCode, children: c }, c)) }), _jsxs("div", { style: configSectionStyle.totpActionRow, children: [_jsx("div", { style: configSectionStyle.totpActionCell, children: _jsx("button", { type: "button", id: "WALLET_SECURITY_BACKUP_COPY", style: formKitStyle.primaryDim(false), onClick: () => void copyCodes(), children: codesCopied ? 'Copied' : 'Copy codes' }) }), _jsx("div", { style: configSectionStyle.totpActionCell, children: _jsx("button", { type: "button", id: "WALLET_SECURITY_BACKUP_SAVED", style: formKitStyle.primaryDim(false), onClick: () => setCodes(null), children: "I saved them" }) })] })] })) : settingUp ? (_jsxs("div", { id: "WALLET_SECURITY_TOTP", style: box, children: [_jsx("p", { style: formKitStyle.heading, children: "Set up Authentication" }), _jsxs("div", { style: configSectionStyle.qrBox, children: [_jsx("p", { style: muted, children: "Scan with Your Authenticator" }), _jsx(TotpQr, { text: link }), _jsx("p", { id: "WALLET_SECURITY_TOTP_SECRET", style: configSectionStyle.totpKeyText, children: secret })] }), _jsx("a", { href: link, id: "WALLET_SECURITY_TOTP_OPEN", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); platform.openUrl(link, { sameTab: true }); setOpenTried(true); }, children: "Open in an authenticator app on this device" }), openTried && _jsx("p", { style: muted, children: "If nothing opened, this device has no authenticator app that takes the link. Scan the QR code or type the key from another device." }), _jsx("p", { style: muted, children: "Type the 6 digit code the app now shows:" }), _jsx("input", { id: "WALLET_SECURITY_TOTP_CODE", inputMode: "numeric", autoComplete: "one-time-code", maxLength: 7, placeholder: "6 digit code", value: code, onChange: (e) => setCode(e.target.value), style: formKitStyle.input }), _jsxs("div", { style: configSectionStyle.totpActionRow, children: [_jsx("div", { style: configSectionStyle.totpActionCell, children: _jsx("button", { type: "button", disabled: busy || !codeReady, style: formKitStyle.primaryDim(busy || !codeReady), onClick: () => void confirm(), children: busy ? 'Checking…' : 'Verify and add' }) }), _jsx("div", { style: configSectionStyle.totpActionCell, children: _jsx("button", { type: "button", id: "WALLET_SECURITY_TOTP_COPY_QR", style: formKitStyle.primaryDim(false), onClick: () => void copyQr(), children: qrCopied ? 'Copied' : 'Copy QR Code' }) }), _jsx("div", { style: configSectionStyle.totpActionCell, children: _jsx("button", { type: "button", id: "WALLET_SECURITY_TOTP_CANCEL", style: formKitStyle.primaryDim(false), onClick: cancel, children: "Cancel" }) })] })] })) : (_jsxs(_Fragment, { children: [_jsx("p", { id: "WALLET_SECURITY_TOTP_DONE", style: muted, children: "Authenticator app is set up. The wallet asks for its code when you unlock." }), signIn?.createBackupCodes && _jsxs("p", { id: "WALLET_SECURITY_BACKUP_LEFT", style: muted, children: [signIn.backupCodesLeft?.() ?? 0, " backup codes left."] }), signIn?.createBackupCodes && _jsx("a", { href: "#", id: "WALLET_SECURITY_BACKUP_MAKE", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); if (!busy)
                            void makeCodes(); }, children: "Make new backup codes" }), signIn?.removeTotp && _jsx("a", { href: "#", id: "WALLET_SECURITY_TOTP_REMOVE", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); if (platform.confirm?.('Remove the authenticator app and its backup codes? The wallet will stop asking for its code when you unlock.') ?? true) {
                            signIn.removeTotp?.();
                            setDone(false);
                            setSecret('');
                            setTick((n) => n + 1);
                            onEnrolled?.();
                        } }, children: "Remove authenticator app" }), _jsx("a", { href: "#", id: "WALLET_SECURITY_TOTP_ADD", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); if (!busy)
                            startAgain(); }, children: "Set up again" })] })), error && _jsx("p", { style: formKitStyle.error, children: error })] }));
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
    const add = async () => {
        setBusy(true);
        setError('');
        try {
            await enrollPasskey?.(await registerPasskey({ id: accountLabel, name: accountLabel }, credentials));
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
                                    } }, children: "Remove" })] })) }, p.credentialId))), _jsx("button", { type: "button", id: "WALLET_SECURITY_PASSKEY_ADD", disabled: busy, style: formKitStyle.ghost, onClick: () => void add(), children: busy ? 'Waiting for your device…' : 'Set up another passkey' })] })) : (_jsxs(_Fragment, { children: [_jsx("p", { style: muted, children: "Use your fingerprint, face or screen lock, or a security key, instead of typing a code. Nothing to type or remember." }), _jsx("button", { type: "button", id: "WALLET_SECURITY_PASSKEY_ADD", disabled: busy, style: formKitStyle.ghost, onClick: () => void add(), children: busy ? 'Waiting for your device…' : 'Set up passkey' })] })), error && _jsx("p", { style: formKitStyle.error, children: error })] }));
}
/** The page a Config row opens: the option's title row (its info icon and an "active" check box that works once it is set up) over its setup body. */
export function SecuritySetupPage(props) {
    // 2026-12-04 (owner): an X in the top right corner of every security page closes it, the same as the back arrow
    return (_jsxs("div", { style: configSectionStyle.securityPageFrame, children: [_jsx("button", { type: "button", id: "WALLET_SECURITY_PAGE_CLOSE", "aria-label": "Close", title: "Close", onClick: props.onClose, style: configSectionStyle.securityPageClose, children: _jsx(X, { size: 16 }) }), _jsx(SecuritySetupPageBody, { ...props })] }));
}
function SecuritySetupPageBody({ kind, host, onClose, makeSecret, passwordContent, recoveryContent, codeContent, methodsContent }) {
    if (kind === 'methods') {
        return (_jsx("div", { id: "RECOVERY_METHODS", "data-panel": "RECOVERY_METHODS", style: box, children: methodsContent }));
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
    return _jsx(SecurityOptionPage, { kind: kind, host: host, onClose: onClose, makeSecret: makeSecret });
}
function SecurityOptionPage({ kind, host, onClose, makeSecret }) {
    const [, setTick] = useState(0);
    const [localOn, setLocalOn] = useState(false);
    const { signIn } = host;
    const totp = kind === 'totp';
    const enrolled = signIn ? signIn.enrolled()[kind] : localOn;
    const active = signIn ? signIn.options()[kind] : localOn;
    const supported = totp || (!!host.credentials && passkeysSupported(host.credentials));
    const refresh = () => setTick((n) => n + 1);
    return (_jsxs("div", { id: totp ? 'SECURITY_AUTHENTICATOR_PANEL' : 'SECURITY_PASSKEY_PANEL', "data-panel": totp ? 'SECURITY_AUTHENTICATOR_PANEL' : 'SECURITY_PASSKEY_PANEL', style: box, children: [_jsx(OptionTitle, { id: totp ? 'WALLET_SIGN_IN_TOTP' : 'WALLET_SIGN_IN_PASSKEY', title: totp ? 'Use authenticator app' : supported ? 'Use passkey (fingerprint or face unlock)' : 'Use passkey (not available in this browser)', info: totp ? TOTP_INFO : PASSKEY_INFO, details: totp ? totpSteps : undefined, active: { checked: active, disabled: !enrolled, onChange: (on) => { signIn?.setOption(kind, on); refresh(); } } }), totp ? _jsx(AuthenticatorSetupBody, { host: host, makeSecret: makeSecret, onEnrolled: () => { setLocalOn(true); refresh(); }, onClose: onClose }) : _jsx(PasskeySetupBody, { host: host, onEnrolled: () => { setLocalOn(true); refresh(); } })] }));
}
export function ManageSecurityOptions({ host, onOpenSetup, showPassword = true, showRecovery = false, showRecoveryCode = false, showMethods = false }) {
    const [shown, setShown] = useState(() => securityResumeActive());
    useEffect(() => onSecuritySectionOpened(() => setShown(false)), []);
    const canPasskey = !!host.enrollPasskey && !!host.credentials && passkeysSupported(host.credentials);
    if (!host.enrollPasskey && !host.enrollTotp && !showPassword && !showRecovery && !showRecoveryCode && !showMethods)
        return null;
    return (_jsxs("div", { style: configSectionStyle.securityColumn, children: [_jsxs("div", { style: configSectionStyle.revealGroupTitleRow, children: [_jsx("p", { style: formKitStyle.heading, children: "Manage Security Options" }), _jsx("button", { type: "button", id: "WALLET_MANAGE_SECURITY_COLLAPSE", "aria-label": shown ? 'Hide Manage Security Options' : 'Show Manage Security Options', "aria-expanded": shown, onClick: () => setShown((v) => !v), style: recoveryPhraseStyle.chevronButton, children: shown ? _jsx(ChevronUp, { size: 18 }) : _jsx(ChevronDown, { size: 18 }) })] }), shown && (_jsxs("div", { style: configSectionStyle.manageGroup, children: [showPassword && (_jsx("button", { type: "button", id: "WALLET_MANAGE_PASSWORD", onClick: () => onOpenSetup('password'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "Password Settings \u203A" }) })), showRecovery && (_jsx("button", { type: "button", id: "WALLET_MANAGE_RECOVERY", onClick: () => onOpenSetup('recovery'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "Seed Phrase Recovery Settings \u203A" }) })), showMethods && (_jsx("button", { type: "button", id: "WALLET_MANAGE_METHODS", onClick: () => onOpenSetup('methods'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "Recovery Methods \u203A" }) })), showRecoveryCode && (_jsx("button", { type: "button", id: "WALLET_MANAGE_RECOVERY_CODE", onClick: () => onOpenSetup('code'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "One-Time Recovery Code \u203A" }) })), host.enrollPasskey && (canPasskey ? (_jsx("button", { type: "button", id: "WALLET_MANAGE_PASSKEY", onClick: () => onOpenSetup('passkey'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "Passkey Settings \u203A" }) })) : (_jsx("span", { id: "WALLET_MANAGE_PASSKEY", style: formKitStyle.heading, children: "Passkey Settings (not available in this browser)" }))), host.enrollTotp && (_jsx("button", { type: "button", id: "WALLET_MANAGE_TOTP", onClick: () => onOpenSetup('totp'), style: configSectionStyle.manageRow, children: _jsx("span", { style: formKitStyle.heading, children: "Authenticator Settings \u203A" }) }))] }))] }));
}
