import { type RecoveryMethodType } from './vault/vaultCrypto';
export interface RecoveryMethodsApi {
    list(): Promise<Array<{
        id: string;
        type: string;
    }>>;
    add(password: string, method: {
        id: string;
        type: RecoveryMethodType;
        secret: string;
    }): Promise<void>;
    remove(password: string, id: string): Promise<void>;
    check(password: string, method: {
        id: string;
        type: RecoveryMethodType;
        secret: string;
    }): Promise<boolean>;
}
export default function RecoveryMethodsPanel({ api, credentials, accountLabel }: {
    api: RecoveryMethodsApi;
    credentials?: CredentialsContainer;
    accountLabel?: string;
}): import("react").JSX.Element;
