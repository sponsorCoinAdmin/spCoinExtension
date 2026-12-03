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
import { useState } from 'react';
import { useCopyFeedback } from './platform/useCopyFeedback';
import { SmallYellowButton } from '@sponsorcoin/spcoin-panels';
import PasswordPromptDialog from './PasswordPromptDialog';
import { SECRET_SHOWN_MAX_MS, useSecretClearing } from './security/secretClearing';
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
export default function WalletSecuritySection({ api }) {
    return (_jsx("div", { style: configSectionStyle.securityColumn, children: api.revealPhrase && (_jsx(RevealRow, { title: "Security \u2014 Reveal Secret Recovery Phrase", hint: "The phrase restores every account of this wallet.", dialogTitle: "Reveal Secret Recovery Phrase", dialogMessage: "Anyone with this phrase controls every account. Enter your wallet password to continue.", note: { heading: 'Stored only on this device', lines: LOCAL_STORAGE_WARNING }, reveal: (password) => api.revealPhrase(password) })) }));
}
