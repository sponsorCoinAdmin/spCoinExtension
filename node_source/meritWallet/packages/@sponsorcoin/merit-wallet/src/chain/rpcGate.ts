// File: src/chain/rpcGate.ts
//
// 2026-12-06 (owner: a claim failed with "Failed to fetch"): the RPC server limits each address (nginx: 10 requests a second, burst 30) and answers the excess with a 503 that carries no CORS header, so the browser can only say "Failed to fetch". The wallet sent 35-45 requests in the first second
// of a screen and 15-25 a second after, so some were refused, including a claim. This is the one gate every JSON-RPC request of the wallet passes through (installed once over fetch, so the libraries that build their own clients are covered too):
//   - pacing: a token bucket (rate, burst) keeps the wallet under the server's limit; reads wait their turn
//   - sharing: the same read asked twice at the same moment is sent once
//   - retry: a read that gets 429/503 or no answer is tried again after a short wait with a random spread
//   - sends: never queued behind reads; on no answer the transaction hash is looked up first (the node may have it), and only when it does not is the SAME signed bytes sent again (a re-send of identical bytes cannot make a second transaction)
//   - 2026-12-06 (owner: a throttle in Config, and several wallets at once): each server has a speed (Careful 4 a second, Normal 8, Fast 25; chosen per server in the network details), a server that keeps refusing is slowed for a minute on its own, and the allowance is kept in the page's shared storage so every tab of the wallet (and the extension's pages) spends ONE allowance
//   - a plain message instead of "Failed to fetch", and a small log (method, what, wait, tries, status) for the debug dump. The log holds no keys, no signed bytes and no addresses beyond a short prefix.
import { keccak256 } from 'viem';

export type RpcSpeed = 'careful' | 'normal' | 'fast';
export const RPC_SPEEDS: Record<RpcSpeed, { rate: number; burst: number; label: string }> = {
  careful: { rate: 4, burst: 8, label: 'Careful (for free or public servers)' },
  normal: { rate: 8, burst: 20, label: 'Normal' },
  fast: { rate: 25, burst: 50, label: 'Fast (your own server or a paid plan)' },
};
const SPEED_KEY = 'merit.rpcSpeed.v1';
const BUCKET_KEY = 'merit.rpcBucket.v1.';

export interface GateStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }

export interface RpcGateOptions {
  fetchFn: typeof fetch;
  /** Replaces the speed levels with one fixed rate (tests). */
  ratePerSecond?: number;
  burst?: number;
  /** Shared storage for the allowance and the speeds (a host adapter passes the page's; see platform/rpcGateDevice.ts). */
  storage?: GateStorage;
  /** Runs a function while no other tab spends the allowance (a host adapter passes Web Locks where the browser has them). */
  withLock?: <T>(name: string, fn: () => T) => Promise<T>;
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
  const readRetries = options.readRetries ?? 3;
  const sendRetries = options.sendRetries ?? 4;
  const now = options.now ?? (() => Date.now());
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const random = options.random ?? Math.random;
  const inner = options.fetchFn;

