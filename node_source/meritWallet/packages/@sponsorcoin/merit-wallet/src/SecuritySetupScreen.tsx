// File: src/SecuritySetupScreen.tsx
//
// 2026-11-13 (owner request: "put all the options on this page with a checkbox in front of each; unchecked: do not expand it; checked: open it; this is also the screen the Config option check opens to set up"):
// the ONE sign-in options screen. First-run setup shows it as the third page (password -> Secret Recovery Phrase -> this -> warning, with Skip / Continue), and Config -> Security shows the same screen (no Skip button).
// Every option is a check box row: unticked it is just its title; ticked it opens. Ticking one that is not set up opens its setup; ticking one that is set up switches it on; unticking switches it off (the setup is kept).
// The password is always on. The host supplies what is kept and checked (enrollTotp / enrollPasskey / signIn); an option the host does not supply is not offered.
'use client';

import { configSectionStyle, formKitStyle, recoveryPhraseStyle } from '@sponsorcoin/spcoin-common/styles';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isAccessRequired, onSecuritySectionOpened, setAccessRequired } from './security/securityGate';
import { usePlatform } from './platform/platform';
import { passkeysSupported, type PasskeyRegistration } from './security/passkey';
import type { SignInHost, SignInOptions } from './security/signInOptions';
import { generateTotpSecret } from './security/totp';
import { AuthenticatorSetupBody, muted, OptionTitle, PASSKEY_INFO, PASSWORD_INFO, PasskeySetupBody, TOTP_INFO, totpSteps } from './securitySetupParts';

export { OptionTitle, PASSKEY_INFO, TOTP_INFO } from './securitySetupParts';

export interface SecuritySetupHost {
  /** Keep a verified authenticator-app secret. Omitted: the authenticator app is not offered. */
  enrollTotp?(secret: string): Promise<void>;
  /** Keep a registered passkey. Omitted: the passkey is not offered. */
  enrollPasskey?(registration: PasskeyRegistration): Promise<void>;
  /** The name shown in the authenticator app / passkey list (the account address or wallet name). */
  accountLabel?: string;
  /** The device's passkey store (the browser's navigator.credentials), injected so the shared component never touches the device. Omitted: the passkey is not offered. */
  credentials?: CredentialsContainer;
  /** What is switched on and set up, and the checks the unlock screen runs. Omitted: the screen only sets things up for this visit (no switches are kept). */
  signIn?: SignInHost;
}

export interface SecuritySetupScreenProps extends SecuritySetupHost {
  /** First-run setup: Skip / Continue. Omitted: the screen sits inside Config -> Security (no button). */
  onDone?(): void;
  /** Injected for tests. */
  makeSecret?: () => string;
  /** 2026-12-04 (owner): Config opens the passkey and the authenticator app on their own pages (pushed panels). Omitted (first-run setup): their setup shows under their rows. */
  onOpenSetup?(which: 'passkey' | 'totp'): void;
}


// 2026-12-03 (owner): the password settings card has no padding on the right, so its check boxes end at the same edge as the other options' check boxes.

type Key = keyof SignInOptions;

