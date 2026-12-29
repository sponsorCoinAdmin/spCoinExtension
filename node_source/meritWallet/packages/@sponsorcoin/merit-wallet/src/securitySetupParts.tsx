// File: src/securitySetupParts.tsx
//
// 2026-12-04 (owner): the pieces of the sign-in options that the passkey and the authenticator app each own: the option's title row, the setup bodies, and SecuritySetupPage, the page the Config rows open (a panel pushed on the display stack:
// SECURITY_PASSKEY_PANEL / SECURITY_AUTHENTICATOR_PANEL, so Back returns to Wallet Security). First-run setup (no panels) shows the same bodies inline under their rows. State lives in the body, so closing the page drops the new key.
'use client';

import { configSectionStyle, formKitStyle, recoveryPhraseStyle, statusCheckBox, mergeStyle, tableDataScaleZoomStyle } from '@sponsorcoin/spcoin-common/styles';
import { useMessagePanelsScale, usePinchMessagePanels } from '@sponsorcoin/spcoin-panels';
import { STATIC_INFO_ICON_URL } from '@sponsorcoin/spcoin-feeds/shared';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePlatform, withPasskeyRoom } from './platform/platform';
import { passkeysSupported, registerPasskey } from './security/passkey';
import { onSecuritySectionOpened, openWhenAllowed, securityAccessStorageKey, securityResumeActive, type SecurityAccessKey } from './security/securityGate';
import { generateTotpSecret, otpauthUri, verifyTotp } from './security/totp';
import { qrModules, qrSvg } from './security/qr';
import type { SecuritySetupHost } from './SecuritySetupScreen';

export const TOTP_INFO =
  'An authenticator app keeps a secret key and turns it into a 6 digit code that changes every 30 seconds. When a second step is asked for, you type the current code. Someone who knows your password still cannot approve without your phone. If you lose the phone, set it up again.';
export const PASSKEY_INFO =
  'A passkey is a private key held by this device, your phone or a security key, and unlocked with your fingerprint, face or screen lock. It never leaves the device and cannot be phished. Approving means unlocking the device instead of typing a code. If you lose the device, set it up again.';

export const SIGN_IN_SECURITY_INFO = 'What the wallet asks for when you unlock it: your password, and optionally a second step (a passkey or an authenticator app code). A second step proves it is really you, so a password alone is not enough.';
export const MANAGE_SECURITY_INFO = 'The settings pages for this wallet: the password, the seed phrase and the ways to recover it (one-time code, recovery file or paper key, recovery passkeys), and your sign-in passkeys and authenticator app.';

export const PASSWORD_INFO = 'The password unlocks this wallet on this device and protects its keys, so it is always on and cannot be switched off.';

export const muted = formKitStyle.muted;
export const box = formKitStyle.box('12px');
const passwordCard = formKitStyle.box('12px 0 12px 12px');

/** 2026-12-05 (owner): the "Access Security Required" check box of one dropdown. Checked (the default): the wallet password is asked before the dropdown opens. It sits inside the dropdown, so it can only be changed once the dropdown is open. */
export function AccessRequiredCheckbox({ accessKey = 'manage' }: { accessKey?: SecurityAccessKey }) {
  const platform = usePlatform();
  const [on, setOn] = useState(() => platform.storage.get(securityAccessStorageKey(accessKey)) !== 'false');
  return (
    <label id={`WALLET_ACCESS_REQUIRED_${accessKey}`} style={configSectionStyle.accessRequiredRowEnd}>
      Require password to open this
      <input
        type="checkbox"
        checked={on}
        style={statusCheckBox(on)}
        onChange={(event) => {
          setOn(event.target.checked);
          platform.storage.set(securityAccessStorageKey(accessKey), String(event.target.checked));
        }}
      />
    </label>
  );
}

