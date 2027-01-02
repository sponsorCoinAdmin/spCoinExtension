// File: src/useDescribeAccount.ts
//
// 2027-01-02 (owner: the wallet with no login read "N/A | N/A" for a connected account): each account's public name and symbol, one copy for every wallet this package draws.
'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { peekAccountProfile, resolveAccountProfile, subscribeProfileEpoch } from '@sponsorcoin/spcoin-exchange-engine';
export function useDescribeAccount() {
    // 2026-11-30 (owner: the account list and header read "N/A | Hardhat 3" while the account's own profile says "HH_BASE_3 | Wilma Flintstone"): the list is asked for each account's public profile (name and symbol), as the web app's list is. What is held already answers at once; the rest is
    // read once per address (the same profile reader every dropdown uses) and the list is built again when it lands, or when a refresh forgets the held profiles.
    const [profilesVersion, setProfilesVersion] = useState(0);
    const profilesAsked = useRef(new Set());
    const profileRetries = useRef(new Map());
    // 2026-12-30 (owner: after a reload the header read "N/A | Account 1"): a read profile is kept here too; the engine's caches can be emptied after the read, and an address already asked for is not asked again
    const profilesRead = useRef(new Map());
    useEffect(() => subscribeProfileEpoch(() => { profilesAsked.current.clear(); profilesRead.current.clear(); setProfilesVersion((n) => n + 1); }), []);
    const describeAccount = useCallback((address) => {
        const held = peekAccountProfile(address);
        const key = address.toLowerCase();
        if (!profilesAsked.current.has(key)) {
            profilesAsked.current.add(key);
            // 2026-12-02 (owner: the header read "N/A | Hardhat 7" for an account whose profile says "HH_BASE_7 | Jane Baby Girl"): an answer with no name (the account service not ready yet, a failed read) used to be final, so the vault's name stayed for the whole session.
            // It is forgotten after a few seconds, so the next time the list is built the profile is asked for again.
            // (at most 3 more asks per account: an account that really has no profile must not be asked for for ever)
            const forget = () => {
                const tries = profileRetries.current.get(key) ?? 0;
                if (tries >= 3)
                    return;
                profileRetries.current.set(key, tries + 1);
                setTimeout(() => { profilesAsked.current.delete(key); setProfilesVersion((n) => n + 1); }, 4000);
            };
            void resolveAccountProfile(address).then((profile) => { if (profile?.name || profile?.symbol) {
                profilesRead.current.set(key, { name: profile.name, symbol: profile.symbol });
                setProfilesVersion((n) => n + 1);
            }
            else
                forget(); }).catch(forget);
        }
        return held && (held.name || held.symbol) ? { name: held.name, symbol: held.symbol } : profilesRead.current.get(key);
    }, []);
    return { describeAccount, profilesVersion };
}
