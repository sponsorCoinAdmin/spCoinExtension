// File: src/chain/rpcGate.ts
//
// 2026-12-06 (owner: a claim failed with "Failed to fetch"): the RPC server limits each address (nginx: 10 requests a second, burst 30) and answers the excess with a 503 that carries no CORS header, so the browser can only say "Failed to fetch". The wallet sent 35-45 requests in the first second
// of a screen and 15-25 a second after, so some were refused, including a claim. This is the one gate every JSON-RPC request of the wallet passes through (installed once over fetch, so the libraries that build their own clients are covered too):
//   - pacing: a token bucket (rate, burst) keeps the wallet under the server's limit; reads wait their turn
//   - sharing: the same read asked twice at the same moment is sent once
//   - retry: a read that gets 429/503 or no answer is tried again after a short wait with a random spread
//   - sends: never queued behind reads; on no answer the transaction hash is looked up first (the node may have it), and only when it does not is the SAME signed bytes sent again (a re-send of identical bytes cannot make a second transaction)
//   - a plain message instead of "Failed to fetch", and a small log (method, what, wait, tries, status) for the debug dump. The log holds no keys, no signed bytes and no addresses beyond a short prefix.
import { keccak256 } from 'viem';

export interface RpcGateOptions {
  fetchFn: typeof fetch;
  ratePerSecond?: number;
  burst?: number;
  readRetries?: number;
  sendRetries?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  random?: () => number;
}

export interface RpcGateEntry {
  at: string;
  method: string;
  what: string;
  ms: number;
  waitedMs: number;
  tries: number;
  result: string;
}

const SEND_METHODS = new Set(['eth_sendRawTransaction', 'eth_sendTransaction', 'eth_signTransaction']);
const LOG_SIZE = 300;
export const RPC_BUSY_MESSAGE = 'The server did not answer (it may be busy). Please try again in a moment.';

interface Wire { id: unknown; method: string; params: unknown }

const shortAddress = (v: unknown) => (typeof v === 'string' && v.startsWith('0x') ? v.slice(0, 8) : '');
function describe(w: Wire): string {
  const p = Array.isArray(w.params) ? w.params : [];
  if (w.method === 'eth_call' || w.method === 'eth_estimateGas') {
    const c = (p[0] ?? {}) as { to?: unknown; data?: unknown };
    const data = typeof c.data === 'string' ? c.data.slice(0, 10) : '';
    return `${shortAddress(c.to)}:${data}`;
  }
  if (w.method === 'eth_getBalance' || w.method === 'eth_getTransactionCount' || w.method === 'eth_getCode') return shortAddress(p[0]);
  return '';
}
const isWire = (x: unknown): x is Wire => !!x && typeof x === 'object' && typeof (x as { method?: unknown }).method === 'string' && (x as { jsonrpc?: unknown }).jsonrpc !== undefined;

