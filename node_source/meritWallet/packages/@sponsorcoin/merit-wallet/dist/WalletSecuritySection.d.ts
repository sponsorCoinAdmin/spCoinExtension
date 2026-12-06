import { type RecoveryMethodsApi } from './RecoveryMethodsPanel';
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
    recoveryStatus?(): Promise<{
        code: boolean;
        file: boolean;
        passkey: boolean;
        questions?: boolean;
    }>;
    /** 2026-12-04 (owner): Set Up Wallet Recovery (the screen that used to follow login): show the phrase and a generated code (after the password), then keep the phrase and the chosen code as the two recovery methods. Omit: no setup page. */
    /** 2026-12-04 (R5 to R13): the Recovery Methods page: list, add, remove and test every extra recovery method. Omit: no page. */
    methods?: RecoveryMethodsApi;
    /** 2026-12-04 (owner): the OPTIONAL recovery with TWO extra methods and NO seed phrase: the two it uses now (empty: off), turning it on with two methods (their secrets) and off. Omit: no such section. */
    phraseFree?: {
        methods(): Promise<Array<{
            id: string;
            type: string;
        }>>;
        enable(methods: Array<{
            id: string;
            type: string;
            secret: string;
        }>): Promise<void>;
        disable(): Promise<void>;
    };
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
    view?: 'status' | 'settings' | 'code' | 'file' | 'passkeyRecovery' | 'questions'; /** for the 'methods' view: the device's passkey store and the name shown in it */
    host?: {
        credentials?: CredentialsContainer;
        accountLabel?: string;
    };
}): import("react").JSX.Element | null;
