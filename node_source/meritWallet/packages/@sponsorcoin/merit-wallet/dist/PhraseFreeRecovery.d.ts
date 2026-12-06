import React from 'react';
import type { RecoveryMethodInput } from './vault/vaultCrypto';
export default function PhraseFreeRecovery({ methods, recover, secretProviders, onBack, onRecovered }: {
    /** The two methods the wallet needs (ids and types). */
    methods: Array<{
        id: string;
        type: string;
    }>;
    recover(methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
    /** For a method that needs a device action (a passkey tap), what returns its key. */
    secretProviders?: Partial<Record<string, (id: string) => Promise<string>>>;
    onBack(): void;
    onRecovered(): void;
}): React.JSX.Element;
