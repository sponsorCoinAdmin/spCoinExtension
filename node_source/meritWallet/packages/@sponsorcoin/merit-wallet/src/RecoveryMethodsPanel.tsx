// File: src/RecoveryMethodsPanel.tsx
//
// 2026-12-04 (docs/design/vaultRecoveryDesign.txt R5 to R8, R11, R13): the Recovery Methods page: every way to recover this wallet besides the Secret Recovery Phrase, which is ALWAYS required. Any ONE of the methods listed here, together with the phrase, recovers the
// wallet. Each can be tested, removed (never the last one) and added: a recovery file or paper key and a passkey (PRF).
'use client';

import { configSectionStyle, formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { useEffect, useState } from 'react';
import PasswordPromptDialog from './PasswordPromptDialog';
import { usePlatform } from './platform/platform';
import { createRecoveryKeyText, type RecoveryMethodType } from './vault/vaultCrypto';
import { groupRecoveryKey, parseRecoveryKey, recoveryFileName, recoveryFileText, type RecoveryKeyKind } from './security/recoveryFile';
import { passkeysSupported, registerPrfPasskey, derivePrfSecret } from './security/passkey';
import { qrModules } from './security/qr';
import { SECRET_SHOWN_MAX_MS, useSecretClearing } from './security/secretClearing';

export interface RecoveryMethodsApi {
  list(): Promise<Array<{ id: string; type: string }>>;
  add(password: string, method: { id: string; type: RecoveryMethodType; secret: string }): Promise<void>;
  remove(password: string, id: string): Promise<void>;
  check(password: string, method: { id: string; type: RecoveryMethodType; secret: string }): Promise<boolean>;
}

const TITLES: Record<string, string> = {
  'recovery-code': 'One-time recovery code',
  'recovery-file': 'Recovery file or paper key',
  'passkey-prf': 'Passkey',
};
const KEY_KINDS: RecoveryKeyKind[] = ['recovery-file'];
const isKeyKind = (type: string): type is RecoveryKeyKind => (KEY_KINDS as string[]).includes(type);

function KeyQr({ text }: { text: string }) {
  const modules = qrModules(text);
  const quiet = 4;
  const total = modules.length + quiet * 2;
  let path = '';
  modules.forEach((row, y) => row.forEach((dark, x) => { if (dark) path += `M${x + quiet} ${y + quiet}h1v1h-1z`; }));
  return (
    <svg role="img" aria-label="QR code of the recovery key" viewBox={`0 0 ${total} ${total}`} shapeRendering="crispEdges" style={configSectionStyle.qrImage}>
      <path d={path} fill={configSectionStyle.qrInk} />
    </svg>
  );
}

export default function RecoveryMethodsPanel({ api, credentials, accountLabel = 'Merit Wallet' }: { api: RecoveryMethodsApi; credentials?: CredentialsContainer; accountLabel?: string }) {
  const platform = usePlatform();
  const [methods, setMethods] = useState<Array<{ id: string; type: string }>>([]);
  const [testKey, setTestKey] = useState('');
  const [label, setLabel] = useState('');
  const [ask, setAsk] = useState<{ title: string; run(password: string): Promise<void> } | null>(null);
  const [shown, setShown] = useState<{ key: string; kind: RecoveryKeyKind; label: string } | null>(null);
  const [message, setMessage] = useState('');
  // 2026-12-04 (owner: the passkey step should be our page, in the panel): pressing Passkey opens this step first; the browser's own confirmation only opens when Continue is pressed
  const [passkeyStep, setPasskeyStep] = useState<'closed' | 'ready' | 'waiting'>('closed');
  // no Done button: the key leaves the screen when the page is hidden or after a minute
  useSecretClearing(!!shown, () => setShown(null), SECRET_SHOWN_MAX_MS);
  const reload = () => { void api.list().then(setMethods).catch(() => undefined); };
  useEffect(reload, []);
  const extra = methods.filter((m) => m.id !== 'phrase');
  const nextId = (prefix: string) => { let n = 1; while (methods.some((m) => m.id === `${prefix}-${n}`)) n++; return `${prefix}-${n}`; };
  const prfOk = !!credentials && passkeysSupported(credentials);

  const finish = (text: string) => { setMessage(text); setTestKey(''); setLabel(''); setPasskeyStep('closed'); reload(); };

  const addKey = (type: RecoveryKeyKind, name: string) => {
    const key = createRecoveryKeyText();
    setAsk({ title: 'Add recovery method', run: async (password) => {
      await api.add(password, { id: nextId('file'), type, secret: key });
      setShown({ key, kind: type, label: name });
      finish('');
    } });
  };
  const addPasskey = async () => {
    setMessage('');
    setPasskeyStep('waiting');
    try {
      const made = await registerPrfPasskey({ id: accountLabel, name: `${accountLabel} recovery` }, credentials!);
      setPasskeyStep('closed');
      setAsk({ title: 'Add passkey recovery', run: async (password) => {
        await api.add(password, { id: 'passkey', type: 'passkey-prf', secret: made.secret });
        finish('Passkey added as a recovery method.');
      } });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The passkey could not be added.');
      setPasskeyStep('closed');
    }
  };
  const test = (m: { id: string; type: string }) => {
    const secretFor = async (): Promise<string> => {
      if (m.type === 'passkey-prf') return derivePrfSecret(credentials!);
      throw new Error('Paste the key below to test it.');
    };
    void (async () => {
      setMessage('');
      try {
        let secret: string;
        if (m.type === 'passkey-prf') secret = await secretFor();
        else secret = parseRecoveryKey(testKey) ?? testKey;
        if (!secret.trim()) return setMessage('Type or paste the key in the box first, then press Test.');
        setAsk({ title: 'Test recovery method', run: async (password) => {
          const ok = await api.check(password, { id: m.id, type: m.type as RecoveryMethodType, secret });
          setMessage(ok ? `${TITLES[m.type] ?? m.type}: works.` : `${TITLES[m.type] ?? m.type}: that does not open it.`);
          setAsk(null);
        } });
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'The test could not run.');
      }
    })();
  };
  const remove = (m: { id: string; type: string }) => {
    if (platform.confirm && !platform.confirm(`Remove "${TITLES[m.type] ?? m.type}"? It will no longer recover this wallet.`)) return;
    setAsk({ title: 'Remove recovery method', run: async (password) => {
      await api.remove(password, m.id);
      finish(`${TITLES[m.type] ?? m.type} removed.`);
    } });
  };
  const button = (id: string, text: string, onClick: () => void, off = false) => <button type="button" id={id} disabled={off} style={formKitStyle.primaryDim(off)} onClick={onClick}>{text}</button>;

  return (
    <div id="WALLET_RECOVERY_METHODS" style={configSectionStyle.securityColumn}>
      {ask && <PasswordPromptDialog title={ask.title} message="Enter your wallet password to continue." confirmLabel="Continue" onClose={() => setAsk(null)} onConfirm={async (password) => { await ask.run(password); setAsk(null); }} />}
      <p style={formKitStyle.heading}>Recovery Methods</p>
      <p style={formKitStyle.muted}>Your Secret Recovery Phrase is always needed to recover this wallet. Together with any ONE method below it recovers the wallet if you forget the password. Keep each method apart from the phrase.</p>
      {shown && (
        <div id="WALLET_RECOVERY_KEY_SHOWN" style={formKitStyle.box(0)}>
          <p style={formKitStyle.heading}>{shown.label || TITLES[shown.kind]}</p>
          <p style={formKitStyle.muted}>Save this key now. It is shown only once and cannot recover the wallet without your phrase.</p>
          <div style={configSectionStyle.qrBox}><KeyQr text={shown.key} /><p id="WALLET_RECOVERY_KEY_TEXT" style={configSectionStyle.totpKeyText}>{groupRecoveryKey(shown.key)}</p></div>
          <div style={configSectionStyle.totpActionRow}>
            <div style={configSectionStyle.totpActionCell}>{button('WALLET_RECOVERY_KEY_DOWNLOAD', 'Download', () => platform.saveFile(recoveryFileName(shown.kind), recoveryFileText(shown.key, shown.kind, shown.label || TITLES[shown.kind]), 'application/json'))}</div>
            <div style={configSectionStyle.totpActionCell}>{button('WALLET_RECOVERY_KEY_COPY', 'Copy key', () => void platform.copyText(shown.key).catch(() => undefined))}</div>
          </div>
        </div>
      )}
      <p style={formKitStyle.heading}>Your methods</p>
      {extra.length === 0 && <p style={formKitStyle.muted}>None yet besides the phrase.</p>}
      {extra.map((m) => (
        <div key={m.id} id={`WALLET_RECOVERY_METHOD_${m.id}`} style={configSectionStyle.passkeyRow}>
          <span style={configSectionStyle.passkeyName}>{TITLES[m.type] ?? m.type}</span>
          <a href="#" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); test(m); }}>Test</a>
          <a href="#" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); remove(m); }}>Remove</a>
        </div>
      ))}
      {extra.length > 0 && <input id="WALLET_RECOVERY_TEST_INPUT" autoComplete="off" placeholder="To test a key, paste it here" value={testKey} onChange={(e) => setTestKey(e.target.value)} style={formKitStyle.input} />}
      <p style={formKitStyle.heading}>Add a method</p>
      <div style={configSectionStyle.manageGroup}>
        {button('WALLET_ADD_FILE', 'Recovery file or paper key', () => addKey('recovery-file', 'Recovery file'))}
        {button('WALLET_ADD_PASSKEY', prfOk ? 'Passkey (fingerprint or face)' : 'Passkey (not available in this browser)', () => { setMessage(''); setPasskeyStep('ready'); }, !prfOk || passkeyStep !== 'closed')}
      </div>
      {passkeyStep !== 'closed' && (
        <div id="WALLET_PASSKEY_STEP" style={formKitStyle.box(0)}>
          <p style={formKitStyle.heading}>Add a passkey</p>
          <p style={formKitStyle.muted}>Your device will ask you to confirm with your fingerprint, face or screen lock. The passkey is kept by your device or password manager, and it makes a recovery key that works together with your Secret Recovery Phrase. Your device may call this "signing in"; here it creates a recovery key.</p>
          <div style={configSectionStyle.totpActionRow}>
            <div style={configSectionStyle.totpActionCell}>{button('WALLET_PASSKEY_CONTINUE', passkeyStep === 'waiting' ? 'Waiting for your device...' : 'Continue', () => void addPasskey(), passkeyStep === 'waiting')}</div>
            <div style={configSectionStyle.totpActionCell}>{button('WALLET_PASSKEY_CANCEL', 'Cancel', () => setPasskeyStep('closed'))}</div>
          </div>
        </div>
      )}
      {message && <p id="WALLET_RECOVERY_METHODS_MESSAGE" style={formKitStyle.muted}>{message}</p>}
    </div>
  );
}
