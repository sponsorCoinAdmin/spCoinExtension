import { type PasskeyRegistration } from './security/passkey';
import type { SignInHost } from './security/signInOptions';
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
export default function SecuritySetupScreen({ enrollTotp, enrollPasskey, credentials, accountLabel, signIn, onDone, makeSecret, onOpenSetup }: SecuritySetupScreenProps): import("react").JSX.Element;