export default function SecuritySetupScreen({ enrollTotp, enrollPasskey, credentials, accountLabel = 'Merit Wallet', signIn, onDone, makeSecret = generateTotpSecret, onOpenSetup }: SecuritySetupScreenProps) {
  const host: SecuritySetupHost = { enrollTotp, enrollPasskey, credentials, accountLabel, signIn };
  const [, setTick] = useState(0);
  const refresh = () => setTick((n) => n + 1);
  // which rows are open (first-run setup: pressing a name opens its setup under it; the password's settings start open; the check boxes only say whether a method is active)
  const [open, setOpen] = useState<Record<Key, boolean>>({ passkey: false, totp: false });
  const [localDone, setLocalDone] = useState<Record<Key, boolean>>({ passkey: false, totp: false });
  // 2026-12-03 (owner): the chevron on the last option hides everything above it and the account buttons below it (Config only). Coming back from a setup page leaves it open (2026-12-04).
  const [listShown, setListShown] = useState(false);
  const listHidden = !onDone && !listShown;
  useEffect(() => onSecuritySectionOpened(() => { setListShown(false); }), []);
  // 2026-12-04 (owner): "Access Security Required" -- kept on this device; checked asks for the password before Wallet Security opens
  const platform = usePlatform();
  const [accessRequired, setAccessRequiredState] = useState(isAccessRequired());
  useEffect(() => {
    const next = platform.storage.get('meritWallet.accessSecurityRequired') !== 'false';
    setAccessRequired(next);
    setAccessRequiredState(next);
  }, [platform]);
  const canPasskey = !!enrollPasskey && !!credentials && passkeysSupported(credentials);

  const enrolled = (key: Key) => (signIn ? signIn.enrolled()[key] : localDone[key]);
  const active = (key: Key) => (signIn ? signIn.options()[key] : localDone[key]);

  // pressing a name: Config opens the option's own page; first-run setup opens or closes its setup under the row
  const toggleOpen = (key: Key) => {
    if (onOpenSetup) return onOpenSetup(key);
    setOpen((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  // the check box: switch a method on or off. A method that is not set up cannot be on, so ticking it opens its setup (it turns on when the setup finishes).
  const setActive = (key: Key, on: boolean) => {
    if (!on) {
      signIn?.setOption(key, false);
      if (!signIn) setLocalDone((previous) => ({ ...previous, [key]: false }));
    } else if (enrolled(key)) {
      signIn?.setOption(key, true);
    } else if (onOpenSetup) {
      onOpenSetup(key);
    } else {
      setOpen((previous) => ({ ...previous, [key]: true }));
    }
    refresh();
  };
  const markEnrolled = (key: Key) => { setLocalDone((previous) => ({ ...previous, [key]: true })); refresh(); };
  const anyEnrolled = enrolled('passkey') || enrolled('totp');
  const inlineSetup = !onOpenSetup;
  return (
    <div id="WALLET_ONBOARDING_SECURITY" style={onDone ? formKitStyle.scrollBox(12) : configSectionStyle.signInBox(listHidden)}>
      {!onDone && (
        <label id="WALLET_ACCESS_SECURITY_REQUIRED" style={configSectionStyle.accessRequiredRow}>
          <input
            type="checkbox"
            checked={accessRequired}
            style={configSectionStyle.accessRequiredBox}
            onChange={(event) => {
              setAccessRequired(event.target.checked);
              setAccessRequiredState(event.target.checked);
              platform.storage.set('meritWallet.accessSecurityRequired', String(event.target.checked));
            }}
          />
          Access Security Required
        </label>
      )}
      <div style={configSectionStyle.revealGroupTitleRow}>
        <p style={formKitStyle.heading}>{onDone ? 'Protect your wallet (optional)' : 'Sign In Security'}</p>
        {onDone ? null : (
          <button type="button" id="WALLET_SIGN_IN_COLLAPSE" aria-label={listShown ? 'Hide Sign In Security' : 'Show Sign In Security'} aria-expanded={listShown} onClick={() => setListShown((v) => !v)} style={recoveryPhraseStyle.chevronButton}>
            {listShown ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        )}
      </div>
      {!listHidden && (
        <div id="WALLET_SIGN_IN_OPTIONS" style={configSectionStyle.signInBody(!onDone)}>
      <p style={muted}>Choose what the wallet asks for when you unlock it. A second step proves it is really you, so a password alone is not enough. Press an option's name to open it and set it up; its box says whether it is active.{onDone ? ' You can change these later in Config, Security.' : ''}</p>

      <OptionTitle id="WALLET_SIGN_IN_PASSWORD" title="Use password" info={PASSWORD_INFO} active={{ checked: true, disabled: true, onChange: () => undefined }} />

      {enrollPasskey && (
        <>
          <OptionTitle id="WALLET_SIGN_IN_PASSKEY" title={canPasskey ? 'Use passkey (fingerprint or face unlock)' : 'Use passkey (not available in this browser)'} info={PASSKEY_INFO} expanded={inlineSetup ? open.passkey : undefined} onToggle={() => toggleOpen('passkey')} active={{ checked: active('passkey'), disabled: !canPasskey, onChange: (on) => setActive('passkey', on) }} />
          {inlineSetup && open.passkey && <PasskeySetupBody host={host} onEnrolled={() => markEnrolled('passkey')} />}
        </>
      )}

      {enrollTotp && (
        <>
          <OptionTitle id="WALLET_SIGN_IN_TOTP" title="Use authenticator app" info={TOTP_INFO} details={totpSteps} expanded={inlineSetup ? open.totp : undefined} onToggle={() => toggleOpen('totp')} active={{ checked: active('totp'), onChange: (on) => setActive('totp', on) }} />
          {inlineSetup && open.totp && <AuthenticatorSetupBody host={host} makeSecret={makeSecret} onEnrolled={() => markEnrolled('totp')} onClose={() => setOpen((previous) => ({ ...previous, totp: false }))} />}
        </>
      )}
        </div>
      )}

      {/* in first-run setup the warning is its own page (SecurityWarningScreen); inside Config -> Security (2026-12-03, owner) it is the info icon on the "Reveal Secret Recovery Phrase" row (WalletSecuritySection) */}

      {onDone && <button type="button" id="WALLET_SECURITY_DONE" style={formKitStyle.primaryDim(false)} onClick={onDone}>{anyEnrolled ? 'Continue' : 'Skip for now'}</button>}
    </div>
  );
}
