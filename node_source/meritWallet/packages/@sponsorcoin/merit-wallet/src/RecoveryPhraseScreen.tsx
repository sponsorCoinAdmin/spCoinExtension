// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/RecoveryPhraseScreen.tsx
//
// 2026-10-13: the "Your Secret Recovery Phrase" screen, moved out of WalletOnboardingPanel so the extension's first-run flow and the web popup's first-run flow (password page -> this screen -> the wallet) show
// the same one: the words in a grid, a copy icon (words separated by commas), an "I have saved it" checkbox and Continue. The phrase is shown once; it is hidden when the page is hidden or after a time limit
// (security/secretClearing.ts), and Continue stays available then (the wallet already exists; the phrase can be shown again in Security with the password).
'use client';

import { STATIC_INFO_ICON_URL } from '@sponsorcoin/spcoin-feeds/shared';
import { useState } from 'react';
import { recoveryPhraseStyle, walletPartClass, mergeStyle, tableDataScaleZoomStyle } from '@sponsorcoin/spcoin-common/styles';
import { useMessagePanelsScale, usePinchMessagePanels } from '@sponsorcoin/spcoin-panels';
import { useCopyFeedback } from './platform/useCopyFeedback';
import PanelTitle from './panels/PanelTitle';
import { NEW_PHRASE_SHOWN_MAX_MS, useSecretClearing } from './security/secretClearing';


export interface RecoveryPhraseScreenProps {
  /** The space-separated words, shown once. */
  recoveryPhrase: string;
  /** A one-time second recovery factor. Shown only during first setup. */
  recoveryCode?: string;
  /** The person confirmed they saved it (the phrase is dropped from memory first). */
  onContinue(): void;
  /** Hide the words when the page is hidden or after a time limit (default true: the extension). The web wallet's first run passes false: its phrase cannot be shown again, so it must not vanish before it is saved. */
  autoHide?: boolean;
  /** Draws the back arrow at the top left. Omitted: no arrow (the wallet already exists, so going back would need the host to discard it). */
  onBack?(): void;
  /** The code was chosen or generated on the previous page, so it is not shown again here (the checkbox and the copy icon stay). */
  hideCodeText?: boolean;
}

function CopyGlyph({ copied }: { copied: boolean }) {
  return copied ? (
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
  ) : (
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
  );
}

