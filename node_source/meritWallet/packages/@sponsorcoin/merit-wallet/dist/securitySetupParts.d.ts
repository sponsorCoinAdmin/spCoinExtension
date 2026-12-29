import { type ReactNode } from 'react';
import { type SecurityAccessKey } from './security/securityGate';
import type { SecuritySetupHost } from './SecuritySetupScreen';
export declare const TOTP_INFO = "An authenticator app keeps a secret key and turns it into a 6 digit code that changes every 30 seconds. When a second step is asked for, you type the current code. Someone who knows your password still cannot approve without your phone. If you lose the phone, set it up again.";
export declare const PASSKEY_INFO = "A passkey is a private key held by this device, your phone or a security key, and unlocked with your fingerprint, face or screen lock. It never leaves the device and cannot be phished. Approving means unlocking the device instead of typing a code. If you lose the device, set it up again.";
export declare const SIGN_IN_SECURITY_INFO = "What the wallet asks for when you unlock it: your password, and optionally a second step (a passkey or an authenticator app code). A second step proves it is really you, so a password alone is not enough.";
export declare const MANAGE_SECURITY_INFO = "The settings pages for this wallet: the password, the seed phrase and the ways to recover it (one-time code, recovery file or paper key, recovery passkeys), and your sign-in passkeys and authenticator app.";
export declare const PASSWORD_INFO = "The password unlocks this wallet on this device and protects its keys, so it is always on and cannot be switched off.";
export declare const muted: import("react").CSSProperties;
export declare const box: import("react").CSSProperties;
/** 2026-12-05 (owner): the "Access Security Required" check box of one dropdown. Checked (the default): the wallet password is asked before the dropdown opens. It sits inside the dropdown, so it can only be changed once the dropdown is open. */
export declare function AccessRequiredCheckbox({ accessKey }: {
    accessKey?: SecurityAccessKey;
}): import("react").JSX.Element;
/** 2026-12-04 (owner): a collapsible section heading laid out like Wallet Recovery Security: the title, the info icon at its end, then the chevron; pressing the icon shows or hides what the section is for under the row. */
export declare function HeadingWithInfo({ id, title, info, open, onToggle }: {
    id: string;
    title: string;
    info: string;
    open: boolean;
    onToggle(): void;
}): import("react").JSX.Element;
/**
 * An option's header line: its name (press it to open or close the option), a check box that only says whether the method is ACTIVE, and the info icon at the end of the line (the same icon the lists use);
 * pressing the icon shows what the option is for. An option with no `expanded` (coming soon) has a plain name.
 */
export declare function OptionTitle({ id, title, info, details, expanded, onToggle, onOpen, active, collapse }: {
    id: string;
    title: string;
    info: string; /** 2026-12-04 (owner): the name opens the option's own page (a pushed panel) instead of expanding it here. */
    onOpen?(): void; /** 2026-12-04 (owner): more text (the setup steps) that the info icon shows and hides along with `info`. */
    details?: ReactNode;
    expanded?: boolean;
    onToggle?(): void; /** 2026-12-03 (owner): a down / up chevron after the info icon; `open` is whether the rows it controls are shown. */
    collapse?: {
        open: boolean;
        onToggle(): void;
    }; /** 2026-12-04 (owner): omitted on a setup page: the on/off switch lives in the Config list, and the page's close X sits where the box would be. */
    active?: {
        checked: boolean;
        disabled?: boolean;
        onChange(next: boolean): void;
    };
}): import("react").JSX.Element;
/** The steps behind the authenticator's info icon. */
export declare const totpSteps: import("react").JSX.Element;
export declare function AuthenticatorSetupBody({ host, onEnrolled, onClose, makeSecret, mode }: {
    host: SecuritySetupHost; /** 2026-12-28: under the two dropdowns: 'test' checks a code and never offers a new key, 'new' starts one even when one is already set up. Omitted: a setup starts when none is kept. */
    mode?: 'test' | 'new'; /** the authenticator was verified and kept */
    onEnrolled?(): void; /** Cancel on a setup that was never finished: leave. Omitted: a new key is made and the body stays. */
    onClose?(): void;
    makeSecret?: () => string;
}): import("react").JSX.Element;
export declare function PasskeySetupBody({ host, onEnrolled }: {
    host: SecuritySetupHost;
    onEnrolled?(): void;
}): import("react").JSX.Element;
/** The page a Config row opens: the option's title row (its info icon and an "active" check box that works once it is set up) over its setup body. */
export declare function SecuritySetupPage(props: Parameters<typeof SecuritySetupPageBody>[0]): import("react").JSX.Element;
declare function SecuritySetupPageBody({ kind, host, makeSecret, passwordContent, recoveryContent, codeContent, fileContent, passkeyRecoveryContent, questionsContent }: {
    kind: SecuritySetupKind; /** the Personal Questions page (kind 'questions') */
    questionsContent?: ReactNode;
    host: SecuritySetupHost;
    onClose(): void;
    makeSecret?: () => string; /** the Password Protection settings (kind 'password') */
    passwordContent?: ReactNode; /** the reveal and update rows (kind 'recovery') */
    recoveryContent?: ReactNode; /** the One-Time Recovery Code page: set it up or replace it (kind 'code') */
    codeContent?: ReactNode; /** the Recovery File or Paper Key page (kind 'file') */
    fileContent?: ReactNode; /** the Recovery Passkey page (kind 'passkeyRecovery') */
    passkeyRecoveryContent?: ReactNode;
}): import("react").JSX.Element;
/**
 * 2026-12-04 (owner): the LAST entry of Wallet Security: Manage Security Options, a heading with a chevron over Password Settings, Sign-In Passkeys and Authenticator Settings, each opening its own page (a pushed panel). Collapsed on every open of Wallet Security;
 * coming back from one of the pages leaves it open.
 */
/** 2026-12-05 (owner): Password Settings and Reset Password sit at the top of Wallet Security, above the three dropdowns: the password is the base protection, not one of the optional protocols. Opening either asks for the wallet password the same way the Manage Security Options dropdown does (its "Require password to open this" setting). */
export declare function PasswordRows({ onOpenSetup }: {
    onOpenSetup(which: SecuritySetupKind): void;
}): import("react").JSX.Element;
export type SecuritySetupKind = 'passkey' | 'totp' | 'password' | 'recovery' | 'code' | 'file' | 'passkeyRecovery' | 'questions';
export declare function ManageSecurityOptions({ host, onOpenSetup, showRecovery, showRecoveryCode, showRecoveryFile, showRecoveryPasskey, showRecoveryQuestions }: {
    host: SecuritySetupHost;
    onOpenSetup(which: SecuritySetupKind): void; /** the wallet can reveal its seed phrase and update its recovery code */
    showRecovery?: boolean; /** the wallet can set up or replace its one-time recovery code */
    showRecoveryCode?: boolean; /** the wallet has the Recovery File or Paper Key page */
    showRecoveryFile?: boolean; /** the wallet has the Recovery Passkey page */
    showRecoveryPasskey?: boolean; /** the wallet has the Personal Questions page */
    showRecoveryQuestions?: boolean;
}): import("react").JSX.Element | null;
export {};
