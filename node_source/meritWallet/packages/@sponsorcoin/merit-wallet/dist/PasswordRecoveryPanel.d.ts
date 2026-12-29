import React from 'react';
import type { RecoveryMethodInput } from './vault/vaultCrypto';
export default function PasswordRecoveryPanel({ recover, availableMethods, recoverLegacy, secretProviders, phraseFree, cancelText, onCancel, onRecovered }: {
    cancelText?: string;
    recover(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
    availableMethods?: Array<{
        id: string;
        type: string;
    }>;
    recoverLegacy?: (phrase: string, newPassword: string) => Promise<void>;
    /** 2026-12-04: for a method that needs a device action (a passkey tap), what returns its key. */
    secretProviders?: Partial<Record<string, (id: string) => Promise<string>>>;
    /** 2026-12-04 (owner): the OPTIONAL route with no seed phrase: the two methods the wallet needs and the call that recovers with them. Omitted (or not turned on): the link is not shown. */
    phraseFree?: {
        methods: Array<{
            id: string;
            type: string;
        }>;
        recover(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
    };
    onCancel(): void;
    onRecovered(): void;
}): React.JSX.Element;
