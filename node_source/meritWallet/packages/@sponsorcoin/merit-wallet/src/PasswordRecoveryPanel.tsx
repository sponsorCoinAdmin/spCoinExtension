'use client';

import { passwordRecoveryStyle } from '@sponsorcoin/spcoin-common/styles';
import PasswordField from './PasswordField';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePlatform } from './platform/platform';
import { loadQuestionKit, openQuestionKit, questionText, questionsToAsk, type QuestionKit } from './security/personalQuestions';
import { isValidMnemonic, normalizeMnemonic, firstAddressOfMnemonic } from './vault/walletAccounts';
import { MIN_WALLET_PASSWORD_LENGTH } from './session/walletSession';
import { meritDebug } from './debug/debugStore';
import type { RecoveryMethodInput } from './vault/vaultCrypto';
import PhraseFreeRecovery from './PhraseFreeRecovery';

type Mode = 'whole-vault' | 'phrase-only';

/** What a recovery method asks the person for (2026-12-04, docs/design/vaultRecoveryDesign.txt): a typed secret, a key (pasted or from the recovery file), or a device action that returns the key. */
const METHOD_LABELS: Record<string, { title: string; placeholder: string; key: boolean; device: boolean }> = {
  'recovery-code': { title: 'One-time recovery code', placeholder: 'One-time recovery code', key: false, device: false },
  'recovery-file': { title: 'Recovery file or paper key', placeholder: 'Recovery key (64 characters), or choose the file', key: true, device: false },
  'personal-questions': { title: 'Personal questions', placeholder: '', key: false, device: false },
  'passkey-prf': { title: 'Passkey (fingerprint or face)', placeholder: 'Press Get key and confirm with your passkey', key: true, device: true },
};

