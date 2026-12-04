import { type ReactNode } from 'react';
import type { SecuritySetupHost } from './SecuritySetupScreen';
export declare const TOTP_INFO = "An authenticator app keeps a secret key and turns it into a 6 digit code that changes every 30 seconds. When a second step is asked for, you type the current code. Someone who knows your password still cannot approve without your phone. If you lose the phone, set it up again.";
export declare const PASSKEY_INFO = "A passkey is a private key held by this device, your phone or a security key, and unlocked with your fingerprint, face or screen lock. It never leaves the device and cannot be phished. Approving means unlocking the device instead of typing a code. If you lose the device, set it up again.";
export declare const PASSWORD_INFO = "The password unlocks this wallet on this device and protects its keys, so it is always on and cannot be switched off.";
export declare const muted: import("react").CSSProperties;
export declare const box: import("react").CSSProperties;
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
    };
    active: {
        checked: boolean;
        disabled?: boolean;
        onChange(next: boolean): void;
    };
}): import("react").JSX.Element;
/** The steps behind the authenticator's info icon. */
export declare const totpSteps: import("react").JSX.Element;
export declare function AuthenticatorSetupBody({ host, onEnrolled, onClose, makeSecret }: {
    host: SecuritySetupHost; /** the authenticator was verified and kept */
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
declare function SecuritySetupPageBody({ kind, host, onClose, makeSecret, passwordContent, recoveryContent, codeContent, methodsContent }: {
    kind: SecuritySetupKind;
    host: SecuritySetupHost;
    onClose(): void;
    makeSecret?: () => string; /** the Password Protection settings (kind 'password') */
    passwordContent?: ReactNode; /** the reveal and update rows (kind 'recovery') */
    recoveryContent?: ReactNode; /** the One-Time Recovery Code page: set it up or replace it (kind 'code') */
    codeContent?: ReactNode; /** the Recovery Methods page (kind 'methods') */
    methodsContent?: ReactNode;
}): import("react").JSX.Element;
/**
 * 2026-12-04 (owner): the LAST entry of Wallet Security: Manage Security Options, a heading with a chevron over Password Settings, Passkey Settings and Authenticator Settings, each opening its own page (a pushed panel). Collapsed on every open of Wallet Security;
 * coming back from one of the pages leaves it open.
 */
export type SecuritySetupKind = 'passkey' | 'totp' | 'password' | 'recovery' | 'code' | 'methods';
export declare function ManageSecurityOptions({ host, onOpenSetup, showPassword, showRecovery, showRecoveryCode, showMethods }: {
    host: SecuritySetupHost;
    onOpenSetup(which: SecuritySetupKind): void; /** the host has Password Protection settings to show */
    showPassword?: boolean; /** the wallet can reveal its seed phrase and update its recovery code */
    showRecovery?: boolean; /** the wallet can set up or replace its one-time recovery code */
    showRecoveryCode?: boolean; /** the wallet has the Recovery Methods page */
    showMethods?: boolean;
}): import("react").JSX.Element | null;
export {};
