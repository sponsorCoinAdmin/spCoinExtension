// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/WalletSecuritySection.tsx
//
// 2026-10-09 -- the Config tab's "Wallet Security" content for a host whose keys live in the wallet itself (the extension's vault), written once in the package.
// The web app's WalletSecurityPanel does the same job against its server keystore; this is the vault's version, modelled on MetaMask's Security & privacy
// screen: every reveal asks for the wallet password, a revealed key stays hidden until the user chooses Show, and Copy puts it on the clipboard. Two rows:
// the active account's private key, and (as in MetaMask) the Secret Recovery Phrase. No host imports: the host passes the two reveal calls.
'use client';

import { configSectionStyle, formKitStyle, recoveryPhraseStyle } from '@sponsorcoin/spcoin-common/styles';
import { STATIC_INFO_ICON_URL } from '@sponsorcoin/spcoin-feeds/shared';
import { useState } from 'react';
import { useCopyFeedback } from './platform/useCopyFeedback';
import { SmallYellowButton } from '@sponsorcoin/spcoin-panels';
import PasswordPromptDialog from './PasswordPromptDialog';
import { SECRET_SHOWN_MAX_MS, useSecretClearing } from './security/secretClearing';
import { LOCAL_STORAGE_WARNING } from './SecurityWarningScreen';

export interface WalletSecurityApi {
  /** Resolve with the account's private key; throw a readable message for a wrong password. */
  revealPrivateKey(password: string, address: string): Promise<string>;
  /** Resolve with the Secret Recovery Phrase; throw a readable message for a wrong password. Omit to hide that row. */
  revealPhrase?(password: string): Promise<string>;
}

function RevealRow({
  title,
  hint,
  dialogTitle,
  dialogMessage,
  disabled,
  reveal,
  note,
}: {
  title: string;
  hint?: string;
  /** 2026-12-03 (owner): when given, an info icon follows the title; pressing it shows this note (a heading and its lines) under the row. */
  note?: { heading: string; lines: readonly string[] };
  dialogTitle: string;
  dialogMessage: string;
  disabled?: boolean;
  reveal(password: string): Promise<string>;
}) {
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
    if (!secret) return;
    copyToClipboard(secret);
  };

  return (
    <div style={configSectionStyle.revealRow}>
      <span style={configSectionStyle.revealTitle}>
        {title}
        {note ? (
          <button type="button" aria-label={`About ${title}`} aria-expanded={noteOpen} title={note.heading} onClick={() => setNoteOpen((open) => !open)} style={recoveryPhraseStyle.optionInfo}>
            <img src={STATIC_INFO_ICON_URL} alt="Info" style={recoveryPhraseStyle.optionInfoImage} />
          </button>
        ) : null}
      </span>
      {note && noteOpen ? (
        <div role="note">
          <p style={formKitStyle.error}>{note.heading}</p>
          {note.lines.map((line) => <p key={line} style={formKitStyle.muted}>{line}</p>)}
        </div>
      ) : null}
      {hint && <span style={configSectionStyle.hint}>{hint}</span>}
      {secret ? (
        <>
          <div style={configSectionStyle.secretBox}>{visible ? secret : '•'.repeat(Math.min(secret.length, 48))}</div>
          <div style={configSectionStyle.buttons}>
            <SmallYellowButton onClick={() => setVisible((v) => !v)}>{visible ? 'Hide' : 'Show'}</SmallYellowButton>
            <SmallYellowButton onClick={copy}>{copied ? 'Copied' : 'Copy'}</SmallYellowButton>
            <SmallYellowButton onClick={clear}>Clear</SmallYellowButton>
          </div>
        </>
      ) : (
        <div>
          <SmallYellowButton disabled={disabled} onClick={() => setAsking(true)}>
            Reveal
          </SmallYellowButton>
        </div>
      )}
      {asking && (
        <PasswordPromptDialog
          title={dialogTitle}
          message={dialogMessage}
          confirmLabel="Reveal"
          onClose={() => setAsking(false)}
          onConfirm={async (password) => {
            const value = await reveal(password);
            setSecret(value);
            setVisible(false);
            setAsking(false);
          }}
        />
      )}
    </div>
  );
}

export default function WalletSecuritySection({ api }: { api: WalletSecurityApi }) {
  return (
    <div style={configSectionStyle.securityColumn}>
      {/* 2026-12-03 (owner): no private-key row on the Config page; an account's key is revealed from that account's own screen. */}
      {api.revealPhrase && (
        <RevealRow
          title="Security — Reveal Secret Recovery Phrase"
          hint="The phrase restores every account of this wallet."
          dialogTitle="Reveal Secret Recovery Phrase"
          dialogMessage="Anyone with this phrase controls every account. Enter your wallet password to continue."
          note={{ heading: 'Stored only on this device', lines: LOCAL_STORAGE_WARNING }}
          reveal={(password) => api.revealPhrase!(password)}
        />
      )}
    </div>
  );
}