export function createRpcGate(options: RpcGateOptions) {
  const rate = options.ratePerSecond ?? 8;
  const burst = options.burst ?? 20;
  const readRetries = options.readRetries ?? 3;
  const sendRetries = options.sendRetries ?? 4;
  const now = options.now ?? (() => Date.now());
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const random = options.random ?? Math.random;
  const inner = options.fetchFn;

  let tokens = burst;
  let refilledAt = now();
  let tail: Promise<void> = Promise.resolve();
  const refill = () => {
    const t = now();
    tokens = Math.min(burst, tokens + ((t - refilledAt) / 1000) * rate);
    refilledAt = t;
  };
  /** One caller at a time takes a token; the others wait behind it, so the order is kept. Returns the milliseconds this call waited. */
  const takeToken = (): Promise<number> => {
    const turn = tail.then(async () => {
      const began = now();
      refill();
      while (tokens < 1) {
        await sleep(Math.max(5, Math.ceil(((1 - tokens) / rate) * 1000)));
        refill();
      }
      tokens -= 1;
      return now() - began;
    });
    tail = turn.then(() => undefined, () => undefined);
    return turn;
  };

  const log: RpcGateEntry[] = [];
  const stats = { sent: 0, retried: 0, shared: 0, failed: 0, queuedMsTotal: 0, peakPerSecond: 0, sendRechecks: 0, byMethod: {} as Record<string, number>, byResult: {} as Record<string, number> };
  const perSecond = new Map<number, number>();
  const count = (ms: number) => {
    const sec = Math.floor(ms / 1000);
    const n = (perSecond.get(sec) ?? 0) + 1;
    perSecond.set(sec, n);
    if (n > stats.peakPerSecond) stats.peakPerSecond = n;
    for (const k of perSecond.keys()) if (k < sec - 10) perSecond.delete(k);
  };
  const note = (w: Wire | undefined, began: number, waitedMs: number, tries: number, result: string) => {
    const method = w?.method ?? 'batch';
    stats.byMethod[method] = (stats.byMethod[method] ?? 0) + 1;
    stats.byResult[result] = (stats.byResult[result] ?? 0) + 1;
    if (result.startsWith('failed')) stats.failed += 1;
    log.push({ at: new Date(began).toISOString().slice(11, 23), method, what: w ? describe(w) : '', ms: now() - began, waitedMs, tries, result });
    if (log.length > LOG_SIZE) log.shift();
  };

  const inFlight = new Map<string, Promise<{ status: number; text: string }>>();
  const jsonResponse = (status: number, text: string) => new Response(text, { status, headers: { 'content-type': 'application/json' } });
  const withId = (text: string, id: unknown) => {
    try {
      const j = JSON.parse(text);
      if (j && typeof j === 'object' && !Array.isArray(j)) { j.id = id; return JSON.stringify(j); }
    } catch { /* not JSON: pass as is */ }
    return text;
  };
  const backoff = (attempt: number) => Math.round(400 * 2 ** attempt * (0.5 + random()));

  /** One wire attempt: a network failure is reported as `null` (the browser hides a 503 without CORS the same way), a refusal as its status. */
  const attempt = async (url: RequestInfo | URL, init: RequestInit): Promise<{ status: number; text: string } | null> => {
    count(now());
    stats.sent += 1;
    try {
      const res = await inner(url, init);
      return { status: res.status, text: await res.text() };
    } catch {
      return null;
    }
  };
  const retryable = (r: { status: number } | null) => r === null || r.status === 429 || r.status === 503 || r.status === 502 || r.status === 504;

  /** Has the node already seen this signed transaction? Then the first send got through and only the answer was lost. */
  const alreadySent = async (url: RequestInfo | URL, init: RequestInit, raw: string, id: unknown): Promise<string | null> => {
    const hash = keccak256(raw as `0x${string}`);
    stats.sendRechecks += 1;
    const body = JSON.stringify({ jsonrpc: '2.0', id: 'recheck', method: 'eth_getTransactionByHash', params: [hash] });
    const r = await attempt(url, { ...init, body });
    if (!r || r.status !== 200) return null;
    try {
      const j = JSON.parse(r.text);
      if (j?.result) return JSON.stringify({ jsonrpc: '2.0', id, result: hash });
    } catch { /* no usable answer: treat as not seen */ }
    return null;
  };

  const gatedFetch = async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const body = init?.body;
    let parsed: unknown;
    if (typeof body === 'string' && (init?.method ?? 'GET').toUpperCase() === 'POST') {
      try { parsed = JSON.parse(body); } catch { parsed = undefined; }
    }
    const wires = Array.isArray(parsed) ? parsed : [parsed];
    if (!wires.length || !wires.every(isWire)) return inner(url, init);
    const single = Array.isArray(parsed) ? undefined : (parsed as Wire);
    const began = now();
    const reqInit = init as RequestInit;

    // sends
    if (wires.some((w) => SEND_METHODS.has((w as Wire).method))) {
      let tries = 0;
      let last: { status: number; text: string } | null = null;
      for (let n = 0; n <= sendRetries; n++) {
        tries += 1;
        last = await attempt(url, reqInit);
        if (!retryable(last)) break;
        if (last === null && single?.method === 'eth_sendRawTransaction') {
          const raw = (single.params as unknown[])[0];
          const seen = typeof raw === 'string' ? await alreadySent(url, reqInit, raw, single.id) : null;
          if (seen) { note(single, began, 0, tries, 'ok (found by hash)'); return jsonResponse(200, seen); }
        }
        if (n < sendRetries) { stats.retried += 1; await sleep(backoff(n)); }
      }
      if (last === null) { note(single, began, 0, tries, 'failed (no answer)'); throw new TypeError(RPC_BUSY_MESSAGE); }
      note(single, began, 0, tries, last.status === 200 ? 'ok' : `failed (${last.status})`);
      return jsonResponse(last.status, last.text);
    }

    // reads: one at a time per identical question
    const key = single ? `${String(url)}|${single.method}|${JSON.stringify(single.params)}` : undefined;
    const waiting = key ? inFlight.get(key) : undefined;
    if (single && waiting) {
      stats.shared += 1;
      const r = await waiting;
      if (r.status === 0) throw new TypeError(RPC_BUSY_MESSAGE);
      note(single, began, 0, 0, 'shared');
      return jsonResponse(r.status, withId(r.text, single.id));
    }
    const run = (async () => {
      let waitedMs = 0;
      let tries = 0;
      let last: { status: number; text: string } | null = null;
      for (let n = 0; n <= readRetries; n++) {
        waitedMs += await takeToken();
        tries += 1;
        last = await attempt(url, reqInit);
        if (!retryable(last)) break;
        if (n < readRetries) { stats.retried += 1; await sleep(backoff(n)); }
      }
      stats.queuedMsTotal += waitedMs;
      const result = last === null ? 'failed (no answer)' : last.status === 200 ? 'ok' : `failed (${last.status})`;
      note(single, began, waitedMs, tries, tries > 1 && result === 'ok' ? 'ok (after retry)' : result);
      return last;
    })();
    if (key) {
      const shared = run.then((r) => r ?? { status: 0, text: '' });
      inFlight.set(key, shared);
      shared.then(() => inFlight.delete(key), () => inFlight.delete(key));
    }
    const done = await run;
    if (done === null) throw new TypeError(RPC_BUSY_MESSAGE);
    return jsonResponse(done.status, single ? withId(done.text, single.id) : done.text);
  };

  const report = () => ({ ...stats, ratePerSecond: rate, burst, waitingNow: inFlight.size, last: log.slice(-60), totalLogged: log.length });
  return { fetch: gatedFetch, report, log };
}

let installed: ReturnType<typeof createRpcGate> | undefined;
/** Wrap the page's fetch once. Safe to call again and where there is no window (a server render). */
export function installRpcGate(): void {
  const g = globalThis as { fetch?: typeof fetch };
  if (installed || typeof g.fetch !== 'function' || typeof window === 'undefined') return;
  installed = createRpcGate({ fetchFn: g.fetch.bind(globalThis) });
  g.fetch = installed.fetch as typeof fetch;
}
export const rpcGateReport = () => (installed ? installed.report() : { installed: false });
