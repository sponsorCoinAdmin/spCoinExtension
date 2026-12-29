// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/WalletOnboardingPanel.tsx
//
// 2026-10-08 (docs/meritWalletNpmDesignToDo.txt, tables rows 21 and 23) -- first-run setup for a wallet that owns its keys, MetaMask's onboarding:
// choose a password and either create a new wallet (the Secret Recovery Phrase is shown ONCE, and the user must confirm they saved it before
// continuing) or import an existing phrase. Host-independent: the host supplies two async calls and gets told when setup is finished.
'use client';

import { formKitStyle, mergeStyle, tableDataScaleZoomStyle } from '@sponsorcoin/spcoin-common/styles';
import { useMessagePanelsScale, usePinchMessagePanels } from '@sponsorcoin/spcoin-panels';
import { useMemo, useState } from 'react';
import PasswordField from './PasswordField';
import { usePlatform, withPasskeyRoom } from './platform/platform';
import PasswordRecoveryPanel from './PasswordRecoveryPanel';
import { derivePrfSecret } from './security/passkey';
import { saveQuestionKit } from './security/personalQuestions';
import { backupRecovery } from './vault/backupFile';
import type { RecoveryMethodInput } from './vault/vaultCrypto';
import { isValidMnemonic, normalizeMnemonic } from './vault/walletAccounts';
import { MIN_WALLET_PASSWORD_LENGTH } from './session/walletSession';
import { createRecoveryCode, recoveryCodeProblem } from './vault/vaultCrypto';
import RecoveryPhraseScreen from './RecoveryPhraseScreen';
import PanelTitle from './panels/PanelTitle';
import { walletPalette } from '@sponsorcoin/spcoin-common';

