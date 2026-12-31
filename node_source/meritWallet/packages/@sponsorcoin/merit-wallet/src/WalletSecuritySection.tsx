// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/WalletSecuritySection.tsx
//
// 2026-10-09 -- the Config tab's "Wallet Security" content for a host whose keys live in the wallet itself (the extension's vault), written once in the package.
// The web app's WalletSecurityPanel does the same job against its server keystore; this is the vault's version, modelled on MetaMask's Security & privacy
// screen: every reveal asks for the wallet password, a revealed key stays hidden until the user chooses Show, and Copy puts it on the clipboard. Two rows:
// the active account's private key, and (as in MetaMask) the Secret Recovery Phrase. No host imports: the host passes the two reveal calls.
'use client';

import { configSectionStyle, formKitStyle, recoveryPhraseStyle, statusCheckBox } from '@sponsorcoin/spcoin-common/styles';
import { STATIC_INFO_ICON_URL } from '@sponsorcoin/spcoin-feeds/shared';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import PasswordField from './PasswordField';
import { openPhraseFreeSettings, onSecuritySectionOpened, openRecoveryFile, openRecoveryPasskey, openRecoveryQuestions, openRecoverySettings, openWhenAllowed, registerSecurityGate, SECURITY_ACCESS_LABELS, securityAccessStorageKey, type SecurityAccessKey } from './security/securityGate';
import { readRecoveryOff, writeRecoveryOff } from './security/recoveryOff';
import { createRecoveryCode, recoveryCodeProblem } from './vault/vaultCrypto';
import { useCopyFeedback } from './platform/useCopyFeedback';
import { SmallYellowButton } from '@sponsorcoin/spcoin-panels';
import PasswordPromptDialog from './PasswordPromptDialog';
import { OptionTitle } from './securitySetupParts';
import PersonalQuestionsPanel from './PersonalQuestionsPanel';
import RecoveryMethodsPanel, { KeyQr, type RecoveryMethodsApi } from './RecoveryMethodsPanel';
import { usePlatform } from './platform/platform';
import PhraseFreeSettings from './PhraseFreeSettings';
import { NEW_PHRASE_SHOWN_MAX_MS, SECRET_SHOWN_MAX_MS, useSecretClearing } from './security/secretClearing';
import { LOCAL_STORAGE_WARNING } from './SecurityWarningScreen';