/** 2026-12-04 (owner): a collapsible section heading laid out like Wallet Recovery Security: the title, the info icon at its end, then the chevron; pressing the icon shows or hides what the section is for under the row. */
export function HeadingWithInfo({ id, title, info, open, onToggle }: { id: string; title: string; info: string; open: boolean; onToggle(): void }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <div style={configSectionStyle.revealGroupTitleRow}>
        <span style={configSectionStyle.revealGroupTitle}>
          {title}{' '}
          <button type="button" id={id} aria-label={`About ${title}`} aria-expanded={shown} onClick={() => setShown((v) => !v)} style={recoveryPhraseStyle.optionInfo}>
            <img src={STATIC_INFO_ICON_URL} alt="Info" style={recoveryPhraseStyle.optionInfoImage} />
          </button>
        </span>
        <button type="button" id={`${id}_COLLAPSE`} aria-label={open ? `Hide ${title}` : `Show ${title}`} aria-expanded={open} onClick={onToggle} style={recoveryPhraseStyle.chevronButton}>
          {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>
      </div>
      {shown && <p id={`${id}_TEXT`} style={muted}>{info}</p>}
    </>
  );
}

/**
 * An option's header line: its name (press it to open or close the option), a check box that only says whether the method is ACTIVE, and the info icon at the end of the line (the same icon the lists use);
 * pressing the icon shows what the option is for. An option with no `expanded` (coming soon) has a plain name.
 */
export function OptionTitle({ id, title, info, details, expanded, onToggle, onOpen, active, collapse }: { id: string; title: string; info: string; /** 2026-12-04 (owner): the name opens the option's own page (a pushed panel) instead of expanding it here. */ onOpen?(): void; /** 2026-12-04 (owner): more text (the setup steps) that the info icon shows and hides along with `info`. */ details?: ReactNode; expanded?: boolean; onToggle?(): void; /** 2026-12-03 (owner): a down / up chevron after the info icon; `open` is whether the rows it controls are shown. */ collapse?: { open: boolean; onToggle(): void }; /** 2026-12-04 (owner): omitted on a setup page: the on/off switch lives in the Config list, and the page's close X sits where the box would be. */ active?: { checked: boolean; disabled?: boolean; onChange(next: boolean): void } }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <div style={recoveryPhraseStyle.titleRow}>
        <div style={recoveryPhraseStyle.saveLabel}>
          {expanded === undefined && !onOpen ? (
            <span style={formKitStyle.heading}>{title}</span>
          ) : (
            <button type="button" id={`${id}_HEADER`} aria-expanded={onOpen ? undefined : expanded} onClick={onOpen ?? onToggle} style={recoveryPhraseStyle.iconButton('inherit')}>
              <span style={formKitStyle.heading}>{onOpen ? `${title} ›` : `${expanded ? '▾' : '▸'} ${title}`}</span>
            </button>
          )}
          <button type="button" id={id} aria-label={`About ${title}`} title={info} onClick={() => setShown((open) => !open)} style={recoveryPhraseStyle.optionInfo}>
            <img src={STATIC_INFO_ICON_URL} alt="Info" style={recoveryPhraseStyle.optionInfoImage} />
          </button>
          {collapse ? (
            <button type="button" id={`${id}_COLLAPSE`} aria-label={collapse.open ? 'Hide the options above' : 'Show the options above'} aria-expanded={collapse.open} onClick={collapse.onToggle} style={recoveryPhraseStyle.chevronButton}>
              {collapse.open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
          ) : null}
        </div>
        {active && <input type="checkbox" id={`${id}_CHECK`} aria-label={`${title}: active`} title={active.checked ? 'Active' : 'Not active'} checked={active.checked} disabled={active.disabled} style={statusCheckBox(active.checked)} onChange={(e) => active.onChange(e.target.checked)} />}
      </div>
      {shown && <p id={`${id}_TEXT`} style={muted}>{info}</p>}
      {shown && details}
    </>
  );
}


/** 2026-12-04 (owner): the setup link as a QR code an authenticator app scans (it carries the name "Merit Wallet" too). */
function TotpQr({ text }: { text: string }) {
  const modules = useMemo(() => qrModules(text), [text]);
  const quiet = 4;
  const total = modules.length + quiet * 2;
  let path = '';
  modules.forEach((row, y) => row.forEach((dark, x) => { if (dark) path += `M${x + quiet} ${y + quiet}h1v1h-1z`; }));
  return (
    <svg id="WALLET_SECURITY_TOTP_QR" role="img" aria-label="QR code for your authenticator app" viewBox={`0 0 ${total} ${total}`} shapeRendering="crispEdges" style={configSectionStyle.qrImage}>
      <path d={path} fill={configSectionStyle.qrInk} />
    </svg>
  );
}