export default function RecoveryPhraseScreen({ recoveryPhrase, recoveryCode, onContinue, autoHide = true, onBack, hideCodeText = false }: RecoveryPhraseScreenProps) {
  const [phrase, setPhrase] = useState(recoveryPhrase);
  const [code, setCode] = useState(recoveryCode ?? '');
  const [phraseHidden, setPhraseHidden] = useState(false);
  const [saved, setSaved] = useState(false);
  const [codeSaved, setCodeSaved] = useState(false);
  const [codeHidden, setCodeHidden] = useState(false);
  const phraseCopy = useCopyFeedback();
  const codeCopy = useCopyFeedback();
  const [infoOpen, setInfoOpen] = useState(false);
  useSecretClearing(!!phrase, () => { if (autoHide) { setPhrase(''); setPhraseHidden(true); } }, NEW_PHRASE_SHOWN_MAX_MS);
  useSecretClearing(!!code, () => { if (autoHide) { setCode(''); setCodeHidden(true); } }, NEW_PHRASE_SHOWN_MAX_MS);
  const infoText = autoHide
    ? (phraseHidden ? 'The phrase was hidden for your safety (the page was hidden or the screen was open for a while). Your wallet is created: show the phrase again in Security, with your password.' : 'The phrase is hidden automatically if the page is hidden or this screen stays open for a while. It can be shown again in Security, with your password.')
    : 'The phrase is shown only now and is not stored, so it cannot be shown again later. Anyone who has it can take everything: keep it somewhere safe.';
  const words = phrase ? phrase.split(' ') : [];
  // 2026-12-12 (owner): this screen sizes with the Message Panels slider and a pinch / ctrl + wheel, like MESSAGE_PANEL
  const messageScale = useMessagePanelsScale();
  const pinch = usePinchMessagePanels();
  return (
    <div id="WALLET_ONBOARDING_PHRASE" ref={pinch.ref} style={mergeStyle(recoveryPhraseStyle.scrollBox, mergeStyle(tableDataScaleZoomStyle(messageScale), pinch.style))}>
      {/* 2026-12-03 (owner): the same centered title bar as every setup panel; the info icon (info.png) is a small notation at the top right of the title text, not a button in a corner (the debug bug sits there). The back arrow is only drawn when the host gives onBack: the wallet already exists at this point. */}
      <PanelTitle
        title={
          <span style={recoveryPhraseStyle.titleWithInfo}>
            Your Secret Recovery Phrase
            <button type="button" id="WALLET_ONBOARDING_PHRASE_INFO" aria-label="About the Secret Recovery Phrase" title={infoText} onClick={() => setInfoOpen((open) => !open)} style={recoveryPhraseStyle.infoMark}>
              <img src={STATIC_INFO_ICON_URL} alt="" width={14} height={14} style={recoveryPhraseStyle.infoImage(infoOpen)} />
            </button>
          </span>
        }
        onBackClick={onBack}
        hideBackButton={!onBack}
        hideMenuButton
      />
      {infoOpen && <p id="WALLET_ONBOARDING_PHRASE_INFO_TEXT" style={recoveryPhraseStyle.muted}>{infoText}</p>}
      <p style={recoveryPhraseStyle.muted}>Write these words down in order and keep them somewhere safe. Anyone who has them can take everything.</p>
      {!phraseHidden && <ol style={recoveryPhraseStyle.words}>
        {words.map((w, i) => <li key={i} style={recoveryPhraseStyle.word}>{w}</li>)}
      </ol>}
      <div style={recoveryPhraseStyle.saveRow}>
        <label style={recoveryPhraseStyle.saveLabel}>
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I have saved my Secret Recovery Seed Words
        </label>
        <button
          type="button"
          title={phraseCopy.copied ? 'Copied' : 'Copy the phrase (words separated by commas)'}
          aria-label="Copy Secret Recovery Phrase"
          onClick={() => {
            phraseCopy.copy(words.join(','));
          }}
          style={recoveryPhraseStyle.iconButton(phraseCopy.copied ? walletPartClass.phraseIcon.copied : walletPartClass.phraseIcon.idle)}
        >
          <CopyGlyph copied={phraseCopy.copied} />
        </button>
      </div>
      {recoveryCode && <>
        {!hideCodeText && !codeHidden && <>
          <p style={recoveryPhraseStyle.titleCentered}>Secret Recovery Code</p>
          <p style={recoveryPhraseStyle.codeText}>{code}</p>
          <p style={recoveryPhraseStyle.muted}>You need this code together with your Secret Recovery Seed Words to recover the existing vault and keep imported accounts and settings. Save it separately from your seed words. Merit cannot show it again.</p>
        </>}
        <div style={recoveryPhraseStyle.saveRow}>
          <label style={recoveryPhraseStyle.saveLabel}>
            <input type="checkbox" checked={codeSaved} onChange={(e) => setCodeSaved(e.target.checked)} /> I have saved my Secret Recovery Code
          </label>
          <button type="button" title={codeCopy.copied ? 'Copied' : 'Copy the Secret Recovery Code'} aria-label="Copy Secret Recovery Code" onClick={() => codeCopy.copy(`Secret Recovery Code : ${code}`)} style={recoveryPhraseStyle.iconButton(codeCopy.copied ? walletPartClass.phraseIcon.copied : walletPartClass.phraseIcon.idle)}>
            <CopyGlyph copied={codeCopy.copied} />
          </button>
        </div>
      </>}
      <button type="button" disabled={(!saved && !phraseHidden) || (!!recoveryCode && !codeSaved && !codeHidden)} style={recoveryPhraseStyle.primaryButton((saved || phraseHidden) && (!recoveryCode || codeSaved || codeHidden))} onClick={() => { setPhrase(''); setCode(''); setPhraseHidden(false); setCodeHidden(false); onContinue(); }}>Continue</button>
    </div>
  );
}