  const storage: GateStorage | undefined = options.storage;
  const lock = options.withLock ?? (async <T,>(_name: string, fn: () => T): Promise<T> => fn());
  const hostOf = (url: RequestInfo | URL): string => { try { return new URL(typeof url === 'string' ? url : url instanceof URL ? url.href : (url as Request).url).host; } catch { return ''; } };
  const read = (key: string): unknown => { try { const t = storage?.getItem(key); return t ? JSON.parse(t) : undefined; } catch { return undefined; } };
  const write = (key: string, value: unknown) => { try { storage?.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked: the local count still holds */ } };
  const speedOf = (host: string): RpcSpeed => { const v = (read(SPEED_KEY) as Record<string, string> | undefined)?.[host]; return v === 'careful' || v === 'fast' ? v : 'normal'; };
  // a server that keeps refusing (3 refusals in 10 seconds) is slowed to half for a minute; this tab only (the refusals are seen by every tab anyway)
  const refusals = new Map<string, number[]>();
  const slowedUntil = new Map<string, number>();
  const settingsFor = (host: string) => {
    const base = options.ratePerSecond ? { rate: options.ratePerSecond, burst: options.burst ?? 20 } : RPC_SPEEDS[speedOf(host)];
    const slow = (slowedUntil.get(host) ?? 0) > now();
    return { rate: slow ? Math.max(2, base.rate / 2) : base.rate, burst: base.burst, slow };
  };
  const noteRefusal = (host: string) => {
    const t = now();
    const list = (refusals.get(host) ?? []).filter((x) => t - x < 10_000);
    list.push(t);
    refusals.set(host, list);
    if (list.length >= 3 && (slowedUntil.get(host) ?? 0) <= t) { slowedUntil.set(host, t + 60_000); stats.slowedDowns += 1; }
  };
  /** One caller at a time (per server) takes a token from the allowance every tab shares; the others wait behind it, so the order is kept. Returns the milliseconds this call waited. */
  const tails = new Map<string, Promise<unknown>>();
  const localState = new Map<string, { tokens: number; at: number }>();
  const spendOnce = (host: string): Promise<number> =>
    lock('merit-rpc-' + host, () => {
      const cfg = settingsFor(host);
      const t = now();
      const stored = read(BUCKET_KEY + host) as { tokens?: number; at?: number } | undefined;
      const st = stored && typeof stored.tokens === 'number' && typeof stored.at === 'number' ? { tokens: stored.tokens, at: stored.at } : localState.get(host) ?? { tokens: cfg.burst, at: t };
      st.tokens = Math.min(cfg.burst, st.tokens + (Math.max(0, t - st.at) / 1000) * cfg.rate);
      st.at = t;
      let wait = 0;
      if (st.tokens >= 1) st.tokens -= 1; else wait = Math.max(5, Math.ceil(((1 - st.tokens) / cfg.rate) * 1000));
      localState.set(host, st);
      write(BUCKET_KEY + host, st);
      return wait;
    });
  const takeToken = (host: string): Promise<number> => {
    const turn = (tails.get(host) ?? Promise.resolve()).then(async () => {
      const began = now();
      for (;;) {
        const wait = await spendOnce(host);
        if (wait === 0) return now() - began;
        await sleep(wait);
      }
    });
    tails.set(host, turn.then(() => undefined, () => undefined));
    return turn;
  };

  const log: RpcGateEntry[] = [];
  const stats = { sent: 0, retried: 0, shared: 0, failed: 0, queuedMsTotal: 0, peakPerSecond: 0, sendRechecks: 0, slowedDowns: 0, byMethod: {} as Record<string, number>, byResult: {} as Record<string, number> };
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
      if (res.status === 429 || res.status === 503) noteRefusal(hostOf(url));
      return { status: res.status, text: await res.text() };
    } catch {
      noteRefusal(hostOf(url));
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
        waitedMs += await takeToken(hostOf(url));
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

  const report = () => ({ ...stats, servers: [...tails.keys()].map((h) => ({ server: h, speed: speedOf(h), ...settingsFor(h) })), waitingNow: inFlight.size, last: log.slice(-60), totalLogged: log.length });
  return { fetch: gatedFetch, report, log };
}

let speedStorage: GateStorage | undefined;
/** The chosen speed of a server (host name, no path), and a way to change it; every tab reads the same stored choice. */
export function rpcSpeedFor(host: string): RpcSpeed {
  try { const v = (JSON.parse(speedStorage?.getItem(SPEED_KEY) || '{}') as Record<string, string>)[host]; return v === 'careful' || v === 'fast' ? v : 'normal'; } catch { return 'normal'; }
}
export function setRpcSpeed(host: string, speed: RpcSpeed): void {
  try {
    const all = JSON.parse(speedStorage?.getItem(SPEED_KEY) || '{}') as Record<string, string>;
    all[host] = speed;
    speedStorage?.setItem(SPEED_KEY, JSON.stringify(all));
  } catch { /* storage blocked: the speed stays Normal */ }
}
/** The host name of an RPC address (the path can be a secret, so only the host is ever stored or shown). */
export const rpcHostOf = (rpcUrl: string): string => { try { return new URL(rpcUrl).host; } catch { return ''; } };

let installed: ReturnType<typeof createRpcGate> | undefined;
export const isRpcGateInstalled = (): boolean => !!installed;
/** Called by the host adapter (platform/rpcGateDevice.ts) once it has wrapped the page's fetch. */
export function registerRpcGate(gate: ReturnType<typeof createRpcGate>, storage: GateStorage | undefined): void {
  installed = gate;
  speedStorage = storage;
}
/** The servers the gate has sent requests to so far (host names). */
export const rpcGateHosts = (): string[] => (installed ? installed.report().servers.map((x) => x.server).filter(Boolean) : []);
export const rpcGateReport = () => (installed ? installed.report() : { installed: false });