/** The steps behind the authenticator's info icon. */
export const totpSteps = (
  <>
    <p style={muted}>A free app on your phone (Google Authenticator, Microsoft Authenticator, 1Password or Authy) that shows a new 6 digit code every 30 seconds.</p>
    <p style={muted}>1. Open your authenticator app and choose "Add account" then "Enter a setup key", or scan the QR code.</p>
    <p style={muted}>2. Name the entry "Merit Wallet" and type or copy the key into it.</p>
  </>
);

export function AuthenticatorSetupBody({ host, onEnrolled, onClose, makeSecret = generateTotpSecret, mode }: { host: SecuritySetupHost; /** 2026-12-28: under the two dropdowns: 'test' checks a code and never offers a new key, 'new' starts one even when one is already set up. Omitted: a setup starts when none is kept. */ mode?: 'test' | 'new'; /** the authenticator was verified and kept */ onEnrolled?(): void; /** Cancel on a setup that was never finished: leave. Omitted: a new key is made and the body stays. */ onClose?(): void; makeSecret?: () => string }) {
  const { enrollTotp, accountLabel = 'Merit Wallet', signIn } = host;
  const platform = usePlatform();
  const [, setTick] = useState(0);
  const [done, setDone] = useState(false);
  const enrolled = signIn ? signIn.enrolled().totp : done;
  // "Set up again" starts a new key even though the authenticator is already set up
  const [again, setAgain] = useState(() => mode === 'new' && enrolled);
  const [secret, setSecret] = useState(() => (mode === 'test' || (enrolled && mode !== 'new') ? '' : makeSecret()));
  const [testCode, setTestCode] = useState('');
  const [testResult, setTestResult] = useState<'' | 'ok' | 'bad'>('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [qrCopied, setQrCopied] = useState(false);
  const [openTried, setOpenTried] = useState(false);
  // 2026-12-04: the backup codes, shown once when they are made
  const [codes, setCodes] = useState<string[] | null>(null);
  const [codesCopied, setCodesCopied] = useState(false);
  const settingUp = !!secret && (!enrolled || again);
  const link = otpauthUri(secret, accountLabel);

  // Copy QR Code puts the picture on the clipboard; a device that cannot gets the setup link as text instead
  const copyQr = async () => {
    try {
      if (platform.copyImage) await platform.copyImage(qrSvg(link));
      else await platform.copyText(link);
    } catch {
      try { await platform.copyText(link); } catch { return; }
    }
    setQrCopied(true);
    setTimeout(() => setQrCopied(false), 1500);
  };
  // leaving the setup drops the new key: an authenticator that is already set up stays; one that was never set up leaves
  const cancel = () => {
    setError('');
    setCode('');
    setAgain(false);
    if (mode === 'new' && onClose) onClose();
    else if (enrolled) setSecret('');
    else if (onClose) onClose();
    else setSecret(makeSecret());
  };
  const startAgain = () => {
    setError('');
    setAgain(true);
    setSecret(makeSecret());
    setCode('');
  };
  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      if (!(await verifyTotp(secret, code))) throw new Error('That code did not match. Check the code in your app and try again.');
      await enrollTotp?.(secret);
      const made = await signIn?.createBackupCodes?.();
      if (made) setCodes(made);
      setDone(true);
      setSecret('');
      setCode('');
      setAgain(false);
      onEnrolled?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The authenticator app could not be added.');
    } finally {
      setBusy(false);
      setTick((n) => n + 1);
    }
  };
  const test = async () => { setTestResult((await signIn?.verifyTotp?.(testCode)) ? 'ok' : 'bad'); };
  const testReady = testCode.replace(/\s/g, '').length === 6;
  const makeCodes = async () => {
    setBusy(true);
    setError('');
    try {
      const made = await signIn?.createBackupCodes?.();
      if (made) setCodes(made);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The backup codes could not be made.');
    } finally {
      setBusy(false);
      setTick((n) => n + 1);
    }
  };
  const copyCodes = async () => {
    try {
      await platform.copyText((codes ?? []).join('\n'));
      setCodesCopied(true);
      setTimeout(() => setCodesCopied(false), 1500);
    } catch {
      /* the codes are on the screen to copy by hand */
    }
  };
  const codeReady = code.replace(/\s/g, '').length === 6;
  return (
    <div id="WALLET_SECURITY_TOTP_CARD" style={box}>
      {codes ? (
        <div id="WALLET_SECURITY_BACKUP_CODES" style={box}>
          <p style={formKitStyle.heading}>Backup codes</p>
          <p style={muted}>If you lose your phone, each of these codes works once in place of the authenticator's 6 digit code. They are shown only now: save them somewhere safe, away from this device.</p>
          <div style={configSectionStyle.backupCodeGrid}>{codes.map((c) => <p key={c} style={configSectionStyle.backupCode}>{c}</p>)}</div>
          <div style={configSectionStyle.totpActionRow}>
            <div style={configSectionStyle.totpActionCell}><button type="button" id="WALLET_SECURITY_BACKUP_COPY" style={formKitStyle.primaryDim(false)} onClick={() => void copyCodes()}>{codesCopied ? 'Copied' : 'Copy codes'}</button></div>
            <div style={configSectionStyle.totpActionCell}><button type="button" id="WALLET_SECURITY_BACKUP_SAVED" style={formKitStyle.primaryDim(false)} onClick={() => setCodes(null)}>I saved them</button></div>
          </div>
        </div>
      ) : settingUp ? (
        <div id="WALLET_SECURITY_TOTP" style={box}>
          <p style={formKitStyle.heading}>Set up Authentication</p>
          <div style={configSectionStyle.qrBox}>
            <p style={muted}>Scan with Your Authenticator</p>
            <TotpQr text={link} />
            <p id="WALLET_SECURITY_TOTP_SECRET" style={configSectionStyle.totpKeyText}>{secret}</p>
          </div>
          <a href={link} id="WALLET_SECURITY_TOTP_OPEN" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); platform.openUrl(link, { sameTab: true }); setOpenTried(true); }}>Open in an authenticator app on this device</a>
          {openTried && <p style={muted}>If nothing opened, this device has no authenticator app that takes the link. Scan the QR code or type the key from another device.</p>}
          <p style={muted}>Type the 6 digit code the app now shows:</p>
          <input id="WALLET_SECURITY_TOTP_CODE" inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="6 digit code" value={code} onChange={(e) => setCode(e.target.value)} style={formKitStyle.input} />
          <div style={configSectionStyle.totpActionStack}>
            <div style={configSectionStyle.totpActionCell}>
              <button type="button" disabled={busy || !codeReady} style={formKitStyle.primaryDim(busy || !codeReady)} onClick={() => void confirm()}>{busy ? 'Checking…' : 'Verify and add'}</button>
            </div>
            <div style={configSectionStyle.totpActionCell}>
              <button type="button" id="WALLET_SECURITY_TOTP_COPY_QR" style={formKitStyle.primaryDim(false)} onClick={() => void copyQr()}>{qrCopied ? 'Copied' : 'Copy QR Code'}</button>
            </div>
            <div style={configSectionStyle.totpActionCell}>
              <button type="button" id="WALLET_SECURITY_TOTP_CANCEL" style={formKitStyle.primaryDim(false)} onClick={cancel}>Cancel</button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <p id="WALLET_SECURITY_TOTP_DONE" style={muted}>Authenticator app is set up. The wallet asks for its code when you unlock.</p>
          {mode === 'test' && <>
            <p style={muted}>Type the 6 digit code your app shows now:</p>
            <input id="WALLET_SECURITY_TOTP_TEST_CODE" inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="6 digit code" value={testCode} onChange={(e) => { setTestCode(e.target.value); setTestResult(''); }} style={formKitStyle.input} />
            <button type="button" id="WALLET_SECURITY_TOTP_TEST" disabled={!testReady} style={formKitStyle.primaryDim(!testReady)} onClick={() => void test()}>Test code</button>
            {testResult === 'ok' && <p style={muted}>That code is correct.</p>}
            {testResult === 'bad' && <p style={formKitStyle.error}>That code did not match.</p>}
          </>}
          {signIn?.createBackupCodes && <p id="WALLET_SECURITY_BACKUP_LEFT" style={muted}>{signIn.backupCodesLeft?.() ?? 0} backup codes left.</p>}
          {signIn?.createBackupCodes && <a href="#" id="WALLET_SECURITY_BACKUP_MAKE" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); if (!busy) void makeCodes(); }}>Generate 10 one-time Authentication codes</a>}
          {mode !== 'test' && <a href="#" id="WALLET_SECURITY_TOTP_ADD" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); if (!busy) startAgain(); }}>Set up new Authentication</a>}
          {signIn?.removeTotp && <a href="#" id="WALLET_SECURITY_TOTP_REMOVE" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); if (platform.confirm?.('Remove the authenticator authorization and its backup codes? The wallet will stop asking for an authenticator code when you unlock. Your authenticator app itself is not changed.') ?? true) { signIn.removeTotp?.(); setDone(false); setSecret(''); setTick((n) => n + 1); onEnrolled?.(); } }}>Remove Authorization</a>}
        </>
      )}
      {error && <p style={formKitStyle.error}>{error}</p>}
    </div>
  );
}