export interface WalletSecurityApi {
  /** Resolve with the account's private key; throw a readable message for a wrong password. */
  revealPrivateKey(password: string, address: string): Promise<string>;
  /** Resolve with the Secret Recovery Phrase; throw a readable message for a wrong password. Omit to hide that row. */
  revealPhrase?(password: string): Promise<string>;
  /** 2026-12-03 (owner): the one-time recovery code, behind the password. Omit to hide that row. */
  revealRecoveryCode?(password: string): Promise<string>;
  /** 2026-12-03 (owner: Wallet Update Security): replace the recovery code; the password is asked with the new value. Omit to hide that row. */
  /** 2026-12-04 (owner: no password box here): the password is optional; omitted, the unlocked wallet's own key is used. */
  updateRecoveryCode?(password: string | undefined, value: string): Promise<void>;
  /** 2026-12-04 (owner): which recovery methods are set up (the check box list in Wallet Recovery Security). Omit: only the seed phrase is listed. */
  recoveryStatus?(): Promise<{ code: boolean; file: boolean; passkey: boolean; questions?: boolean }>;
  /** 2026-12-04 (owner): Set Up Wallet Recovery (the screen that used to follow login): show the phrase and a generated code (after the password), then keep the phrase and the chosen code as the two recovery methods. Omit: no setup page. */
  /** 2026-12-04 (R5 to R13): the Recovery Methods page: list, add, remove and test every extra recovery method. Omit: no page. */
  methods?: RecoveryMethodsApi;
  /** 2026-12-04 (owner): the OPTIONAL recovery with TWO extra methods and NO seed phrase: the two it uses now (empty: off), turning it on with two methods (their secrets) and off. Omit: no such section. */
  phraseFree?: {
    methods(): Promise<Array<{ id: string; type: string }>>;
    enable(methods: Array<{ id: string; type: string; secret: string }>): Promise<void>;
    disable(): Promise<void>;
  };
  recoverySetup?: {
    prepare(password: string): Promise<{ phrase: string; code: string }>;
    enable(password: string, code: string): Promise<void>;
  };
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
      <span style={configSectionStyle.revealGroupTitle}>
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

const RECOVERY_PHRASE_INFO = 'Your Secret Recovery Phrase is always required to recover this wallet and cannot be switched off. With it, any ONE of the methods below recovers the wallet if you forget your password.';
const RECOVERY_CODE_INFO = 'A one-time recovery code you keep. With your Secret Recovery Phrase it recovers the wallet if you forget your password. Tick it to set one up under Update One-Time Recovery Code.';
const RECOVERY_PHRASE_FREE_INFO = 'Optional, off by default. With it on, any TWO of your one-time recovery code, recovery file or paper key, recovery passkey and personal questions recover the wallet if you forget your password, with no seed phrase needed. Tick it to turn it on under Seed Phrase Recovery Settings; turn it off there too.';
const RECOVERY_FILE_INFO = 'A random recovery key you keep, as a file or on paper. With your Secret Recovery Phrase it recovers the wallet if you forget your password. Tick it to make one under Recovery File or Paper Key.';
const RECOVERY_QUESTIONS_INFO = 'Answer at least 3 personal questions. To recover, you are asked 3 of them. With your Secret Recovery Phrase they recover the wallet if you forget your password. Answers can be guessed, so this is weaker than a code or file.';
const RECOVERY_PASSKEY_INFO = 'A passkey on your device or in your password manager that gives a recovery key. With your Secret Recovery Phrase it recovers the wallet if you forget your password. Tick it to add one under Recovery Passkey.';

/** The Seed Phrase Recovery Settings page: reveal the seed phrase. */
function SeedPhraseRows({ api, host }: { api: WalletSecurityApi; host?: { credentials?: CredentialsContainer } }) {
  return (
    <>
      {api.revealPhrase && <div style={configSectionStyle.revealGroup}>
        <RevealRow
          title="Reveal Seed Phrase"
          hint="The phrase restores every account of this wallet."
          dialogTitle="Reveal Secret Recovery Phrase"
          dialogMessage="Anyone with this phrase controls every account. Enter your wallet password to continue."
          note={{ heading: 'Stored only on this device', lines: LOCAL_STORAGE_WARNING }}
          reveal={(password) => api.revealPhrase!(password)}
        />
      </div>}
      {api.phraseFree && api.methods && <PhraseFreeSettings api={api} credentials={host?.credentials} />}
    </>
  );
}

/** Replace the one-time recovery code (a wallet that already has one). */
/**
 * 2026-12-04 (owner): ONE page for the one-time recovery code. A wallet that has none sets it up here (the phrase and a code, shown once, saved as the wallet's recovery methods); a wallet that has one can replace it.
 */
function RecoveryCodePage({ api }: { api: WalletSecurityApi }) {
  const [has, setHas] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    if (!api.recoveryStatus) { setHas(!!api.updateRecoveryCode); return; }
    void api.recoveryStatus().then((status) => setHas(status.code)).catch(() => setHas(!!api.updateRecoveryCode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (has === undefined) return null;
  if (!has && api.recoverySetup) return <RecoverySetupPanel api={api} />;
  return api.updateRecoveryCode ? <div style={configSectionStyle.securityColumn}><RecoveryCodeRows api={api} /></div> : null;
}

function RecoveryCodeRows({ api }: { api: WalletSecurityApi }) {
  const platform = usePlatform();
  const [shown, setShown] = useState<string | null>(null);
  const [testKey, setTestKey] = useState('');
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<'' | 'ok' | 'bad' | 'warn'>('');
  const [replaceAsk, setReplaceAsk] = useState(false);
  // the new code leaves the screen when the page is hidden or after a minute, like every shown secret
  useSecretClearing(!!shown, () => setShown(null), SECRET_SHOWN_MAX_MS);
  // 2026-12-04 (owner: "it should operate like the Recovery File or Paper Key page"): ONE code. The page has Test (throbbing green or red), the new code shown with a QR code, Download and Copy, and a button that makes a new random code at once; a new code replaces the old one after a yellow warning. The wallet already has a code when this page opens.
  const test = () => {
    void (async () => {
      setResult('');
      setMessage('Testing...');
      try {
        if (!testKey.trim()) return setMessage('Type or paste the code in the box first, then press Test.');
        const ok = await api.methods!.check(undefined, { id: 'recovery-code', type: 'recovery-code', secret: testKey });
        setResult(ok ? 'ok' : 'bad');
        setMessage(ok ? 'One-time recovery code: works.' : 'ERROR: Invalid code. Try another code or create a new one.');
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'The test could not run.');
      }
    })();
  };
  // 2026-12-04 (owner): Update applies the code typed or pasted in the box (the same checks as before); the same code that is already active only gets a warning; a changed code is saved and shown with its QR code
  const update = () => {
    setReplaceAsk(false);
    setResult('');
    setMessage('');
    void (async () => {
      const value = testKey.trim();
      if (!value) { setResult('bad'); return setMessage('ERROR: Type the new code in the box first.'); }
      const problem = recoveryCodeProblem(value);
      if (problem) { setResult('bad'); return setMessage(`ERROR: ${problem}`); }
      try {
        if (api.methods && await api.methods.check(undefined, { id: 'recovery-code', type: 'recovery-code', secret: value })) { setResult('warn'); return setMessage('WARNING: Key is already active.'); }
        await api.updateRecoveryCode!(undefined, value);
        setShown(value);
        setTestKey('');
      } catch (error) {
        setResult('bad');
        setMessage(error instanceof Error ? error.message : 'That did not work.');
      }
    })();
  };
  const create = () => {
    setReplaceAsk(false);
    setResult('');
    setMessage('');
    void (async () => {
      try {
        const code = createRecoveryCode();
        await api.updateRecoveryCode!(undefined, code);
        setShown(code);
        setTestKey('');
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'That did not work.');
      }
    })();
  };
  const button = (id: string, text: string, onClick: () => void) => <button type="button" id={id} style={formKitStyle.primaryDim(false)} onClick={onClick}>{text}</button>;
  return (
    <>
      <style>{configSectionStyle.throbKeyframes}</style>
      <p style={formKitStyle.heading}>One-Time Recovery Code</p>
      <p style={formKitStyle.muted}>A random recovery code you keep. Your Secret Recovery Phrase is always needed as well: together they recover this wallet if you forget the password. Keep the code apart from the phrase. There is one code; making a new one replaces the old one, and switches off recovery without the seed phrase if it used this code.</p>
      {shown && (
        <div id="WALLET_RECOVERY_CODE_SHOWN" style={formKitStyle.box(0)}>
          <p style={formKitStyle.heading}>One-time recovery code</p>
          <p style={formKitStyle.muted}>Save this code now. It is shown only once and cannot recover the wallet without your phrase.</p>
          <div style={configSectionStyle.qrBox}><KeyQr text={shown} /><p id="WALLET_RECOVERY_CODE_TEXT" style={configSectionStyle.totpKeyText}>{shown}</p></div>
          <div style={configSectionStyle.totpActionRow}>
            <div style={configSectionStyle.totpActionCell}>{button('WALLET_RECOVERY_CODE_DOWNLOAD', 'Download', () => platform.saveFile(`merit-wallet-recovery-code-${new Date().toISOString().slice(0, 10)}.txt`, `Merit Wallet one-time recovery code
${shown}

Keep this apart from your Secret Recovery Phrase. It cannot recover the wallet by itself.
`, 'text/plain'))}</div>
            <div style={configSectionStyle.totpActionCell}>{button('WALLET_RECOVERY_CODE_COPY', 'Copy code', () => void platform.copyText(shown).catch(() => undefined))}</div>
          </div>
        </div>
      )}
      {api.methods && (
        <>
          <div style={configSectionStyle.passkeyRow}>
            <a href="#" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); test(); }}>Test</a>
          </div>
          <input id="WALLET_RECOVERY_TEST_INPUT" autoComplete="off" placeholder="Paste or type a code to test it, or to update to it" value={testKey} onChange={(e) => setTestKey(e.target.value)} style={formKitStyle.input} />
        </>
      )}
      {replaceAsk && <p id="WALLET_RECOVERY_REPLACE_WARNING" style={configSectionStyle.throbWarn}>WARNING: A new code replaces your current recovery code<br />The old code stops working.</p>}
      {!replaceAsk && message && <p id="WALLET_RECOVERY_CODE_MESSAGE" style={result === 'ok' ? configSectionStyle.throbOk : result === 'bad' ? configSectionStyle.throbError : result === 'warn' ? configSectionStyle.throbWarn : formKitStyle.muted}>{message}</p>}
      {api.updateRecoveryCode && (replaceAsk ? (
        <div style={configSectionStyle.totpActionRow}>
          <div style={configSectionStyle.totpActionCell}>{button('WALLET_REPLACE_CONTINUE', 'Continue', create)}</div>
          <div style={configSectionStyle.totpActionCell}>{button('WALLET_REPLACE_CANCEL', 'Cancel', () => setReplaceAsk(false))}</div>
        </div>
      ) : (
        <div style={configSectionStyle.totpActionRow}>
          <div style={configSectionStyle.totpActionCell}>{button('WALLET_UPDATE_CODE', 'Update', update)}</div>
          <div style={configSectionStyle.totpActionCell}>{button('WALLET_ADD_CODE', 'Generate New Key', () => { setMessage(''); setResult(''); setReplaceAsk(true); })}</div>
        </div>
      ))}
    </>
  );
}

