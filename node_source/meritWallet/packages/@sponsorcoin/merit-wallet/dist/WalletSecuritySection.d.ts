import { type RecoveryMethodsApi } from './RecoveryMethodsPanel';
export interface WalletSecurityApi {
    /** Resolve with the account's private key; throw a readable message for a wrong password. */
    revealPrivateKey(password: string, address: string): Promise<string>;
    /** Resolve with the Secret Recovery Phrase; throw a readable message for a wrong password. Omit to hide that row. */
    revealPhrase?(password: string): Promise<string>;
    /** 2026-12-03 (owner): the one-time recovery code, behind the password. Omit to hide that row. */
    revealRecoveryCode?(password: string): Promise<string>;
    /** 2026-12-03 (owner: Wallet Update Security): replace the recovery code; the password is asked with the new value. Omit to hide that row. */
    updateRecoveryCode?(password: string, value: string): Promise<void>;
    /** 2026-12-04 (owner): which recovery methods are set up (the check box list in Wallet Recovery Security). Omit: only the seed phrase is listed. */
    recoveryStatus?(): Promise<{
        code: boolean;
        other: boolean;
    }>;
    /** 2026-12-04 (owner): Set Up Wallet Recovery (the screen that used to follow login): show the phrase and a generated code (after the password), then keep the phrase and the chosen code as the two recovery methods. Omit: no setup page. */
    /** 2026-12-04 (R5 to R13): the Recovery Methods page: list, add, remove and test every extra recovery method. Omit: no page. */
    methods?: RecoveryMethodsApi;
    recoverySetup?: {
        prepare(password: string): Promise<{
            phrase: string;
            code: string;
        }>;
        enable(password: string, code: string): Promise<void>;
    };
}
export default function WalletSecuritySection({ api, view, host }: {
    api: WalletSecurityApi;
    view?: 'status' | 'settings' | 'code' | 'methods'; /** for the 'methods' view: the device's passkey store and the name shown in it */
    host?: {
        credentials?: CredentialsContainer;
        accountLabel?: string;
    };
}): import("react").JSX.Element | null;