/** 2026-12-28 (owner: "it should not assume I want to set up a new authentication"): the Authenticator Settings page is two dropdowns, both closed. A new key and QR code are made only when the second one is opened. */
function AuthenticatorChoices({ host, onEnrolled, makeSecret }: { host: SecuritySetupHost; onEnrolled(): void; makeSecret?: () => string }) {
  const [open, setOpen] = useState<'' | 'test' | 'new'>('');
  const [added, setAdded] = useState(false);
  const enrolled = host.signIn ? host.signIn.enrolled().totp : added;
  const changed = () => { setAdded(true); onEnrolled(); };
  return (
    <>
      <HeadingWithInfo id="WALLET_TOTP_TEST_SECTION" title="Test authentication" info="Check a code from the authenticator app already saved for this wallet in this browser." open={open === 'test'} onToggle={() => setOpen(open === 'test' ? '' : 'test')} />
      {open === 'test' && (enrolled ? <AuthenticatorSetupBody host={host} makeSecret={makeSecret} mode="test" onEnrolled={onEnrolled} /> : <p id="WALLET_TOTP_TEST_NONE" style={muted}>No authenticator is saved for this wallet in this browser. It is saved only after you press Verify and add.</p>)}
      <HeadingWithInfo id="WALLET_TOTP_NEW_SECTION" title="Set up new authentication" info="Makes a new key and QR code. It replaces the current authenticator once you press Verify and add." open={open === 'new'} onToggle={() => setOpen(open === 'new' ? '' : 'new')} />
      {open === 'new' && <AuthenticatorSetupBody host={host} makeSecret={makeSecret} mode="new" onEnrolled={changed} onClose={() => setOpen('')} />}
    </>
  );
}