/**
 * 2026-12-04 (owner): Wallet Recovery Security is a check box list of the recovery methods (like the sign-in options): the seed phrase (always), the one-time recovery code and the other methods (ticked once they are set up; ticking one that is not opens
 * Recovery Settings). The settings themselves (reveal the phrase, update the code) are the Recovery Settings page under Manage Security Options: `view="settings"`.
 */
/**
 * 2026-12-04 (owner: "put it back, in a panel under Manage Security Options"): the Set Up Wallet Recovery screen that used to follow login. The password is asked first, then the Secret Recovery Phrase is shown with a one-time recovery code you can choose yourself
 * (or generate); both are kept as the wallet's two recovery methods once you confirm each is saved. A wallet that already has both says so. The secrets leave the screen when it is hidden or after a few minutes.
 */
function RecoverySetupPanel({ api }: { api: WalletSecurityApi }) {
  const setup = api.recoverySetup!;
  const [done, setDone] = useState<boolean | undefined>(undefined);
  const [password, setPassword] = useState('');
  const [phrase, setPhrase] = useState('');
  const [code, setCode] = useState('');
  const [phraseSaved, setPhraseSaved] = useState(false);
  const [codeSaved, setCodeSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { void api.recoveryStatus?.().then((s) => setDone(s.code)).catch(() => setDone(false)); }, []);
  const clear = () => { setPhrase(''); setCode(''); setPassword(''); setPhraseSaved(false); setCodeSaved(false); };
  useSecretClearing(!!phrase, clear, NEW_PHRASE_SHOWN_MAX_MS);
  const problem = code.trim() ? recoveryCodeProblem(code) : 'Type a one-time recovery code, or press Generate.';
  const prepare = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const made = await setup.prepare(password);
      setPhrase(made.phrase);
      setCode(made.code);
      setPhraseSaved(false);
      setCodeSaved(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Recovery setup could not start.');
    } finally {
      setBusy(false);
    }
  };
  const finish = async () => {
    setBusy(true);
    setError('');
    try {
      await setup.enable(password, code.trim());
      clear();
      setDone(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Recovery setup could not be saved.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div id="WALLET_RECOVERY_SETUP" style={configSectionStyle.securityColumn}>
      <p style={formKitStyle.heading}>Set Up Wallet Recovery</p>
      {done === true && <p id="WALLET_RECOVERY_SETUP_DONE" style={formKitStyle.muted}>Wallet recovery is set up: your Secret Recovery Phrase and a one-time recovery code recover this wallet together. To change the code, use Update One-Time Recovery Code.</p>}
      {done === false && !phrase && (
        <form onSubmit={(e) => void prepare(e)} style={formKitStyle.box(0)}>
          <p style={formKitStyle.muted}>Save both your Secret Recovery Phrase and a one-time recovery code. Together they can change the password while keeping every account. Enter your wallet password to show them.</p>
          <PasswordField placeholder="Current wallet password" ariaLabel="Current wallet password" autoComplete="current-password" value={password} onChange={setPassword} />
          <button type="submit" id="WALLET_RECOVERY_SETUP_SHOW" disabled={busy || !password} style={formKitStyle.primaryDim(busy || !password)}>{busy ? 'Checking…' : 'Show recovery materials'}</button>
        </form>
      )}
      {done === false && !!phrase && (
        <div style={formKitStyle.box(0)}>
          <p style={formKitStyle.muted}>Secret Recovery Phrase</p>
          <textarea id="WALLET_RECOVERY_SETUP_PHRASE" readOnly value={phrase} rows={3} style={formKitStyle.inputNoResize} />
          <p style={formKitStyle.muted}>One-time recovery code: type your own (at least 4 letters or digits, 3 different characters) or generate one.</p>
          <div style={formKitStyle.codeRow}>
            <input id="WALLET_RECOVERY_SETUP_CODE" type="text" autoComplete="off" aria-label="One-time recovery code" value={code} onChange={(e) => setCode(e.target.value)} style={formKitStyle.codeInput} />
            <button type="button" id="WALLET_RECOVERY_SETUP_GENERATE" style={formKitStyle.generateButton} onClick={() => setCode(createRecoveryCode())}>Generate<br />Recovery</button>
          </div>
          {problem && <p style={formKitStyle.error}>{problem}</p>}
          <label style={configSectionStyle.accessRequiredRow}><input id="WALLET_RECOVERY_SETUP_PHRASE_SAVED" type="checkbox" checked={phraseSaved} style={statusCheckBox(phraseSaved)} onChange={(e) => setPhraseSaved(e.target.checked)} /> I saved the phrase securely.</label>
          <label style={configSectionStyle.accessRequiredRow}><input id="WALLET_RECOVERY_SETUP_CODE_SAVED" type="checkbox" checked={codeSaved} style={statusCheckBox(codeSaved)} onChange={(e) => setCodeSaved(e.target.checked)} /> I saved the recovery code separately.</label>
          <button type="button" id="WALLET_RECOVERY_SETUP_FINISH" disabled={busy || !phraseSaved || !codeSaved || !!problem} style={formKitStyle.primaryDim(busy || !phraseSaved || !codeSaved || !!problem)} onClick={() => void finish()}>{busy ? 'Saving…' : 'Finish recovery setup'}</button>
          <button type="button" id="WALLET_RECOVERY_SETUP_HIDE" disabled={busy} style={formKitStyle.ghost} onClick={clear}>Hide these materials</button>
        </div>
      )}
      {error && <p role="alert" style={formKitStyle.error}>{error}</p>}
    </div>
  );
}

export default function WalletSecuritySection({ api, view = 'status', host }: { api: WalletSecurityApi; view?: 'status' | 'settings' | 'code' | 'file' | 'passkeyRecovery' | 'questions'; /** for the 'methods' view: the device's passkey store and the name shown in it */ host?: { credentials?: CredentialsContainer; accountLabel?: string } }) {
  const [bodyShown, setBodyShown] = useState(false);
  const [infoShown, setInfoShown] = useState(false);
  // opening the Wallet Security section asks for the wallet password first (the section row calls requestSecurityOpen); the dialog is this component's, which stays mounted while the section is closed
  const [gate, setGate] = useState<{ answer: (allowed: boolean) => void; key: SecurityAccessKey } | undefined>(undefined);
  const platform = usePlatform();
  const [status, setStatus] = useState<{ code: boolean; file: boolean; passkey: boolean; questions?: boolean }>({ code: false, file: false, passkey: false, questions: false });
  // 2026-12-05 (owner: "yes"): whether recovery without the seed phrase is on, shown as the last row of the list
  const [phraseFreeOn, setPhraseFreeOn] = useState(false);
  // 2026-12-28 (owner): a set-up option's box switches it off and on; one that is not set up opens its page
  const [off, setOff] = useState<string[]>(() => readRecoveryOff(platform.storage));
  const [switchNotice, setSwitchNotice] = useState('');
  // how many saved methods can open the wallet without the phrase (2026-12-28, owner: personal questions count too, with 3 right answers); it takes two
  const [phraseFreeReady, setPhraseFreeReady] = useState(0);
  const saveOff = (next: string[]) => { setOff(next); writeRecoveryOff(platform.storage, next); };
  const flip = (key: string, configured: boolean, on: boolean, open: () => void) => {
    setSwitchNotice('');
    if (!configured) { if (on) open(); return; }
    if (on) return saveOff(off.filter((item) => item !== key));
    const set = [status.code && 'recovery-code', status.file && 'recovery-file', status.passkey && 'passkey-prf', status.questions && 'personal-questions'];
    if (key !== 'phrase-free' && !set.some((item) => item && item !== key && !off.includes(item))) return setSwitchNotice('Keep at least one recovery option on, or a forgotten password cannot be recovered.');
    saveOff([...off.filter((item) => item !== key), key]);
  };
  const readStatus = () => {
    void api.methods?.list().then((list) => setPhraseFreeReady(list.filter((m) => ['recovery-code', 'recovery-file', 'passkey-prf', 'personal-questions'].includes(m.type)).length)).catch(() => undefined);
    void api.recoveryStatus?.().then((next) => {
      setStatus(next);
      // an option that is no longer set up starts switched on the next time it is
      const gone = [!next.code && 'recovery-code', !next.file && 'recovery-file', !next.passkey && 'passkey-prf', !next.questions && 'personal-questions'];
      const current = readRecoveryOff(platform.storage);
      const kept = current.filter((item) => !gone.includes(item));
      if (kept.length !== current.length) saveOff(kept); else setOff(current);
    }).catch(() => undefined);
    void api.phraseFree?.methods().then((methods) => setPhraseFreeOn(methods.length > 0)).catch(() => undefined);
  };
  useEffect(() => {
    if (view !== 'status') return undefined;
    readStatus();
    return onSecuritySectionOpened(() => { setBodyShown(false); readStatus(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  const canVerify = !!api.revealPhrase;
  // 2026-12-05 (owner): each dropdown has its own setting; one that is not required opens at once, one that is required shows the password dialog first
  useEffect(() => (view === 'status' && canVerify ? registerSecurityGate((answer, key) => (platform.storage.get(securityAccessStorageKey(key)) === 'false' ? answer(true) : setGate({ answer, key }))) : undefined), [canVerify, view, platform]);
  const canUpdate = !!api.updateRecoveryCode;
  if (view === 'questions') return api.methods ? <PersonalQuestionsPanel api={api.methods} /> : null;
  if (view === 'file' || view === 'passkeyRecovery') return api.methods ? <RecoveryMethodsPanel which={view === 'file' ? 'file' : 'passkey'} api={api.methods} credentials={host?.credentials} accountLabel={host?.accountLabel} /> : null;
  if (view === 'code') return api.updateRecoveryCode || api.recoverySetup ? <RecoveryCodePage api={api} /> : null;
  if (!api.revealPhrase && !canUpdate) return null;
  if (view === 'settings') return <div style={configSectionStyle.securityColumn}><SeedPhraseRows api={api} host={host} /></div>;
  return (
    <div style={configSectionStyle.securityColumn}>
      {gate && (
        <PasswordPromptDialog
          title={SECURITY_ACCESS_LABELS[gate.key]}
          message={`Enter your wallet password to open ${SECURITY_ACCESS_LABELS[gate.key]}.`}
          confirmLabel="Open"
          onClose={() => { gate.answer(false); setGate(undefined); }}
          onConfirm={async (password) => {
            await api.revealPhrase!(password);
            gate.answer(true);
            setGate(undefined);
          }}
        />
      )}
      <div style={configSectionStyle.revealGroupTitleRow}>
        <span style={configSectionStyle.revealGroupTitle}>
          Wallet Recovery Security{' '}
          <button type="button" id="WALLET_RECOVERY_INFO" aria-label="About Wallet Recovery Security" aria-expanded={infoShown} onClick={() => setInfoShown((v) => !v)} style={recoveryPhraseStyle.optionInfo}>
            <img src={STATIC_INFO_ICON_URL} alt="Info" style={recoveryPhraseStyle.optionInfoImage} />
          </button>
        </span>
        <button type="button" aria-label={bodyShown ? 'Hide the recovery options' : 'Show the recovery options'} aria-expanded={bodyShown} onClick={() => (bodyShown ? setBodyShown(false) : openWhenAllowed('recovery', () => { readStatus(); setBodyShown(true); }))} style={recoveryPhraseStyle.chevronButton}>
          {bodyShown ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>
      </div>
      {infoShown && <p id="WALLET_RECOVERY_INFO_TEXT" style={formKitStyle.muted}>{RECOVERY_PHRASE_INFO}</p>}
      {bodyShown && (
        <div id="WALLET_RECOVERY_OPTIONS" style={configSectionStyle.manageGroup}>
          {api.recoveryStatus && (
            <>
              <OptionTitle id="WALLET_RECOVERY_CODE" title="Use one-time recovery code" info={RECOVERY_CODE_INFO} active={{ checked: status.code && !off.includes('recovery-code'), onChange: (on) => flip('recovery-code', status.code, on, openRecoverySettings) }} />
              <OptionTitle id="WALLET_RECOVERY_FILE" title="Use recovery file or paper key" info={RECOVERY_FILE_INFO} active={{ checked: status.file && !off.includes('recovery-file'), onChange: (on) => flip('recovery-file', status.file, on, openRecoveryFile) }} />
              <OptionTitle id="WALLET_RECOVERY_PASSKEY" title="Use recovery passkey" info={RECOVERY_PASSKEY_INFO} active={{ checked: status.passkey && !off.includes('passkey-prf'), onChange: (on) => flip('passkey-prf', status.passkey, on, openRecoveryPasskey) }} />
              {api.methods && <OptionTitle id="WALLET_RECOVERY_QUESTIONS" title="Use personal questions" info={RECOVERY_QUESTIONS_INFO} active={{ checked: !!status.questions && !off.includes('personal-questions'), onChange: (on) => flip('personal-questions', !!status.questions, on, openRecoveryQuestions) }} />}
              {api.phraseFree && api.methods && <OptionTitle id="WALLET_RECOVERY_PHRASE_FREE" title="Use recovery without seed phrase" info={RECOVERY_PHRASE_FREE_INFO} active={{ checked: phraseFreeOn && !off.includes('phrase-free'), onChange: (on) => { if (on && !phraseFreeOn && phraseFreeReady < 2) return setSwitchNotice('Recovery without the seed phrase needs two of: one-time recovery code, recovery file or paper key, recovery passkey, personal questions. Set up a second one first.'); flip('phrase-free', phraseFreeOn, on, openPhraseFreeSettings); } }} />}
            </>
          )}
          {switchNotice && <p id="WALLET_RECOVERY_SWITCH_NOTICE" style={formKitStyle.error}>{switchNotice}</p>}
        </div>
      )}
    </div>
  );
}
