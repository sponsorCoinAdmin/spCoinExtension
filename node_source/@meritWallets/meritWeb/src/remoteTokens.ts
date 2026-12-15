// File: src/remoteTokens.ts
//
// 2026-12-12 (docs/design/dataCentralizationDesign.txt appendix A): the wallet's token calls (/api/spCoin/tokens) used to be answered only from the snapshot bundled in the page, so a top-100 list built on a data server never reached the wallet. remoteFirst() asks the chosen Data Source's server first and falls back to the bundled handler when that server does not answer. A server that failed is not asked again for a minute, so a stopped Local server costs one short wait, not one per call. When the chosen server changes, `onBaseChange` runs (the wallet clears its token-list cache there).
export interface HandlerRequest { method: string; query: Record<string, string>; body?: unknown; headers: Record<string, string>; params: Record<string, string> }
export interface HandlerResponse { status: number; body: unknown; headers?: Record<string, string> }
export type Handler = (request: HandlerRequest) => Promise<HandlerResponse>;
export type RemoteFetch = (url: string, init: { method: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{ status: number; ok: boolean; json: () => Promise<unknown> }>;

export interface RemoteDeps {
  base: () => string;
  fetch?: RemoteFetch;
  now?: () => number;
  onBaseChange?: () => void;
  timeoutMs?: number;
  quietMs?: number;
}

export function remoteFirst(path: string, local: Handler, deps: RemoteDeps): Handler {
  const doFetch = deps.fetch ?? (fetch as unknown as RemoteFetch);
  const now = deps.now ?? Date.now;
  const timeoutMs = deps.timeoutMs ?? 4000;
  const quietMs = deps.quietMs ?? 60_000;
  const failedAt = new Map<string, number>();
  let lastBase = '';
  return async (request) => {
    const base = deps.base();
    if (base !== lastBase) { if (lastBase) deps.onBaseChange?.(); lastBase = base; }
    const failed = failedAt.get(base);
    if (!base || (failed !== undefined && now() - failed < quietMs)) return local(request);
    try {
      const query = new URLSearchParams(request.query).toString();
      const post = request.method === 'POST';
      const res = await doFetch(`${base}${path}${!post && query ? `?${query}` : ''}`, {
        method: post ? 'POST' : 'GET',
        headers: post ? { 'content-type': 'application/json' } : undefined,
        body: post ? JSON.stringify(request.body ?? {}) : undefined,
        signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(timeoutMs) : undefined,
      });
      if (res.ok) return { status: res.status, body: await res.json() };
      if (res.status === 404 || res.status >= 500) failedAt.set(base, now());
    } catch {
      failedAt.set(base, now());
    }
    return local(request);
  };
}
