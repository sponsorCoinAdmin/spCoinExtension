// File: src/panels/useChainInfo.ts
//
// 2026-11-03 (owner request): the network pill in the wallet header reads "$symbol | $name" over the chain id, and those two come from the chain's own meta, public/assets/blockchains/<chainId>/info.json
// ("ETH | Ethereum", "HH | Hardhat"). Fetched once per chain and kept; the list row's own symbol and name are the fallback until it lands (or when a chain has no info.json).
'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { registerCache } from '@sponsorcoin/spcoin-feeds/shared';
import { getProfileEpoch, subscribeProfileEpoch, peekStartupFile } from '@sponsorcoin/spcoin-exchange-engine';

export interface ChainInfo { name?: string; symbol?: string }

const cache = new Map<string, ChainInfo | null>();
// one of the app's caches: Refresh empties it (cacheRegistry), and every mounted hook reads again (the refresh number below)
registerCache('network.chainInfo', () => cache.clear());

export function useChainInfo(chainId: string | number | undefined, baseUrl: string = ''): ChainInfo | undefined {
  const key = chainId === undefined || chainId === '' ? '' : String(chainId);
  const [, bump] = useState(0);
  const refreshEpoch = useSyncExternalStore(subscribeProfileEpoch, getProfileEpoch, getProfileEpoch);
  useEffect(() => {
    if (!key || cache.has(key)) return undefined;
    let cancelled = false;
    // 2026-12-26: the start-up bundle carries every active network's info.json: no request when it is there
    const carried = peekStartupFile<{ name?: unknown; symbol?: unknown }>(`/assets/blockchains/${key}/info.json`);
    if (carried) { cache.set(key, { name: typeof carried.name === 'string' ? carried.name : undefined, symbol: typeof carried.symbol === 'string' ? carried.symbol : undefined }); bump((n) => n + 1); return undefined; }
    cache.set(key, null);
    fetch(`${baseUrl}/assets/blockchains/${key}/info.json`)
      .then((response) => (response.ok ? response.json() : null))
      .then((json: { name?: unknown; symbol?: unknown } | null) => {
        if (json) cache.set(key, { name: typeof json.name === 'string' ? json.name : undefined, symbol: typeof json.symbol === 'string' ? json.symbol : undefined });
      })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) bump((n) => n + 1); });
    return () => { cancelled = true; };
  }, [key, baseUrl, refreshEpoch]);
  return key ? cache.get(key) ?? undefined : undefined;
}
