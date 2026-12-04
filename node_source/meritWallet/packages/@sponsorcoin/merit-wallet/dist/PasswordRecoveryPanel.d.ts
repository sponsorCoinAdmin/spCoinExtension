import React from 'react';
import type { RecoveryMethodInput } from './vault/vaultCrypto';
export default function PasswordRecoveryPanel({ recover, availableMethods, recoverLegacy, secretProviders, onCancel, onRecovered }: {
    recover(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
    availableMethods?: Array<{
        id: string;
        type: string;
    }>;
    recoverLegacy?: (phrase: string, newPassword: string) => Promise<void>;
    /** 2026-12-04: for a method that needs a device action (a passkey tap), what returns its key. */
    secretProviders?: Partial<Record<string, (id: string) => Promise<string>>>;
    onCancel(): void;
    onRecovered(): void;
}): React.JSX.Element;
