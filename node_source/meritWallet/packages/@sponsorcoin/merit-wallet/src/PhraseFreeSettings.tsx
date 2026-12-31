// File: src/PhraseFreeSettings.tsx
//
// 2026-12-04 (owner: "an alternate way to open the vault if the seed phrase and password are lost"; docs/design/vaultRecoveryDesign.txt section 11): the section of Seed Phrase Recovery Settings that turns the OPTIONAL phrase-free recovery on and off.
// On: TWO of the wallet's extra methods, together and with no seed phrase, can recover the wallet. Off by default. Turning it on asks for the two methods' secrets once (they are checked and locked together); replacing or removing either one switches it off again.
'use client';

import { configSectionStyle, formKitStyle, statusCheckBox } from '@sponsorcoin/spcoin-common/styles';
import { useEffect, useMemo, useState } from 'react';
import { usePlatform, withPasskeyRoom } from './platform/platform';
import { derivePrfSecret, passkeysSupported } from './security/passkey';
import { parseRecoveryKey } from './security/recoveryFile';
import type { WalletSecurityApi } from './WalletSecuritySection';
import QuestionsInputs from './QuestionsInputs';
import { loadQuestionKit } from './security/personalQuestions';

const TITLES: Record<string, string> = {
  'recovery-code': 'One-time recovery code',
  'recovery-file': 'Recovery file or paper key',
  'passkey-prf': 'Recovery passkey',
  'personal-questions': 'Personal questions',
};
const nameOf = (m: { id: string; type: string }): string => (m.type === 'passkey-prf' && m.id !== 'passkey' ? 'Recovery passkey 2' : TITLES[m.type] ?? m.type);
const ELIGIBLE = Object.keys(TITLES);

export default function PhraseFreeSettings({ api, credentials }: { api: WalletSecurityApi; credentials?: CredentialsContainer }) {
  const platform = usePlatform();
  const questionKit = useMemo(() => loadQuestionKit(platform.storage), [platform]);
  const [available, setAvailable] = useState<Array<{ id: string; type: string }>>([]);
  const [pair, setPair] = useState<Array<{ id: string; type: string }>>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const reload = () => {
    void api.methods?.list().then((list) => setAvailable(list.filter((m) => ELIGIBLE.includes(m.type)))).catch(() => undefined);
    void api.phraseFree?.methods().then(setPair).catch(() => undefined);
  };
  useEffect(reload, []);
  const on = pair.length === 2;
  const setSecret = (id: string, value: string) => setSecrets((previous) => ({ ...previous, [id]: value }));
  const toggle = (id: string, checked: boolean) => setChosen((previous) => (checked ? [...previous, id].slice(-2) : previous.filter((x) => x !== id)));
  const ready = chosen.length === 2 && chosen.every((id) => (secrets[id] ?? '').trim());

  const readFromDevice = async (id: string) => {
    setMessage('');
    try {
      setSecret(id, await withPasskeyRoom(platform, () => derivePrfSecret(credentials!)));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The passkey could not be used.');
    }
  };
  const turnOn = async () => {
    setBusy(true);
    setMessage('');
    try {
      await api.phraseFree!.enable(chosen.map((id) => {
        const method = available.find((m) => m.id === id)!;
        const raw = secrets[id];
        return { id, type: method.type, secret: method.type === 'recovery-file' ? (parseRecoveryKey(raw) ?? raw) : raw } as never;
      }));
      setChosen([]);
      setSecrets({});
      setMessage('Turned on. Keep both methods safe: together they can open your wallet without the seed phrase.');
      reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  };
  const turnOff = async () => {
    setBusy(true);
    setMessage('');
    try {
      await api.phraseFree!.disable();
      setMessage('Turned off.');
      reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  };

  const button = (id: string, text: string, onClick: () => void, off = false) => <button type="button" id={id} disabled={off} style={formKitStyle.primaryDim(off)} onClick={onClick}>{text}</button>;
  return (
    <div id="WALLET_PHRASE_FREE_SETTINGS" style={configSectionStyle.revealGroup}>
      <span style={configSectionStyle.revealGroupTitle}>Recover without the seed phrase</span>
      <span style={configSectionStyle.hint}>Optional, and off by default. If the password AND the seed phrase are both lost, TWO of your other methods together can still recover the wallet. It is weaker than the phrase route: anyone who gets both of those methods could open your wallet.</span>
      {on ? (
        <>
          <p id="WALLET_PHRASE_FREE_ON" style={formKitStyle.muted}>On: {pair.map(nameOf).join(' + ')}. Replacing or removing either one switches it off.</p>
          {button('WALLET_PHRASE_FREE_OFF', 'Turn off', () => void turnOff(), busy)}
        </>
      ) : available.length < 2 ? (
        <p style={formKitStyle.muted}>Set up two of these first: one-time recovery code, recovery file or paper key, recovery passkey, personal questions.</p>
      ) : (
        <>
          <p style={formKitStyle.muted}>Choose two methods and give each one now. They are checked, then locked together.</p>
          {available.map((method) => (
            <div key={method.id}>
              <label style={configSectionStyle.accessRequiredRow}>
                <input type="checkbox" id={`WALLET_PHRASE_FREE_PICK_${method.id}`} checked={chosen.includes(method.id)} onChange={(event) => toggle(method.id, event.target.checked)} style={statusCheckBox(chosen.includes(method.id))} />
                {nameOf(method)}
              </label>
              {chosen.includes(method.id) && (method.type === 'personal-questions' ? (
                <QuestionsInputs kit={questionKit} onKey={(key) => setSecret(method.id, key)} />
              ) : method.type === 'passkey-prf' ? (
                credentials && passkeysSupported(credentials)
                  ? <div>{button(`WALLET_PHRASE_FREE_USE_${method.id}`, secrets[method.id] ? 'Passkey confirmed' : method.id === 'passkey' ? 'Use my passkey' : 'Use my second passkey', () => void readFromDevice(method.id), !!secrets[method.id])}</div>
                  : <p style={formKitStyle.muted}>A passkey is not available in this browser.</p>
              ) : (
                <input id={`WALLET_PHRASE_FREE_SECRET_${method.id}`} autoComplete="off" placeholder={method.type === 'recovery-code' ? 'Type the one-time recovery code' : 'Paste the recovery key'} value={secrets[method.id] ?? ''} onChange={(event) => setSecret(method.id, event.target.value)} style={formKitStyle.input} />
              ))}
            </div>
          ))}
          {button('WALLET_PHRASE_FREE_ON_BUTTON', busy ? 'Turning on...' : 'Turn on', () => void turnOn(), !ready || busy)}
        </>
      )}
      {message && <p id="WALLET_PHRASE_FREE_MESSAGE" style={formKitStyle.muted}>{message}</p>}
    </div>
  );
}
