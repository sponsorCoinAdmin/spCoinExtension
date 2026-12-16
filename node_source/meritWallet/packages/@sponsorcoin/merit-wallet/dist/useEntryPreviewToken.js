// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/useEntryPreviewToken.ts
//
// 2026-12-15 cleanup: MeritWallet and TokenPanel each built "the token of THIS TOKEN_PANEL entry, else the shared preview value" by hand. One hook now.
// The entry's own data wins (it was set when the panel was opened, per tab); the shared preview value is only the fallback for an open that carried no data
// (the debug panel tree). `globalPreviewToken` and its setter are returned too, because the clear-on-close effects act on the shared value.
import { useMemo } from 'react';
import { usePanelEntryData } from '@sponsorcoin/spcoin-common/panels';
import { usePreviewTokenContract } from '@sponsorcoin/spcoin-exchange-engine';
export function useEntryPreviewToken() {
    const [globalPreviewToken, setPreviewTokenContract] = usePreviewTokenContract();
    const entry = usePanelEntryData('TOKEN_PANEL');
    const previewToken = useMemo(() => (entry ? { ...entry, balance: 0n } : globalPreviewToken), [entry, globalPreviewToken]);
    return { previewToken: previewToken, globalPreviewToken, setPreviewTokenContract };
}
