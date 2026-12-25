// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/RecoveryPhraseScreen.tsx
//
// 2026-10-13: the "Your Secret Recovery Phrase" screen, moved out of WalletOnboardingPanel so the extension's first-run flow and the web popup's first-run flow (password page -> this screen -> the wallet) show
// the same one: the words in a grid, a copy icon (words separated by commas), an "I have saved it" checkbox and Continue. The phrase is shown once; it is hidden when the page is hidden or after a time limit
// (security/secretClearing.ts), and Continue stays available then (the wallet already exists; the phrase can be shown again in Security with the password).
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { STATIC_INFO_ICON_URL } from '@sponsorcoin/spcoin-feeds/shared';
import { useState } from 'react';
import { recoveryPhraseStyle, walletPartClass, mergeStyle, tableDataScaleZoomStyle } from '@sponsorcoin/spcoin-common/styles';
import { useMessagePanelsScale, usePinchMessagePanels } from '@sponsorcoin/spcoin-panels';
import { useCopyFeedback } from './platform/useCopyFeedback';
import PanelTitle from './panels/PanelTitle';
import { NEW_PHRASE_SHOWN_MAX_MS, useSecretClearing } from './security/secretClearing';
function CopyGlyph({ copied }) {
    return copied ? (_jsx("svg", { xmlns: "http://www.w3.org/2000/svg", width: "22", height: "22", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: _jsx("polyline", { points: "20 6 9 17 4 12" }) })) : (_jsxs("svg", { xmlns: "http://www.w3.org/2000/svg", width: "22", height: "22", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: [_jsx("rect", { x: "9", y: "9", width: "13", height: "13", rx: "2", ry: "2" }), _jsx("path", { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" })] }));
}
export default function RecoveryPhraseScreen({ recoveryPhrase, recoveryCode, onContinue, autoHide = true, onBack, hideCodeText = false }) {
    const [phrase, setPhrase] = useState(recoveryPhrase);
    const [code, setCode] = useState(recoveryCode ?? '');
    const [phraseHidden, setPhraseHidden] = useState(false);
    const [saved, setSaved] = useState(false);
    const [codeSaved, setCodeSaved] = useState(false);
    const [codeHidden, setCodeHidden] = useState(false);
    const phraseCopy = useCopyFeedback();
    const codeCopy = useCopyFeedback();
    const [infoOpen, setInfoOpen] = useState(false);
    useSecretClearing(!!phrase, () => { if (autoHide) {
        setPhrase('');
        setPhraseHidden(true);
    } }, NEW_PHRASE_SHOWN_MAX_MS);
    useSecretClearing(!!code, () => { if (autoHide) {
        setCode('');
        setCodeHidden(true);
    } }, NEW_PHRASE_SHOWN_MAX_MS);
    const infoText = autoHide
        ? (phraseHidden ? 'The phrase was hidden for your safety (the page was hidden or the screen was open for a while). Your wallet is created: show the phrase again in Security, with your password.' : 'The phrase is hidden automatically if the page is hidden or this screen stays open for a while. It can be shown again in Security, with your password.')
        : 'The phrase is shown only now and is not stored, so it cannot be shown again later. Anyone who has it can take everything: keep it somewhere safe.';
    const words = phrase ? phrase.split(' ') : [];
    // 2026-12-12 (owner): this screen sizes with the Message Panels slider and a pinch / ctrl + wheel, like MESSAGE_PANEL
    const messageScale = useMessagePanelsScale();
    const pinch = usePinchMessagePanels();
    return (_jsxs("div", { id: "WALLET_ONBOARDING_PHRASE", ref: pinch.ref, style: mergeStyle(recoveryPhraseStyle.scrollBox, mergeStyle(tableDataScaleZoomStyle(messageScale), pinch.style)), children: [_jsx(PanelTitle, { title: _jsxs("span", { style: recoveryPhraseStyle.titleWithInfo, children: ["Your Secret Recovery Phrase", _jsx("button", { type: "button", id: "WALLET_ONBOARDING_PHRASE_INFO", "aria-label": "About the Secret Recovery Phrase", title: infoText, onClick: () => setInfoOpen((open) => !open), style: recoveryPhraseStyle.infoMark, children: _jsx("img", { src: STATIC_INFO_ICON_URL, alt: "", width: 14, height: 14, style: recoveryPhraseStyle.infoImage(infoOpen) }) })] }), onBackClick: onBack, hideBackButton: !onBack, hideMenuButton: true }), infoOpen && _jsx("p", { id: "WALLET_ONBOARDING_PHRASE_INFO_TEXT", style: recoveryPhraseStyle.muted, children: infoText }), _jsx("p", { style: recoveryPhraseStyle.muted, children: "Write these words down in order and keep them somewhere safe. Anyone who has them can take everything." }), !phraseHidden && _jsx("ol", { style: recoveryPhraseStyle.words, children: words.map((w, i) => _jsx("li", { style: recoveryPhraseStyle.word, children: w }, i)) }), _jsxs("div", { style: recoveryPhraseStyle.saveRow, children: [_jsxs("label", { style: recoveryPhraseStyle.saveLabel, children: [_jsx("input", { type: "checkbox", checked: saved, onChange: (e) => setSaved(e.target.checked) }), " I have saved my Secret Recovery Seed Words"] }), _jsx("button", { type: "button", title: phraseCopy.copied ? 'Copied' : 'Copy the phrase (words separated by commas)', "aria-label": "Copy Secret Recovery Phrase", onClick: () => {
                            phraseCopy.copy(words.join(','));
                        }, style: recoveryPhraseStyle.iconButton(phraseCopy.copied ? walletPartClass.phraseIcon.copied : walletPartClass.phraseIcon.idle), children: _jsx(CopyGlyph, { copied: phraseCopy.copied }) })] }), recoveryCode && _jsxs(_Fragment, { children: [!hideCodeText && !codeHidden && _jsxs(_Fragment, { children: [_jsx("p", { style: recoveryPhraseStyle.titleCentered, children: "Secret Recovery Code" }), _jsx("p", { style: recoveryPhraseStyle.codeText, children: code }), _jsx("p", { style: recoveryPhraseStyle.muted, children: "You need this code together with your Secret Recovery Seed Words to recover the existing vault and keep imported accounts and settings. Save it separately from your seed words. Merit cannot show it again." })] }), _jsxs("div", { style: recoveryPhraseStyle.saveRow, children: [_jsxs("label", { style: recoveryPhraseStyle.saveLabel, children: [_jsx("input", { type: "checkbox", checked: codeSaved, onChange: (e) => setCodeSaved(e.target.checked) }), " I have saved my Secret Recovery Code"] }), _jsx("button", { type: "button", title: codeCopy.copied ? 'Copied' : 'Copy the Secret Recovery Code', "aria-label": "Copy Secret Recovery Code", onClick: () => codeCopy.copy(`Secret Recovery Code : ${code}`), style: recoveryPhraseStyle.iconButton(codeCopy.copied ? walletPartClass.phraseIcon.copied : walletPartClass.phraseIcon.idle), children: _jsx(CopyGlyph, { copied: codeCopy.copied }) })] })] }), _jsx("button", { type: "button", disabled: (!saved && !phraseHidden) || (!!recoveryCode && !codeSaved && !codeHidden), style: recoveryPhraseStyle.primaryButton((saved || phraseHidden) && (!recoveryCode || codeSaved || codeHidden)), onClick: () => { setPhrase(''); setCode(''); setPhraseHidden(false); setCodeHidden(false); onContinue(); }, children: "Continue" })] }));
}
