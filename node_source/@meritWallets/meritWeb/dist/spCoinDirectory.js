export function createSpCoinDirectory(deps) {
    const doFetch = deps.fetch ?? fetch;
    const now = deps.now ?? Date.now;
    const timeoutMs = deps.timeoutMs ?? 4000;
    const quietMs = deps.quietMs ?? 60000;
    const cacheMs = deps.cacheMs ?? 30000;
    const failedAt = new Map();
    const cache = new Map();
    async function askOne(base, chainId) {
        const failed = failedAt.get(base);
        if (!base || (failed !== undefined && now() - failed < quietMs))
            return [];
        try {
            const res = await doFetch(`${base}/api/spCoin/deployments?chainId=${chainId}`, {
                method: 'GET',
                signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(timeoutMs) : undefined,
            });
            if (!res.ok) {
                if (res.status === 404 || res.status >= 500)
                    failedAt.set(base, now());
                return [];
            }
            const body = (await res.json());
            return Array.isArray(body.items) ? body.items.filter((c) => c && typeof c.address === 'string') : [];
        }
        catch {
            failedAt.set(base, now());
            return [];
        }
    }
    /** The coins deployed on a chain, from every server asked, one entry per address (lower case). */
    async function coinsFor(chainId) {
        const bases = [...new Set(deps.bases().filter(Boolean))];
        const key = `${chainId}|${bases.join(',')}`;
        const hit = cache.get(key);
        if (hit && now() - hit.at < cacheMs)
            return hit.coins;
        const answers = await Promise.all(bases.map((base) => askOne(base, chainId)));
        const byAddress = new Map();
        for (const coin of answers.flat()) {
            const address = coin.address.toLowerCase();
            if (!byAddress.has(address))
                byAddress.set(address, { ...coin, address });
        }
        const coins = [...byAddress.values()];
        cache.set(key, { at: now(), coins });
        for (const coin of coins)
            deps.onCoin?.(chainId, coin);
        return coins;
    }
    /** The tokens API's list handler with the directory's spCoins put first (never twice: a coin the list already has is left where it is). */
    function wrapList(list) {
        return async (request) => {
            const response = await list(request);
            const body = response.body;
            const chainId = Number(request.query?.chainId);
            const page = Number(request.query?.page ?? 1);
            if (response.status !== 200 || !body || !Array.isArray(body.items) || !(chainId > 0) || (Number.isFinite(page) && page > 1))
                return response;
            const coins = await coinsFor(chainId);
            if (coins.length === 0)
                return response;
            const have = new Set(body.items.map((i) => String(i.address ?? '').toLowerCase()));
            const added = coins
                .filter((c) => !have.has(c.address))
                .map((c) => ({ chainId, address: c.address, data: { address: c.address, name: c.name, symbol: c.symbol, decimals: c.decimals ?? 18 } }));
            if (added.length === 0)
                return response;
            return { ...response, body: { ...body, items: [...added, ...body.items], ...(typeof body.totalItems === 'number' ? { totalItems: body.totalItems + added.length } : {}) } };
        };
    }
    return { coinsFor, wrapList, clear: () => cache.clear() };
}
