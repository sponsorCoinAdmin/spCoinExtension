// File: src/spCoinDirectory.ts
//
// 2026-12-13 (owner: an spCoin deployed on one host was invisible on the others, and spCoins belong above the top 100 and below the native token): the shared spCoin directory. Every deployed spCoin of a chain is read from the data servers' GET /api/spCoin/deployments
// (Prod is always asked, the chosen Data Source too when it is another server) and added at the FRONT of the token list the wallet reads, so the list order is the native token, the spCoins, the rest. The addresses are also registered as spCoins so the pickers
// rank them the same way. A server that does not answer is skipped for a minute; with no answer the list is unchanged.
import type { Handler, HandlerRequest, HandlerResponse, RemoteFetch } from './remoteTokens';

export interface DirectoryCoin { address: string; version?: string; name?: string; symbol?: string; decimals?: number; deployer?: string }

export interface DirectoryDeps {
  /** The servers to ask, in order (the shared one first). */
  bases: () => string[];
  fetch?: RemoteFetch;
  now?: () => number;
  /** Called once per coin found, so the host can register it as an spCoin. */
  onCoin?: (chainId: number, coin: DirectoryCoin) => void;
  timeoutMs?: number;
  quietMs?: number;
  cacheMs?: number;
}

export function createSpCoinDirectory(deps: DirectoryDeps) {
  const doFetch = deps.fetch ?? (fetch as unknown as RemoteFetch);
  const now = deps.now ?? Date.now;
  const timeoutMs = deps.timeoutMs ?? 4000;
  const quietMs = deps.quietMs ?? 60_000;
  const cacheMs = deps.cacheMs ?? 30_000;
  const failedAt = new Map<string, number>();
  const cache = new Map<string, { at: number; coins: DirectoryCoin[] }>();

  async function askOne(base: string, chainId: number): Promise<DirectoryCoin[]> {
    const failed = failedAt.get(base);
    if (!base || (failed !== undefined && now() - failed < quietMs)) return [];
    try {
      const res = await doFetch(`${base}/api/spCoin/deployments?chainId=${chainId}`, {
        method: 'GET',
        signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(timeoutMs) : undefined,
      });
      if (!res.ok) {
        if (res.status === 404 || res.status >= 500) failedAt.set(base, now());
        return [];
      }
      const body = (await res.json()) as { items?: unknown };
      return Array.isArray(body.items) ? (body.items as DirectoryCoin[]).filter((c) => c && typeof c.address === 'string') : [];
    } catch {
      failedAt.set(base, now());
      return [];
    }
  }

  /** The coins deployed on a chain, from every server asked, one entry per address (lower case). */
  async function coinsFor(chainId: number): Promise<DirectoryCoin[]> {
    const bases = [...new Set(deps.bases().filter(Boolean))];
    const key = `${chainId}|${bases.join(',')}`;
    const hit = cache.get(key);
    if (hit && now() - hit.at < cacheMs) return hit.coins;
    const answers = await Promise.all(bases.map((base) => askOne(base, chainId)));
    const byAddress = new Map<string, DirectoryCoin>();
    for (const coin of answers.flat()) {
      const address = coin.address.toLowerCase();
      if (!byAddress.has(address)) byAddress.set(address, { ...coin, address });
    }
    const coins = [...byAddress.values()];
    cache.set(key, { at: now(), coins });
    for (const coin of coins) deps.onCoin?.(chainId, coin);
    return coins;
  }

  /** The tokens API's list handler with the directory's spCoins put first (never twice: a coin the list already has is left where it is). */
  function wrapList(list: Handler): Handler {
    return async (request: HandlerRequest): Promise<HandlerResponse> => {
      const response = await list(request);
      const body = response.body as { items?: unknown[]; totalItems?: number } | null;
      const chainId = Number(request.query?.chainId);
      const page = Number(request.query?.page ?? 1);
      if (response.status !== 200 || !body || !Array.isArray(body.items) || !(chainId > 0) || (Number.isFinite(page) && page > 1)) return response;
      const coins = await coinsFor(chainId);
      if (coins.length === 0) return response;
      const have = new Set(body.items.map((i) => String((i as { address?: string }).address ?? '').toLowerCase()));
      const added = coins
        .filter((c) => !have.has(c.address))
        .map((c) => ({ chainId, address: c.address, data: { address: c.address, name: c.name, symbol: c.symbol, decimals: c.decimals ?? 18 } }));
      if (added.length === 0) return response;
      return { ...response, body: { ...body, items: [...added, ...body.items], ...(typeof body.totalItems === 'number' ? { totalItems: body.totalItems + added.length } : {}) } };
    };
  }

  return { coinsFor, wrapList, clear: () => cache.clear() };
}