export function PasskeySetupBody({ host, onEnrolled }: { host: SecuritySetupHost; onEnrolled?(): void }) {
  const { enrollPasskey, credentials, accountLabel = 'Merit Wallet', signIn } = host;
  const platform = usePlatform();
  // 2026-12-04: the registered passkeys, each renamable and removable
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const listed = signIn?.passkeys?.() ?? [];
  const [, setTick] = useState(0);
  const [done, setDone] = useState(false);
  const enrolled = signIn ? signIn.enrolled().passkey : done;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async (kind: 'device' | 'security-key' = 'device') => {
    setBusy(true);
    setError('');
    try {
      const made = await withPasskeyRoom(platform, () => registerPasskey({ id: accountLabel, name: accountLabel }, credentials!, undefined, kind));
      await enrollPasskey?.(kind === 'security-key' ? { ...made, name: made.name ?? 'Security key' } : made);
      setDone(true);
      onEnrolled?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The passkey could not be added.');
    } finally {
      setBusy(false);
      setTick((n) => n + 1);
    }
  };
  return (
    <div id="WALLET_SECURITY_PASSKEY_CARD" style={box}>
      {enrolled ? (
        <>
          <p id="WALLET_SECURITY_PASSKEY_DONE" style={muted}>Passkey is set up. The wallet asks for it when you unlock.</p>
          {listed.map((p) => (
            <div key={p.credentialId} id="WALLET_SECURITY_PASSKEY_ROW" style={configSectionStyle.passkeyRow}>
              {renaming?.id === p.credentialId ? (
                <>
                  <input id="WALLET_SECURITY_PASSKEY_NAME" maxLength={40} value={renaming.name} onChange={(e) => setRenaming({ id: p.credentialId, name: e.target.value })} style={formKitStyle.input} />
                  <a href="#" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); signIn?.renamePasskey?.(p.credentialId, renaming.name); setRenaming(null); setTick((n) => n + 1); }}>Save</a>
                  <a href="#" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); setRenaming(null); }}>Cancel</a>
                </>
              ) : (
                <>
                  <span style={configSectionStyle.passkeyName}>{p.name}{p.addedAt ? ` (added ${new Date(p.addedAt).toLocaleDateString()})` : ''}</span>
                  {signIn?.renamePasskey && <a href="#" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); setRenaming({ id: p.credentialId, name: p.name }); }}>Rename</a>}
                  {signIn?.removePasskey && <a href="#" role="button" style={configSectionStyle.linkAction} onClick={(e) => { e.preventDefault(); if (platform.confirm?.(`Remove "${p.name}"? It will no longer be accepted when you unlock.`) ?? true) { signIn.removePasskey?.(p.credentialId); setDone(false); setTick((n) => n + 1); onEnrolled?.(); } }}>Remove</a>}
                </>
              )}
            </div>
          ))}
          <button type="button" id="WALLET_SECURITY_PASSKEY_ADD" disabled={busy} style={formKitStyle.primaryDim(busy)} onClick={() => void add()}>{busy ? 'Waiting for your device…' : 'Add another sign-in passkey'}</button>
          <button type="button" id="WALLET_SECURITY_SECURITY_KEY_ADD" disabled={busy} style={formKitStyle.primaryDim(busy)} onClick={() => void add('security-key')}>{busy ? 'Waiting for your key…' : 'Add a security key (USB or NFC)'}</button>
        </>
      ) : (
        <>
          <p style={muted}>Use your fingerprint, face or screen lock, or a security key, instead of typing a code. Nothing to type or remember.</p>
          <button type="button" id="WALLET_SECURITY_PASSKEY_ADD" disabled={busy} style={formKitStyle.primaryDim(busy)} onClick={() => void add()}>{busy ? 'Waiting for your device…' : 'Add a sign-in passkey'}</button>
          <button type="button" id="WALLET_SECURITY_SECURITY_KEY_ADD" disabled={busy} style={formKitStyle.primaryDim(busy)} onClick={() => void add('security-key')}>{busy ? 'Waiting for your key…' : 'Add a security key (USB or NFC)'}</button>
        </>
      )}
      {error && <p style={formKitStyle.error}>{error}</p>}
    </div>
  );
}

