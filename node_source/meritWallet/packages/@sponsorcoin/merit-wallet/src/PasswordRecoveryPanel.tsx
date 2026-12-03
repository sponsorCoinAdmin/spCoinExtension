'use client';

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

  const card: React.CSSProperties = { padding: 12, borderRadius: 8, border: '1px solid #475569', background: '#111827' };
  const label: React.CSSProperties = { display: 'block', fontSize: 14, fontWeight: 600 };
  const detail: React.CSSProperties = { margin: '4px 0 0', color: '#a8b2c5', fontSize: 12, lineHeight: 1.45 };
  const input: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: 12, borderRadius: 8, border: '1px solid #475569', background: '#111827', color: '#e2e8f0', font: 'inherit' };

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

  return <form id="WALLET_PASSWORD_RECOVERY" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 20, color: '#e2e8f0', background: '#0b1020', minHeight: '100%', boxSizing: 'border-box' }}>
    <p style={{ fontSize: 20, fontWeight: 700, margin: '0 0 4px' }}>Recover wallet access</p>
    <p style={{ fontSize: 13, lineHeight: 1.5, color: '#a8b2c5', margin: 0 }}>Choose the recovery path for this wallet.</p>

    {wholeVaultAvailable ? <button type="button" aria-pressed={mode === 'whole-vault'} onClick={() => { setMode('whole-vault'); setAcknowledged(false); }} style={{ ...card, textAlign: 'left', color: 'inherit', font: 'inherit', borderColor: mode === 'whole-vault' ? '#8095dc' : '#475569', cursor: 'pointer' }}>
      <span style={{ ...label, display: 'flex', justifyContent: 'space-between', gap: 8 }}>Secret Recovery Phrase + recovery code <span style={{ color: '#86efac', fontSize: 12, fontWeight: 400 }}>Whole-vault recovery</span></span>
      <span style={{ ...detail, display: 'block' }}>Both methods are required. This changes the password while preserving the existing encrypted vault, including imported accounts and settings.</span>
    </button> : <div style={card}>
      <span style={{ ...label, display: 'flex', justifyContent: 'space-between', gap: 8 }}>Whole-vault recovery <span style={{ color: '#fbbf24', fontSize: 12, fontWeight: 400 }}>Not set up</span></span>
      <p style={detail}>This wallet has no enrolled recovery shares. Phrase-only recovery rebuilds the wallet and may omit imported accounts and settings.</p>
    </div>}

    <div style={card}>
      <span style={{ ...label, display: 'flex', justifyContent: 'space-between', gap: 8 }}>Email <span style={{ color: '#fbbf24', fontSize: 12, fontWeight: 400 }}>Not available</span></span>
      <p style={detail}>The optional email is stored locally. This app does not send recovery emails.</p>
    </div>
    <div style={card}>
      <span style={{ ...label, display: 'flex', justifyContent: 'space-between', gap: 8 }}>Passkey or authenticator app <span style={{ color: '#fbbf24', fontSize: 12, fontWeight: 400 }}>Sign-in check</span></span>
      <p style={detail}>These are not yet enrolled as vault-recovery methods.</p>
    </div>

    <>
      <p style={{ fontSize: 13, lineHeight: 1.5, color: '#a8b2c5', margin: '4px 0 0' }}>Enter both methods saved during wallet setup. Check the derived address against one you recognize.</p>
      <textarea aria-label="Secret Recovery Phrase" autoComplete="off" placeholder="Secret Recovery Phrase" value={phrase} onChange={(event) => setPhrase(event.target.value)} rows={3} style={{ ...input, resize: 'vertical' }} />
    </>
    {mode === 'whole-vault' && wholeVaultAvailable ? <input aria-label="One-time recovery code" autoComplete="off" placeholder="One-time recovery code" value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} style={input} /> : null}
    {recoverLegacy ? <button type="button" onClick={() => { setMode((current) => current === 'whole-vault' ? 'phrase-only' : 'whole-vault'); setAcknowledged(false); }} aria-pressed={mode === 'phrase-only'} style={{ ...card, textAlign: 'left', color: 'inherit', font: 'inherit', borderColor: mode === 'phrase-only' ? '#fbbf24' : '#475569', cursor: 'pointer' }}>
      <span style={{ ...label, display: 'flex', justifyContent: 'space-between', gap: 8 }}>Secret Recovery Phrase only <span style={{ color: '#fbbf24', fontSize: 12, fontWeight: 400 }}>Legacy rebuild</span></span>
      <span style={{ ...detail, display: 'block' }}>This replaces the vault and can lose imported accounts and wallet settings.</span>
    </button> : null}
    {mode === 'phrase-only' ? <p style={{ fontSize: 13, lineHeight: 1.5, color: '#fbbf24', margin: 0 }}>This rebuilds the wallet from the phrase. It cannot restore imported private keys or all settings. Use only when you cannot access the original vault.</p> : null}

    {address ? <p style={{ fontSize: 12, overflowWrap: 'anywhere', margin: 0 }}>First account: {address}</p> : phrase.trim() ? <p style={{ color: '#fca5a5', fontSize: 12, margin: 0 }}>That recovery phrase is not valid.</p> : null}
    <PasswordField autoComplete="new-password" ariaLabel="New password" placeholder="New password" value={password} onChange={setPassword} style={input} />
    <PasswordField autoComplete="new-password" ariaLabel="Confirm new password" placeholder="Confirm new password" value={confirm} onChange={setConfirm} style={input} />
    {password && password.length < MIN_WALLET_PASSWORD_LENGTH ? <p style={{ color: '#fca5a5', fontSize: 12, margin: 0 }}>Password must be at least {MIN_WALLET_PASSWORD_LENGTH} characters.</p> : null}
    {confirm && password !== confirm ? <p style={{ color: '#fca5a5', fontSize: 12, margin: 0 }}>Passwords do not match.</p> : null}
    <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12, lineHeight: 1.5 }}>
      <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} style={{ marginTop: 3 }} />
      {mode === 'whole-vault' ? 'I checked the address and understand both enrolled recovery methods are required.' : 'I understand this rebuild may not restore imported accounts or wallet settings.'}
    </label>
    {error ? <p role="alert" style={{ color: '#fca5a5', fontSize: 13, margin: 0 }}>{error}</p> : null}
    <button type="submit" disabled={busy || !address || password.length < MIN_WALLET_PASSWORD_LENGTH || password !== confirm || !acknowledged || (mode === 'whole-vault' && (!wholeVaultAvailable || !recoveryCode.trim())) || (mode === 'phrase-only' && !recoverLegacy)} style={{ padding: 13, border: 0, borderRadius: 8, color: '#fff', background: '#405493', font: 'inherit', fontWeight: 700, cursor: 'pointer', opacity: busy || !address || password.length < MIN_WALLET_PASSWORD_LENGTH || password !== confirm || !acknowledged || (mode === 'whole-vault' && !wholeVaultAvailable) ? 0.55 : 1 }}>
      {busy ? 'Recovering...' : mode === 'whole-vault' ? 'Recover existing vault' : 'Rebuild from phrase'}
    </button>
    <button type="button" onClick={onCancel} disabled={busy} style={{ padding: 10, border: 0, background: 'transparent', color: '#a8b2c5', font: 'inherit', cursor: 'pointer' }}>Back to login</button>
  </form>;
}
