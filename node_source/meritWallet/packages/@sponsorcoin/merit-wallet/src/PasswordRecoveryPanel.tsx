'use client';

import { passwordRecoveryStyle } from '@sponsorcoin/spcoin-common/styles';
import PasswordField from './PasswordField';
import React, { useEffect, useMemo, useState } from 'react';
import { isValidMnemonic, normalizeMnemonic, firstAddressOfMnemonic } from './vault/walletAccounts';
import { MIN_WALLET_PASSWORD_LENGTH } from './session/walletSession';
import { meritDebug } from './debug/debugStore';
import type { RecoveryMethodInput } from './vault/vaultCrypto';

type Mode = 'whole-vault' | 'phrase-only';

/** What a recovery method asks the person for (2026-12-04, docs/design/vaultRecoveryDesign.txt): a typed secret, a key (pasted or from the recovery file), or a device action that returns the key. */
const METHOD_LABELS: Record<string, { title: string; placeholder: string; key: boolean; device: boolean }> = {
  'recovery-code': { title: 'One-time recovery code', placeholder: 'One-time recovery code', key: false, device: false },
  'recovery-file': { title: 'Recovery file or paper key', placeholder: 'Recovery key (64 characters), or choose the file', key: true, device: false },
  'passkey-prf': { title: 'Passkey', placeholder: 'Press Get key and confirm with your passkey', key: true, device: true },
};

export default function PasswordRecoveryPanel({ recover, availableMethods = [], recoverLegacy, secretProviders, onCancel, onRecovered }: {
  recover(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
  availableMethods?: Array<{ id: string; type: string }>;
  recoverLegacy?: (phrase: string, newPassword: string) => Promise<void>;
  /** 2026-12-04: for a method that needs a device action (a passkey tap), what returns its key. */
  secretProviders?: Partial<Record<string, (id: string) => Promise<string>>>;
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
  // the seed phrase plus any ONE extra method the wallet holds
  const secondOptions = availableMethods.filter((method) => method.id !== 'phrase' && method.type !== 'phrase');
  const [secondId, setSecondId] = useState('');
  const second = secondOptions.find((m) => m.id === secondId) ?? secondOptions.find((m) => m.type === 'recovery-code') ?? secondOptions[0];
  const label = METHOD_LABELS[second?.type ?? ''] ?? { title: 'Recovery method', placeholder: 'Recovery secret', key: false, device: false };
  const wholeVaultAvailable = availableMethods.some((method) => method.id === 'phrase' && method.type === 'phrase') && !!second;
  const getKey = async () => {
    setError('');
    try {
      const provider = secretProviders?.[second!.type];
      if (!provider) throw new Error('This device cannot get that key.');
      setRecoveryCode(await provider(second!.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The key could not be fetched.');
    }
  };
  const readKeyFile = (file: File | undefined) => {
    if (!file) return;
    void file.text().then((text) => {
      const found = /[0-9a-f]{64}/i.exec(text);
      if (found) setRecoveryCode(found[0]);
      else setError('That file does not hold a recovery key.');
    });
  };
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
    meritDebug.log('passwordRecovery', `submit started; mode=${mode}; methodTypes=${mode === 'whole-vault' ? `phrase,${second?.type ?? ''}` : 'phrase'}`);
    const operation = Promise.resolve().then(() => mode === 'whole-vault'
      ? recover([
          { id: 'phrase', type: 'phrase', secret: normalized },
          { id: second!.id, type: second!.type as RecoveryMethodInput['type'], secret: recoveryCode },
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
      <span style={passwordRecoveryStyle.labelRow}>Secret Recovery Phrase + {label.title.toLowerCase()} <span style={passwordRecoveryStyle.tagGood}>Whole-vault recovery</span></span>
      <span style={passwordRecoveryStyle.detailBlock}>The phrase and one other method are required. This changes the password while preserving the existing encrypted vault, including imported accounts and settings.</span>
    </button> : <div style={passwordRecoveryStyle.card}>
      <span style={passwordRecoveryStyle.labelRow}>Whole-vault recovery <span style={passwordRecoveryStyle.tagWarn}>Not set up</span></span>
      <p style={passwordRecoveryStyle.detail}>This wallet has no enrolled recovery shares. Phrase-only recovery rebuilds the wallet and may omit imported accounts and settings.</p>
    </div>}

    <div style={passwordRecoveryStyle.card}>
      <span style={passwordRecoveryStyle.labelRow}>Passkey or authenticator app <span style={passwordRecoveryStyle.tagWarn}>Sign-in check</span></span>
      <p style={passwordRecoveryStyle.detail}>These are not yet enrolled as vault-recovery methods.</p>
    </div>

    <>
      <p style={passwordRecoveryStyle.introTop}>Enter both methods saved during wallet setup. Check the derived address against one you recognize.</p>
      <textarea aria-label="Secret Recovery Phrase" autoComplete="off" placeholder="Secret Recovery Phrase" value={phrase} onChange={(event) => setPhrase(event.target.value)} rows={3} style={passwordRecoveryStyle.textarea} />
    </>
    {mode === 'whole-vault' && wholeVaultAvailable && secondOptions.length > 1 ? <select aria-label="Second recovery method" value={second?.id ?? ''} onChange={(event) => { setSecondId(event.target.value); setRecoveryCode(''); }} style={passwordRecoveryStyle.input}>{secondOptions.map((m) => <option key={m.id} value={m.id}>{(METHOD_LABELS[m.type]?.title ?? m.type)}</option>)}</select> : null}
    {mode === 'whole-vault' && wholeVaultAvailable ? <input aria-label={label.title} autoComplete="off" placeholder={label.placeholder} value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} style={passwordRecoveryStyle.input} /> : null}
    {mode === 'whole-vault' && wholeVaultAvailable && label.device ? <button type="button" id="WALLET_RECOVERY_GET_KEY" onClick={() => void getKey()} style={passwordRecoveryStyle.link}>Get key</button> : null}
    {mode === 'whole-vault' && wholeVaultAvailable && label.key && !label.device ? <input type="file" id="WALLET_RECOVERY_KEY_FILE" aria-label="Recovery key file" accept=".txt,.json,text/plain,application/json" onChange={(event) => readKeyFile(event.target.files?.[0])} style={passwordRecoveryStyle.input} /> : null}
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
