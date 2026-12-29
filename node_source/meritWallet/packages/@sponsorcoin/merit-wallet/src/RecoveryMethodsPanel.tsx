// File: src/RecoveryMethodsPanel.tsx
//
// 2026-12-04 (docs/design/vaultRecoveryDesign.txt R5 to R8; owner: every recovery method has its own page): one page for the Recovery File or Paper Key (`which="file"`) and one for the Recovery Passkey (`which="passkey"`). The Secret Recovery Phrase is ALWAYS required; any ONE
// method, together with the phrase, recovers the wallet. Each method exists once: making it again replaces the old one. It can be tested and removed.
'use client';

import { configSectionStyle, formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { useEffect, useState } from 'react';
import { usePlatform, withPasskeyRoom } from './platform/platform';
import { createRecoveryKeyText, type RecoveryMethodType } from './vault/vaultCrypto';
import { groupRecoveryKey, parseRecoveryKey, recoveryFileName, recoveryFileText, type RecoveryKeyKind } from './security/recoveryFile';
import { passkeysSupported, registerPrfPasskey, derivePrfSecret } from './security/passkey';
import { qrModules } from './security/qr';
import { SECRET_SHOWN_MAX_MS, useSecretClearing } from './security/secretClearing';

export interface RecoveryMethodsApi {
  list(): Promise<Array<{ id: string; type: string }>>;
  add(password: string | undefined, method: { id: string; type: RecoveryMethodType; secret: string }): Promise<void>;
  remove(password: string | undefined, id: string): Promise<void>;
  check(password: string | undefined, method: { id: string; type: RecoveryMethodType; secret: string }): Promise<boolean>;
}

const TITLES: Record<string, string> = {
  'recovery-code': 'One-time recovery code',
  'recovery-file': 'Recovery file or paper key',
  'passkey-prf': 'Recovery passkey',
};
/** 2026-12-04 (owner: "do what is viable"): up to TWO recovery passkeys (for example a phone and a laptop), ids 'passkey' and 'passkey-2'. */
const MAX_PASSKEYS = 2;
const methodTitle = (m: { id: string; type: string }): string => (m.type === 'passkey-prf' && m.id !== 'passkey' ? `Recovery passkey ${m.id.replace(/^passkey-?/, '') || '2'}` : TITLES[m.type] ?? m.type);

export function KeyQr({ text }: { text: string }) {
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

export default function RecoveryMethodsPanel({ which, api, credentials, accountLabel = 'Merit Wallet' }: { which: 'file' | 'passkey'; api: RecoveryMethodsApi; credentials?: CredentialsContainer; accountLabel?: string }) {
  const platform = usePlatform();
  const [methods, setMethods] = useState<Array<{ id: string; type: string }>>([]);
  const [testKey, setTestKey] = useState('');
  // 2026-12-04 (owner): a passing Test shows its line in throbbing green
  const [testResult, setTestResult] = useState<'' | 'ok' | 'bad'>('');
  const [, setLabel] = useState('');
  const [shown, setShown] = useState<{ key: string; kind: RecoveryKeyKind; label: string } | null>(null);
  const [message, setMessage] = useState('');
  // 2026-12-28 (owner: "it does not tell me where the Recovery File is to be stored"): the name of the file just saved, with the key it holds
  const [savedFile, setSavedFile] = useState<{ key: string; note: string } | null>(null);
  // 2026-12-04 (owner: replace the browser's confirm box): making a new key when one exists first shows a yellow warning in the message spot, with Continue and Cancel
  const [replaceAsk, setReplaceAsk] = useState(false);
  // 2026-12-04 (owner: the passkey step should be our page, in the panel): pressing Passkey opens this step first; the browser's own confirmation only opens when Continue is pressed
  const [passkeyStep, setPasskeyStep] = useState<'closed' | 'ready' | 'waiting'>('closed');
  // no Done button: the key leaves the screen when the page is hidden or after a minute
  useSecretClearing(!!shown, () => setShown(null), SECRET_SHOWN_MAX_MS);
  const reload = () => { void api.list().then(setMethods).catch(() => undefined); };
  useEffect(reload, []);
  const mine = methods.filter((m) => (which === 'file' ? m.type === 'recovery-file' : m.type === 'passkey-prf'));
  const prfOk = !!credentials && passkeysSupported(credentials);

  // 2026-12-04 (owner): no wallet-password box on these pages: each action is made at once, with the unlocked wallet's own key; an error shows as a message
  const act = async (run: () => Promise<void>) => {
    setMessage('');
    try {
      await run();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That did not work.');
    }
  };
  const finish = (text: string) => { setReplaceAsk(false); setTestResult(''); setMessage(text); setTestKey(''); setLabel(''); setPasskeyStep('closed'); reload(); };

  // 2026-12-04 (owner): ONE recovery key. Pressing the button again makes a new key that replaces the old one (the old key stops working); an older wallet that holds several keeps the first and drops the rest.
  const files = methods.filter((m) => m.type === 'recovery-file');
  const addKey = (type: RecoveryKeyKind, name: string, confirmed = false) => {
    if (files.length && !confirmed) { setMessage(''); setTestResult(''); setReplaceAsk(true); return; }
    setReplaceAsk(false);
    const key = createRecoveryKeyText();
    void act(async () => {
      await api.add(undefined, { id: files[0]?.id ?? 'file', type, secret: key });
      for (const other of files.slice(1)) await api.remove(undefined, other.id);
      setShown({ key, kind: type, label: name });
      finish('');
    });
  };
  const addPasskey = async () => {
    setMessage('');
    setPasskeyStep('waiting');
    try {
      const made = await withPasskeyRoom(platform, () => registerPrfPasskey({ id: accountLabel, name: `${accountLabel} recovery` }, credentials!));
      setPasskeyStep('closed');
      const id = mine.some((m) => m.id === 'passkey') ? 'passkey-2' : 'passkey';
      await api.add(undefined, { id, type: 'passkey-prf', secret: made.secret });
      finish('Passkey added as a recovery method.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The passkey could not be added.');
      setPasskeyStep('closed');
    }
  };
  const test = (m: { id: string; type: string }) => {
    const secretFor = async (): Promise<string> => {
      if (m.type === 'passkey-prf') return withPasskeyRoom(platform, () => derivePrfSecret(credentials!));
      throw new Error('Paste the key below to test it.');
    };
    void (async () => {
      setTestResult('');
      setMessage('Testing...');
      try {
        let secret: string;
        if (m.type === 'passkey-prf') secret = await secretFor();
        else secret = parseRecoveryKey(testKey) ?? testKey;
        if (!secret.trim()) return setMessage('Type or paste the key in the box first, then press Test.');
        const ok = await api.check(undefined, { id: m.id, type: m.type as RecoveryMethodType, secret });
        setTestResult(ok ? 'ok' : 'bad');
        setMessage(ok ? `${methodTitle(m)}: works.` : m.type === 'passkey-prf' ? 'ERROR: Invalid passkey. Try another passkey or create a new one.' : 'ERROR: Invalid key. Try another key or create a new one.');
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'The test could not run.');
      }
    })();
  };
  const remove = (m: { id: string; type: string }) => {
    if (platform.confirm && !platform.confirm(`Remove "${methodTitle(m)}"? It will no longer recover this wallet.`)) return;
    void act(async () => {
      await api.remove(undefined, m.id);
      finish(`${methodTitle(m)} removed.`);
    });
  };
  const fileOf = (s: { key: string; kind: RecoveryKeyKind; label: string }) => [recoveryFileName(s.kind), recoveryFileText(s.key, s.kind, s.label || TITLES[s.kind]), 'application/json'] as const;
  const download = (s: { key: string; kind: RecoveryKeyKind; label: string }) => {
    const [name, content, type] = fileOf(s);
    platform.saveFile(name, content, type);
    setSavedFile({ key: s.key, note: `Downloaded ${name}. Look in your Downloads folder.` });
  };
  const saveAs = (s: { key: string; kind: RecoveryKeyKind; label: string }) => {
    const note = (text: string) => setSavedFile({ key: s.key, note: text });
    setSavedFile(null);
    platform.saveFileAs!(...fileOf(s)).then(
      (result) => note(result === 'saved' ? 'Recovery file saved.' : result === 'cancelled' ? 'Not saved.' : 'This browser cannot open a save window. Use Download.'),
      () => note('The file could not be saved. Use Download.'),
    );
  };
  const button = (id: string, text: string, onClick: () => void, off = false) => <button type="button" id={id} disabled={off} style={formKitStyle.primaryDim(off)} onClick={onClick}>{text}</button>;

  return (
    <div id={which === 'file' ? 'WALLET_RECOVERY_FILE' : 'WALLET_RECOVERY_PASSKEY'} style={configSectionStyle.securityColumn}>
      <p style={formKitStyle.heading}>{which === 'file' ? 'Recovery File or Paper Key' : 'Recovery passkey'}</p>
      <p style={formKitStyle.muted}>
        {which === 'file'
          ? 'A random recovery key you keep as a file or on paper. Your Secret Recovery Phrase is always needed as well: together they recover this wallet if you forget the password. Keep the key apart from the phrase. There is one key; making a new one replaces the old one, and switches off recovery without the seed phrase if it used this key.'
          : 'A passkey on your device or in your password manager that gives a recovery key. Your Secret Recovery Phrase is always needed as well: together they recover this wallet if you forget the password. You can keep two (for example a phone and a laptop). Each one works on its own; removing one switches off recovery without the seed phrase if it used that passkey.'}
      </p>
      {shown && (
        <div id="WALLET_RECOVERY_KEY_SHOWN" style={formKitStyle.box(0)}>
          <p style={formKitStyle.heading}>{shown.label || TITLES[shown.kind]}</p>
          <p style={formKitStyle.muted}>Save this key now. It is shown only once and cannot recover the wallet without your phrase.</p>
          <p style={formKitStyle.muted}>Keep it somewhere safe and private, apart from your Secret Recovery Phrase: a USB stick or your password manager. Or write the key on paper. Save recovery file lets you choose the folder; Download puts it in your browser's Downloads folder.</p>
          <div style={configSectionStyle.qrBox}><KeyQr text={shown.key} /><p id="WALLET_RECOVERY_KEY_TEXT" style={configSectionStyle.totpKeyText}>{groupRecoveryKey(shown.key)}</p></div>
          <div style={configSectionStyle.totpActionRow}>
            <div style={configSectionStyle.totpActionCell}>{button('WALLET_RECOVERY_KEY_COPY', 'Copy key', () => void platform.copyText(shown.key).catch(() => undefined))}</div>
          </div>
          <div style={configSectionStyle.totpActionRow}>
            {platform.saveFileAs && <div style={configSectionStyle.totpActionCell}>{button('WALLET_RECOVERY_KEY_SAVE', 'Save recovery file', () => saveAs(shown))}</div>}
            <div style={configSectionStyle.totpActionCell}>{button('WALLET_RECOVERY_KEY_DOWNLOAD', 'Download', () => download(shown))}</div>
          </div>
          {savedFile?.key === shown.key && <p id="WALLET_RECOVERY_FILE_SAVED" style={formKitStyle.muted}>{savedFile.note}</p>}
        </div>
      )}
      {mine.length === 0 && <p style={formKitStyle.muted}>Not set up yet.</p>}
      {mine.map((m) => (
        <div key={m.id} id={`WALLET_RECOVERY_METHOD_${m.id}`} style={configSectionStyle.passkeyRow}>
          <span style={configSectionStyle.passkeyName}>{methodTitle(m)}</span>
          <a href="#" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); test(m); }}>Test</a>
          <a href="#" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); remove(m); }}>Remove</a>
        </div>
      ))}
      {which === 'file' && mine.length > 0 && <input id="WALLET_RECOVERY_TEST_INPUT" autoComplete="off" placeholder="To test the key, paste it here" value={testKey} onChange={(e) => setTestKey(e.target.value)} style={formKitStyle.input} />}
      {/* 2026-12-04 (owner: "the Test button appears to do nothing"): the result of Test (and of the other actions) shows right under the key row, not below the buttons where it was out of sight */}
      {replaceAsk && (
        <>
          <style>{configSectionStyle.throbKeyframes}</style>
          <p id="WALLET_RECOVERY_REPLACE_WARNING" style={configSectionStyle.throbWarn}>WARNING: A new key replaces your current recovery key<br />The old key stops working.</p>
        </>
      )}
      {!replaceAsk && message && testResult && (
        <>
          <style>{configSectionStyle.throbKeyframes}</style>
          <p id="WALLET_RECOVERY_METHODS_MESSAGE" style={testResult === 'ok' ? configSectionStyle.throbOk : configSectionStyle.throbError}>{message}</p>
        </>
      )}
      {!replaceAsk && message && !testResult && <p id="WALLET_RECOVERY_METHODS_MESSAGE" style={formKitStyle.muted}>{message}</p>}
      {which === 'file' && replaceAsk && (
        <div style={configSectionStyle.totpActionRow}>
          <div style={configSectionStyle.totpActionCell}>{button('WALLET_REPLACE_CONTINUE', 'Continue', () => addKey('recovery-file', 'Recovery file', true))}</div>
          <div style={configSectionStyle.totpActionCell}>{button('WALLET_REPLACE_CANCEL', 'Cancel', () => setReplaceAsk(false))}</div>
        </div>
      )}
      {which === 'file' && !replaceAsk && button('WALLET_ADD_FILE', files.length ? 'Create a new recovery file or paper key' : 'Create a recovery file or paper key', () => addKey('recovery-file', 'Recovery file'))}
      {which === 'passkey' && button('WALLET_ADD_PASSKEY', !prfOk ? 'Passkey (not available in this browser)' : mine.length >= MAX_PASSKEYS ? 'Two recovery passkeys is the most (remove one to add another)' : mine.length ? 'Add a second recovery passkey' : 'Create a recovery passkey', () => {
        setMessage('');
        setPasskeyStep('ready');
      }, !prfOk || mine.length >= MAX_PASSKEYS || passkeyStep !== 'closed')}
      {which === 'passkey' && passkeyStep !== 'closed' && (
        <div id="WALLET_PASSKEY_STEP" style={formKitStyle.box(0)}>
          <p style={formKitStyle.heading}>Add a passkey</p>
          <p style={formKitStyle.muted}>Your device will ask you to confirm with your fingerprint, face or screen lock. The passkey is kept by your device or password manager, and it makes a recovery key that works together with your Secret Recovery Phrase. Your device may call this "signing in"; here it creates a recovery key.</p>
          <div style={configSectionStyle.totpActionRow}>
            <div style={configSectionStyle.totpActionCell}>{button('WALLET_PASSKEY_CONTINUE', passkeyStep === 'waiting' ? 'Waiting for your device...' : 'Continue', () => void addPasskey(), passkeyStep === 'waiting')}</div>
            <div style={configSectionStyle.totpActionCell}>{button('WALLET_PASSKEY_CANCEL', 'Cancel', () => setPasskeyStep('closed'))}</div>
          </div>
        </div>
      )}
    </div>
  );
}