export interface WalletOnboardingPanelProps {
  /** Create a new wallet under `password`; resolves with the Secret Recovery Phrase to show once. */
  /** `recoveryCode`: the one-time code the person chose (blank: the vault makes one). */
  createWallet(password: string, recoveryCode?: string): Promise<{ recoveryPhrase: string; recoveryCode?: string }>;
  /** 2026-12-03 (owner): called when the person presses Continue on the phrase page, before onDone: the host marks the wallet created (walletCreated). A wallet never marked is discarded at the next start. */
  completeSetup?(): Promise<void>;
  /** 2026-12-03 (owner: Back on the phrase page means creating the wallet again): remove the wallet that was just created, so the Create form can make it again. Omitted: the phrase page has no back arrow. */
  discardWallet?(password: string): Promise<void>;
  /** Restore a wallet from an existing phrase under `password`. */
  importWallet(recoveryPhrase: string, password: string): Promise<{ recoveryCode?: string } | void>;
  /** 2026-10-12 (accountAuthDesign V8): restore the wallet from an encrypted backup file (its text) and the password it was made with. Omitted: the option is not shown. */
  restoreBackup?(file: string, password: string): Promise<void>;
  /** 2026-12-28: restore a backup file whose password is forgotten, with its recovery methods, under a new password. Omitted: the link is not shown. */
  recoverBackup?(file: string, methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
  /** The device's passkey store, injected so this shared component never touches the device; used by recoverBackup for a recovery passkey. */
  credentials?: CredentialsContainer;
  /** Setup is finished and the wallet is unlocked. */
  onDone(): void;
}

type Step = 'choose' | 'create' | 'phrase' | 'import' | 'restore' | 'restoreRecover';

const box = formKitStyle.box('12px');
// 2026-12-03 (owner): no white or light-blue fields. Chrome paints a saved login or email over a filled field (:-webkit-autofill); this keeps the dark field and white text. The placeholders are one pixel smaller so each fits its box.
const SETUP_CSS = [
  '#WALLET_ONBOARDING_CREATE input::placeholder, #WALLET_ONBOARDING_IMPORT input::placeholder, #WALLET_ONBOARDING_IMPORT textarea::placeholder { font-size: calc(1em - 1px); }',
  `#WALLET_ONBOARDING_CREATE input:-webkit-autofill, #WALLET_ONBOARDING_IMPORT input:-webkit-autofill, #WALLET_ONBOARDING_RESTORE input:-webkit-autofill { -webkit-box-shadow: 0 0 0 1000px ${walletPalette.background} inset !important; box-shadow: 0 0 0 1000px ${walletPalette.background} inset !important; -webkit-text-fill-color: ${walletPalette.text} !important; caret-color: ${walletPalette.text}; transition: background-color 9999s ease-out 0s; }`,
].join(' ');
const primary = formKitStyle.primary;
const ghost = formKitStyle.ghost;
const field = formKitStyle.input;
const muted = formKitStyle.muted;
const err = formKitStyle.error;

export default function WalletOnboardingPanel({ createWallet, discardWallet, completeSetup, importWallet, restoreBackup, recoverBackup, credentials, onDone }: WalletOnboardingPanelProps) {
  const platform = usePlatform();
  const [step, setStep] = useState<Step>('choose');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  // 2026-12-03 (owner): the code is optional. The field starts empty; the Create button next to it fills in a random one the person may edit.
  const [chosenCode, setChosenCode] = useState('');
  // The code the person typed or generated on the Create form was already seen there, so the phrase page does not show it again. A code the vault made (the box was blank) is shown on the phrase page, the only place it can be saved.
  const [codeChosenHere, setCodeChosenHere] = useState(false);
  const [phraseInput, setPhraseInput] = useState('');
  const [backupText, setBackupText] = useState('');
  const [backupName, setBackupName] = useState('');
  // what the chosen file can be recovered with (null: not a readable backup)
  const backup = useMemo(() => {
    if (!backupText) return null;
    try {
      return backupRecovery(backupText);
    } catch {
      return null;
    }
  }, [backupText]);
  const [phrase, setPhrase] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // 2026-12-12 (owner): the setup pages size with the Message Panels slider and a pinch / ctrl + wheel, like MESSAGE_PANEL
  const messageScale = useMessagePanelsScale();
  const pinch = usePinchMessagePanels();
  const zoomBox = mergeStyle(box, mergeStyle(tableDataScaleZoomStyle(messageScale), pinch.style));

  // 2026-12-03 (owner): every setup panel has the same centered title and the back arrow at the top left (the PanelTitle of the wallet), not a Back button at the bottom.
  const goChoose = () => { setError(''); setStep('choose'); };
  const title = (text: string, back = true) => <PanelTitle title={text} onBackClick={back ? goChoose : undefined} hideBackButton={!back} hideMenuButton />;

  const passwordProblem = () =>
    password.length < MIN_WALLET_PASSWORD_LENGTH ? `Password must be at least ${MIN_WALLET_PASSWORD_LENGTH} characters.` : password !== confirm ? 'Passwords do not match.' : '';

  const passwordFields = (
    <>
      <PasswordField autoComplete="new-password" placeholder="Password" value={password} onChange={setPassword} />
      <PasswordField autoComplete="new-password" placeholder="Confirm password" value={confirm} onChange={setConfirm} />
    </>
  );

  if (step === 'create') {
    return (
      <form
        id="WALLET_ONBOARDING_CREATE"
        ref={pinch.ref}
        style={zoomBox}
        onSubmit={(e) => {
          e.preventDefault();
          const problem = passwordProblem();
          if (problem) return setError(problem);
          const codeProblem = chosenCode.trim() ? recoveryCodeProblem(chosenCode) : '';
          if (codeProblem) return setError(codeProblem);
          setBusy(true);
          setError('');
          createWallet(password, chosenCode.trim() || undefined)
            .then((result) => {
              setCodeChosenHere(!!chosenCode.trim());
              setPhrase(result.recoveryPhrase);
              setRecoveryCode(result.recoveryCode ?? '');
              // the password stays in memory only until Continue or Back (Back needs it to discard the new wallet)
              setStep('phrase');
            })
            .catch((e2: unknown) => setError(e2 instanceof Error ? e2.message : 'The wallet could not be created.'))
            .finally(() => setBusy(false));
        }}
      >
        {title('Create wallet')}
        <style>{SETUP_CSS}</style>
        <p style={muted}>Choose a password. It unlocks this wallet on this device.</p>
        {passwordFields}
        <div style={formKitStyle.codeRow}>
          <input
            type="text"
            autoComplete="off"
            name="oneTimeRecoveryCode"
            aria-label="One-time recovery code (optional)"
            placeholder="One-time recovery code: (Optional)"
            title="Optional. Press Create to make a random one-time recovery code, or type your own: at least 4 letters or digits, 3 different characters. You need it together with your Secret Recovery Phrase to recover this wallet. It is shown once and cannot be shown again, so save it somewhere safe. Left blank, one is made for you."
            value={chosenCode}
            onChange={(e) => setChosenCode(e.target.value)}
            style={formKitStyle.codeInput}
          />
          <button type="button" style={formKitStyle.generateButton} onClick={() => setChosenCode(createRecoveryCode())}>Generate<br />Recovery</button>
        </div>
        {error && <p style={err}>{error}</p>}
        <button type="submit" disabled={busy} style={formKitStyle.primaryDim(busy)}>{busy ? 'Creating…' : 'Create wallet'}</button>
      </form>
    );
  }

  if (step === 'phrase') {
    const goBack = !discardWallet ? undefined : () => {
      if (platform.confirm && !platform.confirm('Going back discards this new wallet and its Secret Recovery Phrase, and you create it again. Go back?')) return;
      setBusy(true);
      discardWallet(password)
        .then(() => { setPhrase(''); setRecoveryCode(''); setError(''); setStep('create'); })
        .catch((e2: unknown) => setError(e2 instanceof Error ? e2.message : 'The new wallet could not be discarded.'))
        .finally(() => setBusy(false));
    };
    return <RecoveryPhraseScreen recoveryPhrase={phrase} recoveryCode={recoveryCode || undefined} hideCodeText={codeChosenHere} autoHide={false} onBack={busy ? undefined : goBack} onContinue={() => {
      setBusy(true);
      Promise.resolve(completeSetup?.())
        .then(() => { setPhrase(''); setRecoveryCode(''); setPassword(''); setConfirm(''); setChosenCode(''); onDone(); })
        .catch((e2: unknown) => setError(e2 instanceof Error ? e2.message : 'The wallet setup could not be finished.'))
        .finally(() => setBusy(false));
    }} />;
  }

  if (step === 'restoreRecover' && recoverBackup && backup) {
    const recover = (methods: RecoveryMethodInput[], newPassword: string) => recoverBackup(backupText, methods, newPassword);
    return (
      <div id="WALLET_ONBOARDING_RESTORE_RECOVER" ref={pinch.ref} style={zoomBox}>
        <PasswordRecoveryPanel
          recover={recover}
          availableMethods={backup.methods}
          phraseFree={backup.phraseFree.length === 2 ? { methods: backup.phraseFree, recover } : undefined}
          secretProviders={credentials ? { 'passkey-prf': () => withPasskeyRoom(platform, () => derivePrfSecret(credentials)) } : undefined}
          cancelText="Back"
          onCancel={() => setStep('restore')}
          onRecovered={() => { setBackupText(''); onDone(); }}
        />
      </div>
    );
  }

  if (step === 'restore' && restoreBackup) {
    return (
      <form
        id="WALLET_ONBOARDING_RESTORE"
        ref={pinch.ref}
        style={zoomBox}
        onSubmit={(e) => {
          e.preventDefault();
          if (!backupText) return setError('Choose a backup file first.');
          setBusy(true);
          setError('');
          restoreBackup(backupText, password)
            .then(() => {
              setPassword('');
              setBackupText('');
              onDone();
            })
            .catch((e2: unknown) => setError(e2 instanceof Error ? e2.message : 'The backup could not be restored.'))
            .finally(() => setBusy(false));
        }}
      >
        {title('Restore wallet')}
        <style>{SETUP_CSS}</style>
        <p style={muted}>Choose the backup file and enter the password it was made with.</p>
        <input
          type="file"
          accept=".json,application/json"
          style={field}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            setBackupName(file.name);
            void file.text().then((text) => {
              setBackupText(text);
              // personal questions travel with the backup: keep them here so they can be asked
              try {
                const { questionKit } = backupRecovery(text);
                if (questionKit) saveQuestionKit(platform.storage, questionKit);
              } catch {
                // not a backup file: Restore says so
              }
            });
          }}
        />
        {backupName && <p style={muted}>{backupName}</p>}
        <PasswordField autoComplete="current-password" placeholder="Backup password" value={password} onChange={setPassword} />
        {error && <p style={err}>{error}</p>}
        <button type="submit" disabled={busy || !backupText || !password} style={formKitStyle.primaryDim(busy || !backupText || !password)}>{busy ? 'Restoring…' : 'Restore wallet'}</button>
        {recoverBackup && !!backup?.methods.length && <button type="button" id="WALLET_RESTORE_FORGOT" style={ghost} onClick={() => { setError(''); setPassword(''); setStep('restoreRecover'); }}>Forgot the backup password? Use your recovery items</button>}
      </form>
    );
  }

  if (step === 'import') {
    const normalized = normalizeMnemonic(phraseInput);
    return (
      <form
        id="WALLET_ONBOARDING_IMPORT"
        ref={pinch.ref}
        style={zoomBox}
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          void (async () => {
            try {
              if (!(await isValidMnemonic(normalized))) throw new Error('That Secret Recovery Phrase is not valid.');
              const problem = passwordProblem();
              if (problem) throw new Error(problem);
              const imported = await importWallet(normalized, password);
              if (imported && imported.recoveryCode) {
                setPhrase(normalized);
                setRecoveryCode(imported.recoveryCode);
                setPassword('');
                setConfirm('');
                setPhraseInput('');
                setStep('phrase');
                return;
              }
              setPassword('');
              setConfirm('');
              setPhraseInput('');
              onDone();
            } catch (e2) {
              setError(e2 instanceof Error ? e2.message : 'The wallet could not be imported.');
            } finally {
              setBusy(false);
            }
          })();
        }}
      >
        {title('Import wallet')}
        <style>{SETUP_CSS}</style>
        <p style={muted}>Enter your 12-word Secret Recovery Phrase, then choose a password for this device.</p>
        <textarea rows={3} placeholder="Secret Recovery Phrase" value={phraseInput} onChange={(e) => setPhraseInput(e.target.value)} style={formKitStyle.inputNoResize} />
        {passwordFields}
        {error && <p style={err}>{error}</p>}
        <button type="submit" disabled={busy || !phraseInput.trim()} style={formKitStyle.primaryDim(busy || !phraseInput.trim())}>{busy ? 'Importing…' : 'Import wallet'}</button>
      </form>
    );
  }

  return (
    <div id="WALLET_ONBOARDING" ref={pinch.ref} style={zoomBox}>
      {title('Set up your wallet', false)}
      <p style={muted}>This wallet keeps your keys on this device, encrypted with your password.</p>
      <button type="button" style={primary} onClick={() => { setError(''); setStep('create'); }}>Create a new wallet</button>
      <button type="button" style={ghost} onClick={() => { setError(''); setStep('import'); }}>I already have a Secret Recovery Phrase</button>
      {restoreBackup ? <button type="button" style={ghost} onClick={() => { setError(''); setStep('restore'); }}>Restore from a backup file</button> : null}
    </div>
  );
}