/** The page a Config row opens: the option's title row (its info icon and an "active" check box that works once it is set up) over its setup body. */
export function SecuritySetupPage(props: Parameters<typeof SecuritySetupPageBody>[0]) {
  // 2026-12-04 (owner): an X in the top right corner of every security page closes it, the same as the back arrow
  // 2026-12-28 (owner): the pages opened from Config follow the Message Panels slider, pinch and Ctrl+scroll, like the Config tab itself
  const scale = useMessagePanelsScale();
  const pinch = usePinchMessagePanels();
  return (
    <div ref={pinch.ref} style={mergeStyle(mergeStyle(configSectionStyle.securityPageFrame, tableDataScaleZoomStyle(scale)), pinch.style)}>
      <button type="button" id="WALLET_SECURITY_PAGE_CLOSE" aria-label="Close" title="Close" onClick={props.onClose} style={configSectionStyle.securityPageClose}><X size={16} /></button>
      <SecuritySetupPageBody {...props} />
    </div>
  );
}

function SecuritySetupPageBody({ kind, host, makeSecret, passwordContent, recoveryContent, codeContent, fileContent, passkeyRecoveryContent, questionsContent }: { kind: SecuritySetupKind; /** the Personal Questions page (kind 'questions') */ questionsContent?: ReactNode; host: SecuritySetupHost; onClose(): void; makeSecret?: () => string; /** the Password Protection settings (kind 'password') */ passwordContent?: ReactNode; /** the reveal and update rows (kind 'recovery') */ recoveryContent?: ReactNode; /** the One-Time Recovery Code page: set it up or replace it (kind 'code') */ codeContent?: ReactNode; /** the Recovery File or Paper Key page (kind 'file') */ fileContent?: ReactNode; /** the Recovery Passkey page (kind 'passkeyRecovery') */ passkeyRecoveryContent?: ReactNode }) {
  if (kind === 'questions') {
    return (
      <div id="RECOVERY_QUESTIONS_SETTINGS" data-panel="RECOVERY_QUESTIONS_SETTINGS" style={box}>
        {questionsContent}
      </div>
    );
  }
  if (kind === 'passkeyRecovery') {
    return (
      <div id="RECOVERY_PASSKEY_SETTINGS" data-panel="RECOVERY_PASSKEY_SETTINGS" style={box}>
        {passkeyRecoveryContent}
      </div>
    );
  }
  if (kind === 'file') {
    return (
      <div id="RECOVERY_FILE_SETTINGS" data-panel="RECOVERY_FILE_SETTINGS" style={box}>
        {fileContent}
      </div>
    );
  }
  if (kind === 'code') {
    return (
      <div id="RECOVERY_CODE_SETTINGS" data-panel="RECOVERY_CODE_SETTINGS" style={box}>
        {codeContent}
      </div>
    );
  }
  if (kind === 'recovery') {
    return (
      <div id="RECOVERY_SETTINGS" data-panel="RECOVERY_SETTINGS" style={box}>
        {recoveryContent}
      </div>
    );
  }
  if (kind === 'password') {
    return (
      <div id="PASSWORD_SETTINGS" data-panel="PASSWORD_SETTINGS" style={box}>
        <OptionTitle id="WALLET_SIGN_IN_PASSWORD" title="Use password" info={PASSWORD_INFO} active={{ checked: true, disabled: true, onChange: () => undefined }} />
        <div id="WALLET_SIGN_IN_PASSWORD_CARD" style={passwordCard}>{passwordContent}</div>
      </div>
    );
  }
  return <SecurityOptionPage kind={kind} host={host} makeSecret={makeSecret} />;
}

