import React from 'react';
import type { RecoveryMethodInput } from './vault/vaultCrypto';
export default function PasswordRecoveryPanel({ recover, availableMethods, recoverLegacy, onCancel, onRecovered }: {
    recover(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
    availableMethods?: Array<{
        id: string;
        type: string;
    }>;
    recoverLegacy?: (phrase: string, newPassword: string) => Promise<void>;
    onCancel(): void;
    onRecovered(): void;
}): React.JSX.Element;