/** 2026-12-05 (owner): the Personal Questions step: 3 of the saved questions are asked. When all 3 are answered the answers are checked on the spot (they open the saved key or they do not), and a right set hands the key up as this step's secret. */
function QuestionsInputs({ kit, onKey }: { kit: QuestionKit | null; onKey(key: string): void }) {
  const asked = useMemo(() => (kit ? questionsToAsk(kit) : []), [kit]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'checking' | 'ok' | 'bad'>('idle');
  const had = useRef(false);
  useEffect(() => {
    if (!kit) return undefined;
    if (asked.some((id) => !(answers[id] ?? '').trim())) {
      setState('idle');
      if (had.current) { had.current = false; onKey(''); }
      return undefined;
    }
    let live = true;
    setState('checking');
    void openQuestionKit(kit, asked.map((id) => ({ id, answer: answers[id] ?? '' }))).then((key) => {
      if (!live) return;
      setState(key ? 'ok' : 'bad');
      had.current = !!key;
      onKey(key ?? '');
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers]);
  if (!kit) return <p style={passwordRecoveryStyle.problem}>The saved answers are not on this device, so this item cannot be used here.</p>;
  return <>
    {asked.map((id) => <React.Fragment key={id}>
      <p style={passwordRecoveryStyle.detail}>{questionText(id)}</p>
      <input aria-label={questionText(id)} autoComplete="off" value={answers[id] ?? ''} onChange={(event) => setAnswers((cur) => ({ ...cur, [id]: event.target.value }))} style={passwordRecoveryStyle.input} />
    </React.Fragment>)}
    {state === 'checking' ? <p style={passwordRecoveryStyle.detail}>Checking...</p> : null}
    {state === 'bad' ? <p style={passwordRecoveryStyle.problem}>Those answers do not match. Check them and try again.</p> : null}
    {state === 'ok' ? <p style={passwordRecoveryStyle.detail}>Answers accepted.</p> : null}
  </>;
}

/** 2026-12-05 (owner): each step is a dropdown. Its title is red until the step is filled in (and checked, where it can be), then green. */
function StepDropdown({ id, n, title, ok, open, onToggle, children }: { id: string; n: number; title: string; ok: boolean; open: boolean; onToggle(): void; children: React.ReactNode }) {
  return <div id={id} style={passwordRecoveryStyle.stepBox}>
    <button type="button" aria-expanded={open} style={passwordRecoveryStyle.stepHead(open)} onClick={onToggle}>
      <span style={passwordRecoveryStyle.stepIcon(ok)} aria-hidden="true">{ok ? '✓' : n}</span>
      <span style={passwordRecoveryStyle.stepName}>{title}</span>
      <span style={passwordRecoveryStyle.stepChevron(open)} aria-hidden="true">{'▼'}</span>
    </button>
    <div style={passwordRecoveryStyle.stepBody(open)}>{children}</div>
  </div>;
}

/** 2026-12-05 (owner): the two ways back in are two sections, like the Config sections: Recover wallet (keeps everything) and Rebuild wallet (phrase only). */
function SectionDropdown({ id, icon, title, open, onToggle, children }: { id: string; icon: string; title: string; open: boolean; onToggle(): void; children?: React.ReactNode }) {
  return <div id={id} style={passwordRecoveryStyle.stepBox}>
    <button type="button" aria-expanded={open} style={passwordRecoveryStyle.stepHead(open)} onClick={onToggle}>
      <span style={passwordRecoveryStyle.groupIcon} aria-hidden="true">{icon}</span>
      <span style={passwordRecoveryStyle.stepName}>{title}</span>
      <span style={passwordRecoveryStyle.stepChevron(open)} aria-hidden="true">{'\u25BC'}</span>
    </button>
    {open ? <div style={passwordRecoveryStyle.stepBody(true)}>{children}</div> : null}
  </div>;
}

export default function PasswordRecoveryPanel({ recover, availableMethods = [], recoverLegacy, secretProviders, phraseFree, onCancel, onRecovered }: {
  recover(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
  availableMethods?: Array<{ id: string; type: string }>;
  recoverLegacy?: (phrase: string, newPassword: string) => Promise<void>;
  /** 2026-12-04: for a method that needs a device action (a passkey tap), what returns its key. */
  secretProviders?: Partial<Record<string, (id: string) => Promise<string>>>;
  /** 2026-12-04 (owner): the OPTIONAL route with no seed phrase: the two methods the wallet needs and the call that recovers with them. Omitted (or not turned on): the link is not shown. */
  phraseFree?: { methods: Array<{ id: string; type: string }>; recover(methods: RecoveryMethodInput[], newPassword: string): Promise<void> };
  onCancel(): void;
  onRecovered(): void;
}) {
  const platform = usePlatform();
  const questionKit = useMemo(() => loadQuestionKit(platform.storage), [platform]);
  const [noPhrase, setNoPhrase] = useState(false);
  // which of the two sections is open ('' = none), and whether the Rebuild warning is showing
  const [section, setSection] = useState<'' | 'recover' | 'rebuild'>('');
  const [rebuildAsk, setRebuildAsk] = useState(false);
  const [stepOpen, setStepOpen] = useState<Record<string, boolean>>({});
  // every step starts closed, and closes again when the other section is opened
  useEffect(() => { setStepOpen({}); }, [section]);
  const toggleStep = (n: string) => setStepOpen((cur) => ({ ...cur, [n]: !cur[n] }));
  const [phrase, setPhrase] = useState('');
  // 2026-12-05 (owner): every saved item is its own numbered step; only ONE of them is filled in, the one used to recover
  const [codes, setCodes] = useState<Record<string, string>>({});
  const setCodeFor = (id: string, value: string) => setCodes({ [id]: value });
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<Mode>('whole-vault');
  // the seed phrase plus any ONE extra method the wallet holds
  const secondOptions = availableMethods.filter((method) => method.id !== 'phrase' && method.type !== 'phrase');
  const second = secondOptions.find((m) => (codes[m.id] ?? '').trim()) ?? secondOptions.find((m) => m.type === 'recovery-code') ?? secondOptions[0];
  const recoveryCode = second ? codes[second.id] ?? '' : '';
  const labelOf = (type: string) => METHOD_LABELS[type] ?? { title: 'Recovery method', placeholder: 'Recovery secret', key: false, device: false };
  const wholeVaultAvailable = availableMethods.some((method) => method.id === 'phrase' && method.type === 'phrase') && !!second;
  const getKey = async (m: { id: string; type: string }) => {
    setError('');
    try {
      const provider = secretProviders?.[m.type];
      if (!provider) throw new Error('This device cannot get that key.');
      setCodeFor(m.id, await provider(m.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The key could not be fetched.');
    }
  };
  const readKeyFile = (m: { id: string }, file: File | undefined) => {
    if (!file) return;
    void file.text().then((text) => {
      const found = /[0-9a-f]{64}/i.exec(text);
      if (found) setCodeFor(m.id, found[0]);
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
    if (mode === 'phrase-only' && !acknowledged) missing.push('address-confirmation-required');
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

  const twoStep = section === 'recover' && wholeVaultAvailable;
  // 2026-12-05 (owner): the passkey (fingerprint or face) is always listed; greyed out with a note when this wallet has none set up
  const passkeyMissing = !availableMethods.some((m) => m.type === 'passkey-prf');
  const passwordOk = password.length >= MIN_WALLET_PASSWORD_LENGTH && password === confirm;
  // the security request is met: a valid phrase and the saved item (Recover), or a valid phrase and the checked warning (Rebuild); only then is the new password asked for
  const securityMet = !!address && (mode === 'whole-vault' ? !!recoveryCode.trim() : acknowledged);
  const steps = <>
    <StepDropdown id="WALLET_RECOVERY_STEP_1" n={1} title="Secret Recovery Phrase" ok={!!address} open={!!stepOpen['1']} onToggle={() => toggleStep('1')}>
      <textarea aria-label="Secret Recovery Phrase" autoComplete="off" placeholder="Type your 12 or 24 words, separated by spaces" value={phrase} onChange={(event) => setPhrase(event.target.value)} rows={3} style={passwordRecoveryStyle.textarea} />
      {address ? (mode === 'phrase-only' ? <p style={passwordRecoveryStyle.address}>Check that this is the first address of your wallet: {address}</p> : null) : phrase.trim() ? <p style={passwordRecoveryStyle.problem}>That recovery phrase is not valid.</p> : null}
    </StepDropdown>
    {twoStep ? secondOptions.map((m, index) => {
      const label = labelOf(m.type);
      const value = codes[m.id] ?? '';
      return <StepDropdown key={m.id} id={`WALLET_RECOVERY_STEP_${index + 2}`} n={index + 2} title={label.title} ok={!!value.trim()} open={!!stepOpen[`m:${m.id}`]} onToggle={() => toggleStep(`m:${m.id}`)}>
        {m.type === 'personal-questions' ? <QuestionsInputs kit={questionKit} onKey={(key) => setCodeFor(m.id, key)} /> : <input aria-label={label.title} autoComplete="off" placeholder={label.placeholder} value={value} onChange={(event) => setCodeFor(m.id, event.target.value)} style={passwordRecoveryStyle.input} />}
        {label.device ? <button type="button" id="WALLET_RECOVERY_GET_KEY" onClick={() => void getKey(m)} style={passwordRecoveryStyle.link}>Get key</button> : null}
        {label.key && !label.device ? <input type="file" id="WALLET_RECOVERY_KEY_FILE" aria-label="Recovery key file" accept=".txt,.json,text/plain,application/json" onChange={(event) => readKeyFile(m, event.target.files?.[0])} style={passwordRecoveryStyle.input} /> : null}
      </StepDropdown>;
    }) : null}
    {twoStep && passkeyMissing ? <div id="WALLET_RECOVERY_STEP_PASSKEY_OFF" style={passwordRecoveryStyle.stepBoxOff}>
      <div style={passwordRecoveryStyle.stepHeadOff}>
        <span style={passwordRecoveryStyle.stepIconOff} aria-hidden="true">{secondOptions.length + 2}</span>
        <span style={passwordRecoveryStyle.stepName}>{METHOD_LABELS['passkey-prf'].title}</span>
      </div>
      <p style={passwordRecoveryStyle.stepNote}>Not set up on this wallet. Set one up in Config, Wallet Security, Manage Security Options, Recovery Passkey, to use it here.</p>
    </div> : null}
  </>;
  if (noPhrase && phraseFree) return <PhraseFreeRecovery methods={phraseFree.methods} recover={phraseFree.recover} secretProviders={secretProviders} onBack={() => setNoPhrase(false)} onRecovered={onRecovered} />;
  return <form id="WALLET_PASSWORD_RECOVERY" onSubmit={submit} style={passwordRecoveryStyle.form}>
    <p style={passwordRecoveryStyle.title}>Recover wallet access</p>
    <p style={passwordRecoveryStyle.intro}>Forgot your password? Choose how to get back in.</p>

    {wholeVaultAvailable ? <SectionDropdown id="WALLET_RECOVER_SECTION" icon={'\uD83D\uDD13'} title="Recover wallet" open={section === 'recover'} onToggle={() => { setRebuildAsk(false); setAcknowledged(false); if (section === 'recover') setSection(''); else { setMode('whole-vault'); setSection('recover'); } }}>
      <p style={passwordRecoveryStyle.detail}>Recommended. Keeps your accounts, imported accounts and settings, and only changes the password. You need your phrase and one other item you saved.</p>
      {section === 'recover' ? steps : null}
    </SectionDropdown> : <div style={passwordRecoveryStyle.card}>
      <p style={passwordRecoveryStyle.detail}>This wallet has no recovery code, file or passkey saved, so it cannot be recovered with its old vault. Rebuilding from your phrase is the only way back in.</p>
    </div>}

    {recoverLegacy ? <SectionDropdown id="WALLET_REBUILD_SECTION" icon={'\uD83E\uDDF1'} title="Rebuild wallet" open={section === 'rebuild'} onToggle={() => { setAcknowledged(false); if (section === 'rebuild') { setSection(''); setRebuildAsk(false); } else setRebuildAsk(true); }}>
      <p style={passwordRecoveryStyle.warn}>This builds a new wallet from your phrase. It cannot restore imported accounts or your settings.</p>
      {section === 'rebuild' ? steps : null}
      <label style={passwordRecoveryStyle.ackRow}>
        <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} style={passwordRecoveryStyle.ackBox} />
        I understand imported accounts and settings may be lost.
      </label>
    </SectionDropdown> : null}

    {rebuildAsk ? <div id="WALLET_REBUILD_WARNING" role="alertdialog" style={passwordRecoveryStyle.confirmBox}>
      <p style={passwordRecoveryStyle.confirmTitle}>WARNING: Rebuilding replaces your wallet</p>
      <p style={passwordRecoveryStyle.detail}>Any imported accounts and your settings will be lost. Only the accounts made from your phrase come back. {wholeVaultAvailable ? 'Recover wallet is the better choice: it keeps everything.' : ''}</p>
      {wholeVaultAvailable ? <button type="button" id="WALLET_REBUILD_USE_RECOVER" style={passwordRecoveryStyle.submit(false)} onClick={() => { setRebuildAsk(false); setMode('whole-vault'); setSection('recover'); }}>Use Recover wallet instead</button> : null}
      <button type="button" id="WALLET_REBUILD_CONTINUE" style={passwordRecoveryStyle.link} onClick={() => { setRebuildAsk(false); setMode('phrase-only'); setSection('rebuild'); }}>Rebuild anyway</button>
      <button type="button" id="WALLET_REBUILD_CANCEL" style={passwordRecoveryStyle.cancel} onClick={() => setRebuildAsk(false)}>Cancel</button>
    </div> : null}
    {error && !(section && securityMet) ? <p role="alert" style={passwordRecoveryStyle.alert}>{error}</p> : null}
    {section && securityMet ? <div id="WALLET_RECOVERY_NEW_PASSWORD" style={passwordRecoveryStyle.stepBox}>
      <div style={passwordRecoveryStyle.stepHeadOff}>
        <span style={passwordRecoveryStyle.stepIconDone} aria-hidden="true">{'✓'}</span>
        <span style={passwordRecoveryStyle.stepName}>Choose a new password</span>
      </div>
      <div style={passwordRecoveryStyle.stepBody(true)}>
        <PasswordField autoComplete="new-password" ariaLabel="New password" placeholder="Password" value={password} onChange={setPassword} style={passwordRecoveryStyle.input} />
        <PasswordField autoComplete="new-password" ariaLabel="Confirm new password" placeholder="Confirm Password" value={confirm} onChange={setConfirm} style={passwordRecoveryStyle.input} />
        {password && password.length < MIN_WALLET_PASSWORD_LENGTH ? <p style={passwordRecoveryStyle.problem}>Password must be at least {MIN_WALLET_PASSWORD_LENGTH} characters.</p> : null}
        {confirm && password !== confirm ? <p style={passwordRecoveryStyle.problem}>Passwords do not match.</p> : null}
        {error ? <p role="alert" style={passwordRecoveryStyle.alert}>{error}</p> : null}
      <button type="submit" disabled={busy || !address || !passwordOk || (mode === 'phrase-only' && !acknowledged) || (mode === 'whole-vault' && (!wholeVaultAvailable || !recoveryCode.trim())) || (mode === 'phrase-only' && !recoverLegacy)} style={passwordRecoveryStyle.submit(busy || !address || !passwordOk || (mode === 'phrase-only' && !acknowledged) || (mode === 'whole-vault' && !wholeVaultAvailable))}>
      {busy ? 'Recovering...' : mode === 'whole-vault' ? 'Recover existing vault' : 'Rebuild from phrase'}
    </button>
      </div>
    </div> : null}
    {phraseFree && phraseFree.methods.length === 2 ? <button type="button" id="WALLET_RECOVERY_NO_PHRASE" onClick={() => setNoPhrase(true)} style={passwordRecoveryStyle.link}>I do not have my seed phrase</button> : null}
    <button type="button" onClick={onCancel} disabled={busy} style={passwordRecoveryStyle.cancel}>Back to login</button>
  </form>;
}