function SecurityOptionPage({ kind, host, makeSecret }: { kind: 'passkey' | 'totp'; host: SecuritySetupHost; makeSecret?: () => string }) {
  const [, setTick] = useState(0);
  const [, setLocalOn] = useState(false);
  const totp = kind === 'totp';
  const supported = totp || (!!host.credentials && passkeysSupported(host.credentials));
  const refresh = () => setTick((n) => n + 1);
  return (
    <div id={totp ? 'SECURITY_AUTHENTICATOR_PANEL' : 'SECURITY_PASSKEY_PANEL'} data-panel={totp ? 'SECURITY_AUTHENTICATOR_PANEL' : 'SECURITY_PASSKEY_PANEL'} style={box}>
      <OptionTitle
        id={totp ? 'WALLET_SIGN_IN_TOTP' : 'WALLET_SIGN_IN_PASSKEY'}
        title={totp ? 'Use authenticator app' : supported ? 'Use passkey (fingerprint or face unlock)' : 'Use passkey (not available in this browser)'}
        info={totp ? TOTP_INFO : PASSKEY_INFO}
        details={totp ? totpSteps : undefined}
      />
      {totp ? <AuthenticatorChoices host={host} makeSecret={makeSecret} onEnrolled={() => { setLocalOn(true); refresh(); }} /> : <PasskeySetupBody host={host} onEnrolled={() => { setLocalOn(true); refresh(); }} />}
    </div>
  );
}

/**
 * 2026-12-04 (owner): the LAST entry of Wallet Security: Manage Security Options, a heading with a chevron over Password Settings, Sign-In Passkeys and Authenticator Settings, each opening its own page (a pushed panel). Collapsed on every open of Wallet Security;
 * coming back from one of the pages leaves it open.
 */
/** 2026-12-05 (owner): Password Settings and Reset Password sit at the top of Wallet Security, above the three dropdowns: the password is the base protection, not one of the optional protocols. Opening either asks for the wallet password the same way the Manage Security Options dropdown does (its "Require password to open this" setting). */
export function PasswordRows({ onOpenSetup }: { onOpenSetup(which: SecuritySetupKind): void }) {
  return (
    <div id="WALLET_PASSWORD_ROWS" style={configSectionStyle.passwordRows}>
      <AccessRequiredCheckbox />
      <button type="button" id="WALLET_MANAGE_PASSWORD" onClick={() => openWhenAllowed('manage', () => onOpenSetup('password'))} style={configSectionStyle.manageRow}><span style={configSectionStyle.revealGroupTitle}>Password Settings ›</span></button>
    </div>
  );
}

