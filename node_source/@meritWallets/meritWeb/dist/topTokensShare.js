export const SHARE_CHAINS = [1, 8453, 42161, 56, 43114]; // 2026-12-15: the chains scripts/updateTopTokens.mjs builds
const CHAIN_NAME = { 1: 'Ethereum', 8453: 'Base' };
const CHUNK = 25;
const folderOf = (address) => `0X${address.slice(2).toUpperCase()}`;
export async function shareTopTokens(sourceUrl, target, deps, chains = SHARE_CHAINS) {
    const doFetch = deps.fetch ?? fetch;
    const { log } = deps;
    const result = { ok: true, sent: 0, failed: [] };
    // the browser's "Failed to fetch" means no answer: the site is down, or it does not allow this page's origin (CORS)
    const plain = (e) => { const m = String(e?.message ?? e); return /failed to fetch|networkerror|load failed/i.test(m) ? `no answer from ${target.url} (down, or it does not allow this page's address)` : m; };
    const fail = (why) => { result.ok = false; result.failed.push(why); log(`${target.name} failed: ${why}`); };
    log(`PUSHING to ${target.name} (${target.url})`);
    let token;
    try {
        token = await deps.sign(target.url);
    }
    catch (e) {
        fail(`sign in refused: ${plain(e)}`);
        return result;
    }
    const json = async (url, init) => {
        const res = await doFetch(url, init);
        if (!res.ok)
            throw new Error(`HTTP ${res.status} from ${url.split('?')[0]}`);
        return res.json();
    };
    for (const chainId of chains) {
        const label = CHAIN_NAME[chainId] ?? String(chainId);
        try {
            const src = await json(`${sourceUrl}/api/spCoin/tokens/bundle?chainId=${chainId}&manifest=1`);
            const dst = await json(`${target.url}/api/spCoin/tokens/bundle?chainId=${chainId}&manifest=1`);
            const have = new Set((dst.folders ?? []));
            const added = src.added ?? [];
            const missing = added.map(folderOf).filter((f) => !have.has(f));
            log(`PUSHING to ${target.name}: ${label}: ${missing.length} new of ${added.length}`);
            for (let i = 0; i < missing.length; i += CHUNK) {
                const part = missing.slice(i, i + CHUNK);
                const bundle = await json(`${sourceUrl}/api/spCoin/tokens/bundle?chainId=${chainId}&only=${part.join(',')}`);
                for (const t of bundle.tokens ?? [])
                    log(`${t.folder} PUSHING to ${target.name}`);
                const sent = await json(`${target.url}/api/spCoin/tokens/import`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ chainId, tokens: bundle.tokens ?? [] }) });
                result.sent += Number(sent.created ?? 0);
                for (const r of sent.rejected ?? [])
                    log(`${r.folder} rejected by ${target.name}: ${r.why}`);
            }
            const done = await json(`${target.url}/api/spCoin/tokens/import`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ chainId, added }) });
            log(`${target.name}: ${label} list now ${done.listed} entries${done.backup ? ` (old list saved as ${done.backup})` : ''}`);
        }
        catch (e) {
            fail(`${label}: ${plain(e)}`);
        }
    }
    log(result.ok ? `${target.name}: done, ${result.sent} new token folders` : `${target.name}: finished with problems`);
    return result;
}
