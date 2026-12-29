// File: src/PhraseFreeRecovery.tsx
//
// 2026-12-04 (owner: "an alternate way to open the vault if the seed phrase and password are lost"; docs/design/vaultRecoveryDesign.txt section 11): the recovery screen for the OPTIONAL phrase-free route. The wallet turned it on with TWO of its extra methods, and those two together, with no seed phrase,
// recover the vault. Each method asks for what it needs (a typed code, a pasted or chosen key, or a passkey tap); then a new password is set and the wallet unlocks.
'use client';

import { passwordRecoveryStyle } from '@sponsorcoin/spcoin-common/styles';
import React, { useMemo, useState } from 'react';
import PasswordField from './PasswordField';
import QuestionsInputs from './QuestionsInputs';
import { usePlatform } from './platform/platform';
import { loadQuestionKit } from './security/personalQuestions';
import { MIN_WALLET_PASSWORD_LENGTH } from './session/walletSession';
import type { RecoveryMethodInput } from './vault/vaultCrypto';

const LABELS: Record<string, { title: string; placeholder: string; typed: boolean; device: boolean }> = {
  'recovery-code': { title: 'One-time recovery code', placeholder: 'One-time recovery code', typed: true, device: false },
  'recovery-file': { title: 'Recovery file or paper key', placeholder: 'Recovery key (64 characters), or choose the file', typed: false, device: false },
  'passkey-prf': { title: 'Recovery passkey', placeholder: 'Press Use my passkey and confirm on your device', typed: false, device: true },
  'personal-questions': { title: 'Personal questions', placeholder: '', typed: true, device: false },
};

export default function PhraseFreeRecovery({ methods, recover, secretProviders, onBack, onRecovered }: {
  /** The two methods the wallet needs (ids and types). */
  methods: Array<{ id: string; type: string }>;
  recover(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
  /** For a method that needs a device action (a passkey tap), what returns its key. */
  secretProviders?: Partial<Record<string, (id: string) => Promise<string>>>;
  onBack(): void;
  onRecovered(): void;
}) {
  const platform = usePlatform();
  const questionKit = useMemo(() => loadQuestionKit(platform.storage), [platform]);
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const setSecret = (id: string, value: string) => setSecrets((previous) => ({ ...previous, [id]: value }));

  const readFromDevice = async (method: { id: string; type: string }) => {
    setError('');
    try {
      const provider = secretProviders?.[method.type];
      if (!provider) throw new Error('This device cannot get that key.');
      setSecret(method.id, await provider(method.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The key could not be fetched.');
    }
  };
  const readKeyFile = (method: { id: string }, file: File | undefined) => {
    if (!file) return;
    void file.text().then((text) => {
      const found = /[0-9a-f]{64}/i.exec(text);
      if (found) setSecret(method.id, found[0]);
      else setError('That file does not hold a recovery key.');
    });
  };

  const haveBoth = methods.length === 2 && methods.every((m) => (secrets[m.id] ?? '').trim());
  const ready = haveBoth && password.length >= MIN_WALLET_PASSWORD_LENGTH && password === confirm && acknowledged && !busy;
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError('');
    void recover(methods.map((m) => ({ id: m.id, type: m.type as RecoveryMethodInput['type'], secret: secrets[m.id] })), password)
      .then(() => onRecovered())
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Wallet recovery failed.'))
      .finally(() => setBusy(false));
  };

  return (
    <form id="WALLET_PHRASE_FREE_RECOVERY" onSubmit={submit} style={passwordRecoveryStyle.form}>
      <p style={passwordRecoveryStyle.title}>Recover without the seed phrase</p>
      <p style={passwordRecoveryStyle.intro}>You turned this on for your wallet. It needs BOTH of these methods together. One alone cannot open the wallet.</p>
      {methods.map((method) => {
        const label = LABELS[method.type] ?? { title: 'Recovery method', placeholder: 'Recovery secret', typed: false, device: false };
        return (
          <div key={method.id} style={passwordRecoveryStyle.card}>
            <span style={passwordRecoveryStyle.labelRow}>{method.type === 'passkey-prf' && method.id !== 'passkey' ? `${label.title} 2` : label.title}</span>
            {method.type === 'personal-questions' ? <QuestionsInputs kit={questionKit} onKey={(key) => setSecret(method.id, key)} /> : <input aria-label={label.title} autoComplete="off" placeholder={label.placeholder} value={secrets[method.id] ?? ''} onChange={(event) => setSecret(method.id, event.target.value)} readOnly={label.device} style={passwordRecoveryStyle.input} />}
            {label.device ? <button type="button" id={`WALLET_PHRASE_FREE_GET_${method.id}`} onClick={() => void readFromDevice(method)} style={passwordRecoveryStyle.link}>Use my passkey</button> : null}
            {!label.typed && !label.device ? <input type="file" aria-label="Recovery key file" accept=".txt,.json,text/plain,application/json" onChange={(event) => readKeyFile(method, event.target.files?.[0])} style={passwordRecoveryStyle.input} /> : null}
          </div>
        );
      })}
      <PasswordField autoComplete="new-password" ariaLabel="New password" placeholder="New password" value={password} onChange={setPassword} style={passwordRecoveryStyle.input} />
      <PasswordField autoComplete="new-password" ariaLabel="Confirm new password" placeholder="Confirm new password" value={confirm} onChange={setConfirm} style={passwordRecoveryStyle.input} />
      {password && password.length < MIN_WALLET_PASSWORD_LENGTH ? <p style={passwordRecoveryStyle.problem}>Password must be at least {MIN_WALLET_PASSWORD_LENGTH} characters.</p> : null}
      {confirm && password !== confirm ? <p style={passwordRecoveryStyle.problem}>Passwords do not match.</p> : null}
      <label style={passwordRecoveryStyle.ackRow}>
        <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} style={passwordRecoveryStyle.ackBox} />
        I understand this recovers the existing wallet with a new password, without my seed phrase.
      </label>
      {error ? <p role="alert" style={passwordRecoveryStyle.alert}>{error}</p> : null}
      <button type="submit" disabled={!ready} style={passwordRecoveryStyle.submit(!ready)}>{busy ? 'Recovering...' : 'Recover the wallet'}</button>
      <button type="button" onClick={onBack} disabled={busy} style={passwordRecoveryStyle.cancel}>Back</button>
    </form>
  );
}