export type SecuritySetupKind = 'passkey' | 'totp' | 'password' | 'recovery' | 'code' | 'file' | 'passkeyRecovery' | 'questions';

export function ManageSecurityOptions({ host, onOpenSetup, showRecovery = false, showRecoveryCode = false, showRecoveryFile = false, showRecoveryPasskey = false, showRecoveryQuestions = false }: { host: SecuritySetupHost; onOpenSetup(which: SecuritySetupKind): void; /** the wallet can reveal its seed phrase and update its recovery code */ showRecovery?: boolean; /** the wallet can set up or replace its one-time recovery code */ showRecoveryCode?: boolean; /** the wallet has the Recovery File or Paper Key page */ showRecoveryFile?: boolean; /** the wallet has the Recovery Passkey page */ showRecoveryPasskey?: boolean; /** the wallet has the Personal Questions page */ showRecoveryQuestions?: boolean }) {
  const [shown, setShown] = useState(() => securityResumeActive());
  useEffect(() => onSecuritySectionOpened(() => setShown(false)), []);
  const canPasskey = !!host.enrollPasskey && !!host.credentials && passkeysSupported(host.credentials);
  if (!host.enrollPasskey && !host.enrollTotp && !showRecovery && !showRecoveryCode && !showRecoveryFile && !showRecoveryPasskey && !showRecoveryQuestions) return null;
  return (
    <div style={configSectionStyle.securityColumn}>
      <HeadingWithInfo id="WALLET_MANAGE_SECURITY_INFO" title="Manage Security Options" info={MANAGE_SECURITY_INFO} open={shown} onToggle={() => (shown ? setShown(false) : openWhenAllowed('manage', () => setShown(true)))} />
      {shown && (
        <div style={configSectionStyle.manageGroup}>
          <p id="WALLET_MANAGE_PROTOCOLS_HEADING" style={formKitStyle.muted}>Available Security Protocols</p>
          {showRecovery && (
            <button type="button" id="WALLET_MANAGE_RECOVERY" onClick={() => onOpenSetup('recovery')} style={configSectionStyle.manageRow}><span style={formKitStyle.heading}>Seed Phrase Recovery Settings ›</span></button>
          )}
          {showRecoveryCode && (
            <button type="button" id="WALLET_MANAGE_RECOVERY_CODE" onClick={() => onOpenSetup('code')} style={configSectionStyle.manageRow}><span style={formKitStyle.heading}>One-Time Recovery Code ›</span></button>
          )}
          {showRecoveryFile && (
            <button type="button" id="WALLET_MANAGE_RECOVERY_FILE" onClick={() => onOpenSetup('file')} style={configSectionStyle.manageRow}><span style={formKitStyle.heading}>Recovery File or Paper Key ›</span></button>
          )}
          {host.enrollPasskey && (canPasskey ? (
            <button type="button" id="WALLET_MANAGE_PASSKEY" onClick={() => onOpenSetup('passkey')} style={configSectionStyle.manageRow}><span style={formKitStyle.heading}>Sign-In Passkeys (Face or Fingerprint) ›</span></button>
          ) : (
            <span id="WALLET_MANAGE_PASSKEY" style={formKitStyle.heading}>Sign-In Passkeys (Face or Fingerprint, not available in this browser)</span>
          ))}
          {showRecoveryPasskey && (
            <button type="button" id="WALLET_MANAGE_RECOVERY_PASSKEY" onClick={() => onOpenSetup('passkeyRecovery')} style={configSectionStyle.manageRow}><span style={formKitStyle.heading}>Recovery Passkey ›</span></button>
          )}
          {showRecoveryQuestions && (
            <button type="button" id="WALLET_MANAGE_RECOVERY_QUESTIONS" onClick={() => onOpenSetup('questions')} style={configSectionStyle.manageRow}><span style={formKitStyle.heading}>Personal Questions ›</span></button>
          )}
          {host.enrollTotp && (
            <button type="button" id="WALLET_MANAGE_TOTP" onClick={() => onOpenSetup('totp')} style={configSectionStyle.manageRow}><span style={formKitStyle.heading}>Authenticator Settings ›</span></button>
          )}
        </div>
      )}
    </div>
  );
}
