// File: src/resourceBundle.ts
//
// 2026-12-12 (docs/design/dataCentralizationDesign.txt, rows C1-C3): the wallet's startup call to the resource API (GET <server>/api/spCoin/resources). The answer lists the common elements every wallet always needs (a version, each item's name, url and hash, and, with a chain id, that chain's standard token list).
// The last good answer is kept (localStorage, per server and chain) and used at once, so the first screen never waits for the network. The call sends the kept version as If-None-Match: an unchanged bundle answers 304 and nothing else happens. When the bundle changed, only the items whose hash
// differs (or that are new) are asked for again, so the browser's own cache holds their newest copy. A failed call (offline, server down, CORS) keeps the last good copy and says nothing to the person.
import { accountServiceUrl } from './accountServer';

export interface ResourceItem { name: string; url: string; hash: string }
export interface ResourceBundle { version: string; items: ResourceItem[]; chainId?: number; tokens?: unknown[] }

/** Tiny inline pictures (a few hundred bytes each): drawn on the first frame and whenever a fetch fails, so a missing or slow picture is never a broken box. */
export const PLACEHOLDER_AVATAR = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#1f2937"/><circle cx="32" cy="24" r="11" fill="#6b7280"/><path d="M10 58c2-14 12-20 22-20s20 6 22 20z" fill="#6b7280"/></svg>');
export const PLACEHOLDER_TOKEN = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#374151" stroke="#6b7280" stroke-width="2"/><text x="32" y="40" font-size="26" text-anchor="middle" fill="#9ca3af" font-family="sans-serif">?</text></svg>');

export interface ResourceDeps {
  fetchImpl?: typeof fetch;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  /** Asks the browser to load (and so cache) one changed item; the default draws an Image for a picture. */
  warm?: (url: string) => void;
}

const keyFor = (baseUrl: string, chainId?: number) => `merit.resourceBundle.v1:${baseUrl}:${chainId ?? 'all'}`;

function readKept(storage: ResourceDeps['storage'], key: string): ResourceBundle | undefined {
  try {
    const raw = storage?.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as ResourceBundle) : undefined;
    return parsed && typeof parsed.version === 'string' && Array.isArray(parsed.items) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/** The kept bundle for this server and chain, or undefined when none was ever fetched. Instant: no network. */
export function keptResourceBundle(chainId?: number, baseUrl: string = accountServiceUrl(), storage: ResourceDeps['storage'] = typeof window === 'undefined' ? undefined : window.localStorage): ResourceBundle | undefined {
  return readKept(storage, keyFor(baseUrl, chainId));
}

/** The items that are new or whose hash differs from the previous bundle. */
export function changedItems(previous: ResourceBundle | undefined, next: ResourceBundle): ResourceItem[] {
  const before = new Map((previous?.items ?? []).map((i) => [i.name, i.hash]));
  return next.items.filter((i) => before.get(i.name) !== i.hash);
}

/** Calls the resource API once. Resolves with the newest bundle known (the answer, or the kept one when the call fails or nothing changed). Never rejects. */
export async function loadResourceBundle(chainId?: number, baseUrl: string = accountServiceUrl(), deps: ResourceDeps = {}): Promise<ResourceBundle | undefined> {
  const f = deps.fetchImpl ?? (typeof fetch === 'undefined' ? undefined : fetch);
  const storage = deps.storage ?? (typeof window === 'undefined' ? undefined : window.localStorage);
  const key = keyFor(baseUrl, chainId);
  const kept = readKept(storage, key);
  if (!f) return kept;
  try {
    const url = `${baseUrl}/api/spCoin/resources${chainId !== undefined ? `?chainId=${chainId}` : ''}`;
    const response = await f(url, { headers: kept ? { 'If-None-Match': `"${kept.version}"` } : {} });
    if (response.status === 304) return kept;
    if (!response.ok) return kept;
    const next = (await response.json()) as ResourceBundle;
    if (!next || typeof next.version !== 'string' || !Array.isArray(next.items)) return kept;
    try { storage?.setItem(key, JSON.stringify(next)); } catch { /* storage full or blocked: the answer is still used this session */ }
    const warm = deps.warm ?? ((u: string) => { if (typeof Image !== 'undefined' && /\.(png|svg|webp|jpe?g|gif|ico)(\?|$)/i.test(u)) new Image().src = u; });
    for (const item of changedItems(kept, next)) warm(item.url.startsWith('http') ? item.url : `${baseUrl}${item.url}`);
    return next;
  } catch {
    return kept;
  }
}
