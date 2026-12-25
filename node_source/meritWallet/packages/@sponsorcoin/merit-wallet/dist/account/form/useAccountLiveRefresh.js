// File: src/account/form/useAccountLiveRefresh.ts
//
// 2026-11-04 (owner decision: the host's caches are the single source of truth, and every screen that shows an account follows them live): the details form reads an account's avatar from the host's image cache and its record from the shared record cache, and reads
// them again whenever either announces a change (through the platform), so a save, a sync or an edit elsewhere shows at once with no remount. Returns the function the form uses to show an account's avatar.
import { useEffect, useRef } from 'react';
import { engineTrace, loadAccountRecord } from '@sponsorcoin/spcoin-exchange-engine';
import { usePlatform } from '../../platform/platform';
export function useAccountLiveRefresh({ address, resolveAvatar, baselineData, formDataFromRecord, setFormData, setBaselineData, setServerLogoURL }) {
    const platform = usePlatform();
    const resolveAvatarRef = useRef(resolveAvatar);
    resolveAvatarRef.current = resolveAvatar;
    const baselineRef = useRef(baselineData);
    baselineRef.current = baselineData;
    // the avatar again when the image cache changes
    useEffect(() => {
        if (!address || !resolveAvatarRef.current)
            return undefined;
        // 2026-12-24 (owner: the picture's address changed in the middle of showing): the cache announces every picture it stores; only the one for THIS account may change the address shown. Each cache write used to set the address to the cache's own answer (a data copy), a new address under the eye.
        return platform.onImageCacheUpdated?.(((event) => {
            const changed = event?.detail?.url;
            if (changed && !changed.toLowerCase().includes(address.toLowerCase()))
                return;
            engineTrace('accountForm: avatar read again, the cache announced this account', { address: address.slice(0, 8), announced: String(changed ?? '').slice(-60) });
            void resolveAvatarRef.current?.(address).then((src) => { if (src)
                setServerLogoURL(src); });
        }));
    }, [address, platform, setServerLogoURL]);
    // the record again when the record cache changes; what the person has typed is never replaced: only a form with no edits takes the new record
    useEffect(() => {
        if (!address)
            return undefined;
        return platform.onAccountRecordUpdated?.((changed) => {
            if (changed.toLowerCase() !== address.toLowerCase())
                return;
            engineTrace('accountForm: record updated, read again', { address: changed });
            void loadAccountRecord(address)
                .then((record) => {
                const fresh = formDataFromRecord(record);
                setFormData((current) => (JSON.stringify(current) === JSON.stringify(baselineRef.current) ? fresh : current));
                setBaselineData(fresh);
            })
                .catch(() => undefined);
        });
    }, [address, platform, formDataFromRecord, setFormData, setBaselineData]);
    /** The avatar to show for an account: the host's cache, else the record's own address. */
    return (url, forAddress) => {
        const resolve = resolveAvatarRef.current;
        if (resolve && forAddress)
            void resolve(forAddress).then((src) => setServerLogoURL(src ?? url));
        else
            setServerLogoURL(url);
    };
}
