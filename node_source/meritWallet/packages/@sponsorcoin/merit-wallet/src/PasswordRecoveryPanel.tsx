'use client';

import { passwordRecoveryStyle } from '@sponsorcoin/spcoin-common/styles';
import PasswordField from './PasswordField';
import React, { useEffect, useMemo, useState } from 'react';
import { isValidMnemonic, normalizeMnemonic, firstAddressOfMnemonic } from './vault/walletAccounts';
import { MIN_WALLET_PASSWORD_LENGTH } from './session/walletSession';
import { meritDebug } from './debug/debugStore';
import type { RecoveryMethodInput } from './vault/vaultCrypto';

type Mode = 'whole-vault' | 'phrase-only';

export default function PasswordRecoveryPanel({ recover, availableMethods = [], recoverLegacy, onCancel, onRecovered }: {
  recover(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
  availableMethods?: Array<{ id: string; type: string }>;
  recoverLegacy?: (phrase: string, newPassword: string) => Promise<void>;
  onCancel(): void;
  onRecovered(): void;
}) {
  const [phrase, setPhrase] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<Mode>('whole-vault');
  const wholeVaultAvailable = availableMethods.some((method) => method.id === 'phrase' && method.type === 'phrase')
    && availableMethods.some((method) => method.id === 'recovery-code' && method.type === 'recovery-code');
  useEffect(() => {
    meritDebug.log('passwordRecovery', `form opened; wholeVaultAvailable=${wholeVaultAvailable}; methods=${availableMethods.map(({ type }) => type).join(',') || 'none'}`);
  }, [wholeVaultAvailable, availableMethods]);
  const normalized = useMemo(() => normalizeMnemonic(phrase), [phrase]);
  const [validPhrase, setValidPhrase] = useState(false);
  useEffect(() => {
    let current = true;
    setValidPhrase(false);
    void isValidMnemonic(normalized).then((valid) => { if (current) setValidPhrase(valid); });
    return () => { current = false; };
  }, [normalized]);
  const address = useMemo(() => {
    if (!normalized || !validPhrase) return '';
    try { return firstAddressOfMnemonic(normalized); } catch { return ''; }
  }, [normalized, validPhrase]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const missing: string[] = [];
    if (!address) missing.push('valid-recovery-phrase');
    if (password.length < MIN_WALLET_PASSWORD_LENGTH) missing.push('new-password-too-short');
    if (password !== confirm) missing.push('password-confirmation-mismatch');
    if (!acknowledged) missing.push('address-confirmation-required');
    if (mode === 'whole-vault' && !wholeVaultAvailable) missing.push('whole-vault-recovery-not-enrolled');
    if (mode === 'whole-vault' && !recoveryCode.trim()) missing.push('recovery-code-required');
    if (mode === 'phrase-only' && !recoverLegacy) missing.push('legacy-rebuild-unavailable');
    if (busy) missing.push('recovery-already-in-progress');
    if (missing.length) {
      meritDebug.log('passwordRecovery', `submit blocked; mode=${mode}; reasons=${missing.join(',')}`);
      return;
    }
    setBusy(true);
    setError('');
    meritDebug.log('passwordRecovery', `submit started; mode=${mode}; methodTypes=${mode === 'whole-vault' ? 'phrase,recovery-code' : 'phrase'}`);
    const operation = Promise.resolve().then(() => mode === 'whole-vault'
      ? recover([
          { id: 'phrase', type: 'phrase', secret: normalized },
          { id: 'recovery-code', type: 'recovery-code', secret: recoveryCode },
        ], password)
      : recoverLegacy!(normalized, password));
    void operation.then(() => {
      meritDebug.log('passwordRecovery', `submit succeeded; mode=${mode}`);
      onRecovered();
    }).catch((cause: unknown) => {
      const message = cause instanceof Error ? cause.message : 'Wallet recovery failed.';
      const safeMessage = message.replace(/\b[0-9A-F]{64}\b/gi, '[redacted]').replace(/(?:\b[a-z]+\s+){11,23}[a-z]+/gi, '[redacted phrase]');
      meritDebug.log('passwordRecovery', `submit failed; mode=${mode}; error=${safeMessage}`);
      setError(message);
    }).finally(() => setBusy(false));
  };

  return <form id="WALLET_PASSWORD_RECOVERY" onSubmit={submit} style={passwordRecoveryStyle.form}>
    <p style={passwordRecoveryStyle.title}>Recover wallet access</p>
    <p style={passwordRecoveryStyle.intro}>Choose the recovery path for this wallet.</p>

    {wholeVaultAvailable ? <button type="button" aria-pressed={mode === 'whole-vault'} onClick={() => { setMode('whole-vault'); setAcknowledged(false); }} style={passwordRecoveryStyle.wholeVaultChoice(mode === 'whole-vault')}>
      <span style={passwordRecoveryStyle.labelRow}>Secret Recovery Phrase + recovery code <span style={passwordRecoveryStyle.tagGood}>Whole-vault recovery</span></span>
      <span style={passwordRecoveryStyle.detailBlock}>Both methods are required. This changes the password while preserving the existing encrypted vault, including imported accounts and settings.</span>
    </button> : <div style={passwordRecoveryStyle.card}>
      <span style={passwordRecoveryStyle.labelRow}>Whole-vault recovery <span style={passwordRecoveryStyle.tagWarn}>Not set up</span></span>
      <p style={passwordRecoveryStyle.detail}>This wallet has no enrolled recovery shares. Phrase-only recovery rebuilds the wallet and may omit imported accounts and settings.</p>
    </div>}

    <div style={passwordRecoveryStyle.card}>
      <span style={passwordRecoveryStyle.labelRow}>Email <span style={passwordRecoveryStyle.tagWarn}>Not available</span></span>
      <p style={passwordRecoveryStyle.detail}>The optional email is stored locally. This app does not send recovery emails.</p>
    </div>
    <div style={passwordRecoveryStyle.card}>
      <span style={passwordRecoveryStyle.labelRow}>Passkey or authenticator app <span style={passwordRecoveryStyle.tagWarn}>Sign-in check</span></span>
      <p style={passwordRecoveryStyle.detail}>These are not yet enrolled as vault-recovery methods.</p>
    </div>

    <>
      <p style={passwordRecoveryStyle.introTop}>Enter both methods saved during wallet setup. Check the derived address against one you recognize.</p>
      <textarea aria-label="Secret Recovery Phrase" autoComplete="off" placeholder="Secret Recovery Phrase" value={phrase} onChange={(event) => setPhrase(event.target.value)} rows={3} style={passwordRecoveryStyle.textarea} />
    </>
    {mode === 'whole-vault' && wholeVaultAvailable ? <input aria-label="One-time recovery code" autoComplete="off" placeholder="One-time recovery code" value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} style={passwordRecoveryStyle.input} /> : null}
    {recoverLegacy ? <button type="button" onClick={() => { setMode((current) => current === 'whole-vault' ? 'phrase-only' : 'whole-vault'); setAcknowledged(false); }} aria-pressed={mode === 'phrase-only'} style={passwordRecoveryStyle.phraseOnlyChoice(mode === 'phrase-only')}>
      <span style={passwordRecoveryStyle.labelRow}>Secret Recovery Phrase only <span style={passwordRecoveryStyle.tagWarn}>Legacy rebuild</span></span>
      <span style={passwordRecoveryStyle.detailBlock}>This replaces the vault and can lose imported accounts and wallet settings.</span>
    </button> : null}
    {mode === 'phrase-only' ? <p style={passwordRecoveryStyle.warn}>This rebuilds the wallet from the phrase. It cannot restore imported private keys or all settings. Use only when you cannot access the original vault.</p> : null}

    {address ? <p style={passwordRecoveryStyle.address}>First account: {address}</p> : phrase.trim() ? <p style={passwordRecoveryStyle.problem}>That recovery phrase is not valid.</p> : null}
    <PasswordField autoComplete="new-password" ariaLabel="New password" placeholder="New password" value={password} onChange={setPassword} style={passwordRecoveryStyle.input} />
    <PasswordField autoComplete="new-password" ariaLabel="Confirm new password" placeholder="Confirm new password" value={confirm} onChange={setConfirm} style={passwordRecoveryStyle.input} />
    {password && password.length < MIN_WALLET_PASSWORD_LENGTH ? <p style={passwordRecoveryStyle.problem}>Password must be at least {MIN_WALLET_PASSWORD_LENGTH} characters.</p> : null}
    {confirm && password !== confirm ? <p style={passwordRecoveryStyle.problem}>Passwords do not match.</p> : null}
    <label style={passwordRecoveryStyle.ackRow}>
      <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} style={passwordRecoveryStyle.ackBox} />
      {mode === 'whole-vault' ? 'I checked the address and understand both enrolled recovery methods are required.' : 'I understand this rebuild may not restore imported accounts or wallet settings.'}
    </label>
    {error ? <p role="alert" style={passwordRecoveryStyle.alert}>{error}</p> : null}
    <button type="submit" disabled={busy || !address || password.length < MIN_WALLET_PASSWORD_LENGTH || password !== confirm || !acknowledged || (mode === 'whole-vault' && (!wholeVaultAvailable || !recoveryCode.trim())) || (mode === 'phrase-only' && !recoverLegacy)} style={passwordRecoveryStyle.submit(busy || !address || password.length < MIN_WALLET_PASSWORD_LENGTH || password !== confirm || !acknowledged || (mode === 'whole-vault' && !wholeVaultAvailable))}>
      {busy ? 'Recovering...' : mode === 'whole-vault' ? 'Recover existing vault' : 'Rebuild from phrase'}
    </button>
    <button type="button" onClick={onCancel} disabled={busy} style={passwordRecoveryStyle.cancel}>Back to login</button>
  </form>;
}
