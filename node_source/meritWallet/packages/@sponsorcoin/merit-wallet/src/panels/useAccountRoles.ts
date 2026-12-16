// File: src/panels/useAccountRoles.ts
//
// 2026-11-30 (owner: the S R A strip, ACCOUNT_ROLE_COMPONENT, was always red): the header was mounted without `roles`, so it fell back to all-false.
// 2026-11-30 (owner: read the account file, not the network): the strip now shows what is SAVED for the active account on the active network, `accountTypes[chainId]` on its account.json (see accountCacheApi in spcoin-feeds), read through the host's
// cache store (the web app's is its server's account files; a host with no server has its own local store). No contract call is made here. A bit mask: Sponsor 1 -> S green, Recipient 2 -> R green, Agent 4 -> A green; red otherwise.
// Red also means "nothing saved for this network yet" (a chain with no entry) and "saved from a different spCoin contract" (an old contract's roles are never taken for the current one); the dump's `accountRoles` section says which.
import { useEffect, useState } from 'react';
import { useSavedAccountRoles, useRefreshAccountTypesFromNetwork, useFillMissingAccountTypes, getAccountTypesStats, getAccountTypesFillReport, type AccountTypesLiveSource, type AccountTypesRefreshOutcome } from '@sponsorcoin/spcoin-exchange-engine';
import { getAccountRowStripReport } from '@sponsorcoin/spcoin-panels';
import { meritDebug } from '../debug/debugStore';
import type { WalletAccountHeaderRoles } from './WalletAccountHeader';

/** What a live determination reads with: the same inputs the Rewards panel reads the chain with (the host's RewardsHost). */
export type AccountRolesLiveSource = AccountTypesLiveSource;

// 2026-12-01 (owner: share the hooks): the read of the saved types and the refresh from the network are the engine's useSavedAccountRoles / useRefreshAccountTypesFromNetwork, the same two the row strips and the account panels use. This hook keeps only what is the header's own: the dump section.
export function useAccountRoles(address: string | undefined, chainId: number | undefined, contract: string | undefined, live?: AccountRolesLiveSource): WalletAccountHeaderRoles {
  const saved = useSavedAccountRoles(address, chainId, contract);
  const [refreshed, setRefreshed] = useState<AccountTypesRefreshOutcome | null>(null);
  // 2026-11-30 (owner: the S R A strip must refresh everywhere it is used): a refresh (the wallet's refresh button) anywhere checks the active account against the network and saves ONLY if it differs; an open account panel's strip answers the same refresh and shares the one run.
  useRefreshAccountTypesFromNetwork(address, chainId, contract, live, setRefreshed);
  // 2026-12-16 (owner: the header's strip stayed empty when nothing was saved for the account): the header fills its own strip. Nothing saved for this chain and contract -> the chain is read once and saved (tried once a minute at most), so the strip is never empty only because nobody refreshed.
  useFillMissingAccountTypes(address ? [address] : undefined, chainId, contract, live, true);

  const account = String(address ?? '').trim();
  useEffect(() => {
    // requestCounts: what the saved account types have cost since the page loaded (reads = asked for; fromMemory = answered with no request; fromServer = went to the server; sharedInFlight = joined a request already out; writes = saves; chainReads = accounts read from the CHAIN)
    const base = { account: account || '(none)', chainId: chainId ?? '(none)', contract: contract || '(none)', source: 'account file (accountTypes), no contract call' };
    const status = saved.status === 'none' ? 'skipped: no account' : saved.status === 'reading' ? 'reading' : saved.status === 'failed' ? 'FAILED' : saved.why;
    meritDebug.setSection('accountRoles', () => ({
      ...base,
      status,
      ...(saved.status === 'read' ? { shown: saved.roles, savedChains: Object.keys(saved.types ?? {}), savedForChain: chainId ? saved.types?.[String(chainId)] ?? '(none)' : '(none)' } : null),
      ...(saved.status === 'failed' ? { error: saved.error } : null),
      lastRefresh: refreshed ?? '(no refresh yet)',
      requestCounts: getAccountTypesStats(),
      // 2026-12-16: what the header's own fill did (see useFillMissingAccountTypes), and what it was given to read the chain with
      fill: getAccountTypesFillReport(),
      liveSource: live ? { rpc: live.rpcUrl ? 'set' : '(none)', accessSource: live.accessSource ?? '(none)', readMode: live.readMode } : '(none: the host gave no rewards source)',
      headerAsked: { address: account || '(none)', chainId: chainId ?? '(none)', contract: contract || '(none)' },
      rowStrips: getAccountRowStripReport(),
    }));
    return () => meritDebug.setSection('accountRoles', undefined);
  }, [account, chainId, contract, saved, refreshed]); // live is read when the dump is made, not a trigger (it is a new object every render)

  return saved.roles;
}
