export function remoteFirst(path, local, deps) {
    const doFetch = deps.fetch ?? fetch;
    const now = deps.now ?? Date.now;
    const timeoutMs = deps.timeoutMs ?? 4000;
    const quietMs = deps.quietMs ?? 60000;
    const failedAt = new Map();
    let lastBase = '';
    return async (request) => {
        const base = deps.base();
        if (base !== lastBase) {
            if (lastBase)
                deps.onBaseChange?.();
            lastBase = base;
        }
        const failed = failedAt.get(base);
        if (!base || (failed !== undefined && now() - failed < quietMs))
            return local(request);
        try {
            const query = new URLSearchParams(request.query).toString();
            const post = request.method === 'POST';
            const res = await doFetch(`${base}${path}${!post && query ? `?${query}` : ''}`, {
                method: post ? 'POST' : 'GET',
                headers: post ? { 'content-type': 'application/json' } : undefined,
                body: post ? JSON.stringify(request.body ?? {}) : undefined,
                signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(timeoutMs) : undefined,
            });
            if (res.ok)
                return { status: res.status, body: await res.json() };
            if (res.status === 404 || res.status >= 500)
                failedAt.set(base, now());
        }
        catch {
            failedAt.set(base, now());
        }
        return local(request);
    };
}
