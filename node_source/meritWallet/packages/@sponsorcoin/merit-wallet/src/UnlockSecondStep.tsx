// File: src/UnlockSecondStep.tsx
//
// 2026-11-13 (owner request: sign-in options): after the password is typed on the unlock screen, the steps the person switched on in Config -> Security (passkey, authenticator app) are asked for here, and only when every
// one passes does the unlock go ahead (MeritWallet then calls the host's password submit). These steps are checked on this device.
'use client';

import { configSectionStyle, formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { useEffect, useRef, useState } from 'react';
import type { SignInHost, SignInOptions } from './security/signInOptions';

const muted = formKitStyle.muted;

export default function UnlockSecondStep({ steps, signIn, onPassed, onCancel }: { steps: SignInOptions; signIn: SignInHost; onPassed(): void; onCancel(): void }) {
  const [passkeyOk, setPasskeyOk] = useState(!steps.passkey);
  const [totpOk, setTotpOk] = useState(!steps.totp);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // 2026-12-04: a backup code stands in for the authenticator's code when the phone is lost
  const [useBackup, setUseBackup] = useState(false);

  const started = useRef(false);
  // The passkey is used as soon as this step shows: no button to press, the device asks straight away (a Try again button appears only if it was refused).
  useEffect(() => {
    if (!steps.passkey || started.current) return;
    started.current = true;
    void usePasskey();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const usePasskey = async () => {
    setBusy(true);
    setError('');
    const ok = await signIn.verifyPasskey();
    setBusy(false);
    if (!ok) return setError('The passkey was not confirmed.');
    setPasskeyOk(true);
    if (totpOk) onPassed();
  };
  const checkCode = async () => {
    setBusy(true);
    setError('');
    const ok = await signIn.verifyTotp(code);
    setBusy(false);
    if (!ok) return setError('That code did not match. Check the code in your app and try again.');
    setTotpOk(true);
    setCode('');
    if (passkeyOk) onPassed();
  };

  const checkBackup = async () => {
    setBusy(true);
    setError('');
    const ok = (await signIn.useBackupCode?.(code)) ?? false;
    setBusy(false);
    if (!ok) return setError('That backup code did not match, or it was already used.');
    setTotpOk(true);
    setCode('');
    if (passkeyOk) onPassed();
  };
  const codeReady = useBackup ? code.replace(/[^A-Za-z0-9]/g, '').length === 8 : code.replace(/\s/g, '').length === 6;
  return (
    <div id="WALLET_UNLOCK_SECOND_STEP" style={formKitStyle.box('12px')}>
      {passkeyOk && <p style={formKitStyle.heading}>One more step</p>}
      {!passkeyOk && (
        <>
          <p style={muted}>{error ? 'Your passkey was not confirmed.' : 'Confirm with your passkey on this device…'}</p>
          {!busy && error && <button type="button" id="WALLET_UNLOCK_PASSKEY" style={formKitStyle.primary} onClick={() => void usePasskey()}>Try again</button>}
        </>
      )}
      {passkeyOk && !totpOk && (
        <>
          <p style={muted}>{useBackup ? 'Type one of your backup codes. Each works once.' : 'Type the 6 digit code from your authenticator app.'}</p>
          <input id="WALLET_UNLOCK_TOTP_CODE" inputMode={useBackup ? 'text' : 'numeric'} autoComplete="one-time-code" maxLength={useBackup ? 9 : 7} placeholder={useBackup ? 'Backup code' : '6 digit code'} value={code} onChange={(e) => setCode(e.target.value)} style={formKitStyle.input} />
          <button type="button" id="WALLET_UNLOCK_TOTP" disabled={busy || !codeReady} style={formKitStyle.primaryDim(busy || !codeReady)} onClick={() => void (useBackup ? checkBackup() : checkCode())}>{busy ? 'Checking…' : 'Unlock'}</button>
          {signIn.useBackupCode && <a href="#" id="WALLET_UNLOCK_BACKUP_TOGGLE" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); setUseBackup((v) => !v); setCode(''); setError(''); }}>{useBackup ? 'Use the authenticator code instead' : 'Use a backup code instead'}</a>}
        </>
      )}
      {error && passkeyOk && <p style={formKitStyle.error}>{error}</p>}
      <button type="button" id="WALLET_UNLOCK_CANCEL" style={formKitStyle.ghost} onClick={onCancel}>Back</button>
    </div>
  );
}
