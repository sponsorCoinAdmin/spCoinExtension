// File: src/SecuritySetupScreen.tsx
//
// 2026-11-13 (owner request: "put all the options on this page with a checkbox in front of each; unchecked: do not expand it; checked: open it; this is also the screen the Config option check opens to set up"):
// the ONE sign-in options screen. First-run setup shows it as the third page (password -> Secret Recovery Phrase -> this -> warning, with Skip / Continue), and Config -> Security shows the same screen (no Skip button).
// Every option is a check box row: unticked it is just its title; ticked it opens. Ticking one that is not set up opens its setup; ticking one that is set up switches it on; unticking switches it off (the setup is kept).
// The password is always on. The host supplies what is kept and checked (enrollTotp / enrollPasskey / signIn); an option the host does not supply is not offered.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { configSectionStyle, formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { useEffect, useState } from 'react';
import { onSecuritySectionOpened, openWhenAllowed } from './security/securityGate';
import { passkeysSupported } from './security/passkey';
import { generateTotpSecret } from './security/totp';
import { AccessRequiredCheckbox, AuthenticatorSetupBody, HeadingWithInfo, SIGN_IN_SECURITY_INFO, muted, OptionTitle, PASSKEY_INFO, PASSWORD_INFO, PasskeySetupBody, TOTP_INFO, totpSteps } from './securitySetupParts';
export { OptionTitle, PASSKEY_INFO, TOTP_INFO } from './securitySetupParts';
export default function SecuritySetupScreen({ enrollTotp, enrollPasskey, credentials, accountLabel = 'Merit Wallet', signIn, onDone, makeSecret = generateTotpSecret, onOpenSetup }) {
    const host = { enrollTotp, enrollPasskey, credentials, accountLabel, signIn };
    const [, setTick] = useState(0);
    const refresh = () => setTick((n) => n + 1);
    // which rows are open (first-run setup: pressing a name opens its setup under it; the password's settings start open; the check boxes only say whether a method is active)
    const [open, setOpen] = useState({ passkey: false, totp: false });
    const [localDone, setLocalDone] = useState({ passkey: false, totp: false });
    // 2026-12-03 (owner): the chevron on the last option hides everything above it and the account buttons below it (Config only). Coming back from a setup page leaves it open (2026-12-04).
    const [listShown, setListShown] = useState(false);
    const listHidden = !onDone && !listShown;
    useEffect(() => onSecuritySectionOpened(() => { setListShown(false); }), []);
    const canPasskey = !!enrollPasskey && !!credentials && passkeysSupported(credentials);
    const enrolled = (key) => (signIn ? signIn.enrolled()[key] : localDone[key]);
    const active = (key) => (signIn ? signIn.options()[key] : localDone[key]);
    // pressing a name: Config opens the option's own page; first-run setup opens or closes its setup under the row
    const toggleOpen = (key) => {
        if (onOpenSetup)
            return onOpenSetup(key);
        setOpen((previous) => ({ ...previous, [key]: !previous[key] }));
    };
    // the check box: switch a method on or off. A method that is not set up cannot be on, so ticking it opens its setup (it turns on when the setup finishes).
    const setActive = (key, on) => {
        if (!on) {
            signIn?.setOption(key, false);
            if (!signIn)
                setLocalDone((previous) => ({ ...previous, [key]: false }));
        }
        else if (enrolled(key)) {
            signIn?.setOption(key, true);
        }
        else if (onOpenSetup) {
            onOpenSetup(key);
        }
        else {
            setOpen((previous) => ({ ...previous, [key]: true }));
        }
        refresh();
    };
    const markEnrolled = (key) => { setLocalDone((previous) => ({ ...previous, [key]: true })); refresh(); };
    const anyEnrolled = enrolled('passkey') || enrolled('totp');
    const inlineSetup = !onOpenSetup;
    return (_jsxs("div", { id: "WALLET_ONBOARDING_SECURITY", style: onDone ? formKitStyle.scrollBox(12) : configSectionStyle.signInBox(listHidden), children: [onDone ? (_jsx("div", { style: configSectionStyle.revealGroupTitleRow, children: _jsx("p", { style: formKitStyle.heading, children: "Protect your wallet (optional)" }) })) : (_jsx(HeadingWithInfo, { id: "WALLET_SIGN_IN_SECURITY_INFO", title: "Sign In Security", info: SIGN_IN_SECURITY_INFO, open: listShown, onToggle: () => (listShown ? setListShown(false) : openWhenAllowed('signIn', () => setListShown(true))) })), !listHidden && (_jsxs("div", { id: "WALLET_SIGN_IN_OPTIONS", style: configSectionStyle.signInBody(!onDone), children: [!onDone && _jsx(AccessRequiredCheckbox, { accessKey: "signIn" }), _jsxs("p", { style: muted, children: ["Choose what the wallet asks for when you unlock it. A second step proves it is really you, so a password alone is not enough. Press an option's name to open it and set it up; its box says whether it is active.", onDone ? ' You can change these later in Config, Security.' : ''] }), _jsx(OptionTitle, { id: "WALLET_SIGN_IN_PASSWORD", title: "Use password", info: PASSWORD_INFO, active: { checked: true, disabled: true, onChange: () => undefined } }), enrollPasskey && (_jsxs(_Fragment, { children: [_jsx(OptionTitle, { id: "WALLET_SIGN_IN_PASSKEY", title: canPasskey ? 'Use passkey (fingerprint or face unlock)' : 'Use passkey (not available in this browser)', info: PASSKEY_INFO, expanded: inlineSetup ? open.passkey : undefined, onToggle: () => toggleOpen('passkey'), active: { checked: active('passkey'), disabled: !canPasskey, onChange: (on) => setActive('passkey', on) } }), inlineSetup && open.passkey && _jsx(PasskeySetupBody, { host: host, onEnrolled: () => markEnrolled('passkey') })] })), enrollTotp && (_jsxs(_Fragment, { children: [_jsx(OptionTitle, { id: "WALLET_SIGN_IN_TOTP", title: "Use authenticator app", info: TOTP_INFO, details: totpSteps, expanded: inlineSetup ? open.totp : undefined, onToggle: () => toggleOpen('totp'), active: { checked: active('totp'), onChange: (on) => setActive('totp', on) } }), inlineSetup && open.totp && _jsx(AuthenticatorSetupBody, { host: host, makeSecret: makeSecret, onEnrolled: () => markEnrolled('totp'), onClose: () => setOpen((previous) => ({ ...previous, totp: false })) })] }))] })), onDone && _jsx("button", { type: "button", id: "WALLET_SECURITY_DONE", style: formKitStyle.primaryDim(false), onClick: onDone, children: anyEnrolled ? 'Continue' : 'Skip for now' })] }));
}
