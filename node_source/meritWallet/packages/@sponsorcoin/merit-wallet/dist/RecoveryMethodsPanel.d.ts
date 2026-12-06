import { type RecoveryMethodType } from './vault/vaultCrypto';
export interface RecoveryMethodsApi {
    list(): Promise<Array<{
        id: string;
        type: string;
    }>>;
    add(password: string | undefined, method: {
        id: string;
        type: RecoveryMethodType;
        secret: string;
    }): Promise<void>;
    remove(password: string | undefined, id: string): Promise<void>;
    check(password: string | undefined, method: {
        id: string;
        type: RecoveryMethodType;
        secret: string;
    }): Promise<boolean>;
}
export declare function KeyQr({ text }: {
    text: string;
}): import("react").JSX.Element;
export default function RecoveryMethodsPanel({ which, api, credentials, accountLabel }: {
    which: 'file' | 'passkey';
    api: RecoveryMethodsApi;
    credentials?: CredentialsContainer;
    accountLabel?: string;
}): import("react").JSX.Element;
