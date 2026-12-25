// File: meritWalletDataFetch.ts
// 2026-09-29 — portable real-data fetching for MeritWallet's own self-fetch
// (see MeritWallet.tsx's own doc comment). Generalized from
// spCoinExtension/sidepanel.ts's buildNetworkRows/fetchAccountGroups/
// buildRecipientRows/buildTokenRows (real, already-proven logic — a
// relocation, not a rewrite) with two seams added so any host can use it,
// not just that one extension:
//   - chainId is a real parameter now, not a hardcoded Hardhat constant.
//   - icon caching goes through an injected IconCacheStorage (spcoin-feeds/
//     shared) instead of a hardcoded chrome.storage.local call — this file
//     builds its own cache instances from whatever storage it's given,
//     defaulting to createInMemoryIconCacheStorage() (safe, zero-config).
//
// sidepanel.ts's OTHER ~16 chain-id/lock-status/unlock-token concerns
// (fetchKeystoreLockStatus, unlockMeritWalletAccount, sign/stake/claim/swap)
// are that extension's own transaction-execution/keystore code, a separate
// concern — not ported here. This file only builds the read-only list rows
// MeritWalletProps' own networkRows/accountGroups/tokenRows already accept.
// (buildRecipientRows/buildAllAccountRows below are no longer called from
// MeritWallet.tsx itself — recipientRows was removed 2026-10-23, docs/
// meritFixes.txt §15-16 — but stay exported here since this package's own
// public API may still have external consumers.)

import {
  listConfiguredNetworks,
  fetchNetworkIconBlob,
} from '@sponsorcoin/spcoin-feeds/networks';
import {
  fetchAccountListGroups,
  fetchAccountRoleList,
  fetchAccountAvatarBlob,
  getAccountAvatarURL,
  type AccountListGroupData,
} from '@sponsorcoin/spcoin-feeds/accounts';
import {
  fetchTokenList,
  getTokenLogoURL,
  fetchTokenIconBlob,
} from '@sponsorcoin/spcoin-feeds/tokens';
import {
  createIconCache,
  createInMemoryIconCacheStorage,
  FeedFetchError,
  fetchJson,
  reportFeedError,
  type IconCacheStorage,
} from '@sponsorcoin/spcoin-feeds/shared';
import { engineTrace, fetchAndBuildDataList, isSpCoin } from '@sponsorcoin/spcoin-exchange-engine';
import { FEED_TYPE } from '@sponsorcoin/spcoin-common/context';
import type { AssetListEntry } from '@sponsorcoin/spcoin-panels';

const TOKEN_LIST_PAGE_SIZE = 200;
/** The placeholder address every chain's native token is listed under. */
const NATIVE_TOKEN_SENTINEL = '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee';

/** The list order: 0 the native token, 1 an spCoin, 2 everything else. */
const tokenRank = (t: { address: string }, chainId: number): number => (t.address.toLowerCase() === NATIVE_TOKEN_SENTINEL ? 0 : isSpCoin({ address: t.address, chainId } as never) ? 1 : 2);

/** Plain data shape for one NETWORK_LIST row — a consumer with a real feed
 *  (e.g. @sponsorcoin/spcoin-feeds/networks' toNetworkListEntries) passes
 *  these via the networkRows prop below instead of this component's own
 *  SAMPLE_NETWORK_ROWS. */
export interface MeritWalletNetworkRow {
  id: string;
  symbol?: string;
  name?: string;
  isActive?: boolean;
  /** Drives the Show Test Nets filter below when networkRows is supplied —
   *  replaces this component's own prior hardcoded `row.id !== 'hardhat'`
   *  check, which only worked for SAMPLE_NETWORK_ROWS' own made-up ids. */
  isTestnet?: boolean;
  /** 2026-11-20: switched off from the row menu (dimmed, not selectable). */
  disabled?: boolean;
  /** 2026-11-20: listed but not wired into the wallet yet; shown only when "Show Unconnected Networks" is ticked. */
  unconnected?: boolean;
  /** Full, already-resolved icon URL (e.g. spcoin-feeds/networks'
   *  NetworkRecord.logoURL prefixed with whatever origin the caller is
   *  pointed at) — a plain string, not a React.ReactNode, matching this
   *  component's own titleBadgeSrc/closeIconSrc/infoIconSrc convention.
   *  This component turns it into the actual <img> element below; the
   *  caller's job is only to resolve a URL that will actually load from
   *  wherever this component is rendered (same reasoning as those other
   *  three props' own doc comments). */
  iconSrc?: string;
}

/**
 * One real set of icon caches, built from whatever storage the caller
 * supplies (defaults to a safe in-memory-only fallback). Callers of the
 * functions below should build exactly one of these per component instance
 * (not per call) so repeat fetches actually hit the cache.
 */
const cachesByStorage = new WeakMap<IconCacheStorage, ReturnType<typeof buildMeritWalletIconCaches>>();

/** One image cache per storage: a host that builds this with its storage, and the component given the same storage, share one instance (one set of sections, one write queue). */
export function createMeritWalletIconCaches(storage: IconCacheStorage = createInMemoryIconCacheStorage()) {
  let caches = cachesByStorage.get(storage);
  if (!caches) {
    caches = buildMeritWalletIconCaches(storage);
    cachesByStorage.set(storage, caches);
  }
  return caches;
}

function buildMeritWalletIconCaches(storage: IconCacheStorage) {
  // 2026-11-04 (owner decision): the ONE image cache, in sections by kind: avatars (every role of an account), tokens, networks, wallets. One storage and one write queue (iconCache.ts); a section is its own keys.
  // put(url, dataUrl) adds an image the moment it is saved, and IMAGE_CACHE_UPDATED_EVENT tells whatever shows it.
  const wallets = createIconCache('spcoin_wallet_icon_cache', async (url: string, config: { baseUrl: string }) => {
    const response = await fetch(`${config.baseUrl ?? ''}${url}`);
    if (!response.ok) throw new Error(`Request failed with ${response.status}`);
    return response.blob();
  }, 'wallet', storage);
  // 2026-12-24 (owner: "put logging into every cache request, this is an issue"): every call into the image cache and every network fetch it makes is traced with its address, how long it took and what came back (a stored copy is fast, a fetch is slow)
  const shortUrl = (u: unknown): string => String(u ?? '').replace(/^.*\/assets\//, '/assets/').slice(0, 100);
  const callSeq = { n: 0 };
  // the preload asks the cache for hundreds of list pictures; only calls within 20 s of the person's last click are traced, or they would fill the 150-line trace
  // 2026-12-24 (owner: "put a debug line when there is a cache request, for sure"): EVERY cache call and fetch is kept, with no click window, in its own list (dump section imageCacheLog, newest 1500), apart from the 150-line trace
  const keep = (line: string): void => { const g = globalThis as { __meritCacheLog?: string[] }; const list = (g.__meritCacheLog ??= []); list.push(`${new Date().toISOString().slice(11, 23)} ${line}`); if (list.length > 1500) list.shift(); };
  const recent = (): boolean => Date.now() - Number((globalThis as { __meritLastClickAt?: number }).__meritLastClickAt ?? 0) < 20000;
  const traced = <F extends (...args: any[]) => Promise<string | undefined>>(kind: string, section: F): F => {
    const wrapped = ((url: string, baseUrl: string, force?: boolean) => {
      const n = (callSeq.n += 1); const t0 = performance.now();
      keep(`call #${n} ${kind} ${shortUrl(url)}${force ? ' FORCE' : ''}`);
      if (!recent()) return section(url, baseUrl, force).then((answer) => { keep(`answer #${n} ${kind} ${Math.round(performance.now() - t0)} ms ${answer ? (String(answer).startsWith('data:') ? `data ${String(answer).length} chars` : shortUrl(answer)) : 'none'}`); return answer; }, (error) => { keep(`FAILED #${n} ${kind} ${Math.round(performance.now() - t0)} ms ${String((error as Error)?.message ?? error)}`); throw error; });
      engineTrace('cache:call', { n, kind, url: shortUrl(url), force: !!force });
      return section(url, baseUrl, force).then((answer) => { keep(`answer #${n} ${kind} ${Math.round(performance.now() - t0)} ms ${answer ? (String(answer).startsWith('data:') ? `data ${String(answer).length} chars` : shortUrl(answer)) : 'none'}`); engineTrace('cache:answer', { n, kind, url: shortUrl(url), ms: Math.round(performance.now() - t0), result: answer ? (String(answer).startsWith('data:') ? `data ${String(answer).length} chars` : shortUrl(answer)) : 'none' }); return answer; }, (error) => { engineTrace('cache:failed', { n, kind, url: shortUrl(url), ms: Math.round(performance.now() - t0), error: String((error as Error)?.message ?? error) }); throw error; });
    }) as unknown as F;
    return Object.assign(wrapped, section);
  };
  const tracedFetch = <A extends unknown[]>(kind: string, fetcher: (url: string, ...rest: A) => Promise<Blob>) => async (url: string, ...rest: A): Promise<Blob> => {
    keep(`fetch start ${kind} ${shortUrl(url)}`);
    if (!recent()) { const t1 = performance.now(); try { const blob = await fetcher(url, ...rest); keep(`fetch done ${kind} ${Math.round(performance.now() - t1)} ms ${blob.size} bytes ${shortUrl(url)}`); return blob; } catch (error) { keep(`fetch FAILED ${kind} ${Math.round(performance.now() - t1)} ms ${shortUrl(url)}`); throw error; } }
    const t0 = performance.now(); engineTrace('cache:fetch start', { kind, url: shortUrl(url) });
    try { const blob = await fetcher(url, ...rest); engineTrace('cache:fetch done', { kind, url: shortUrl(url), ms: Math.round(performance.now() - t0), bytes: blob.size }); return blob; } catch (error) { engineTrace('cache:fetch failed', { kind, url: shortUrl(url), ms: Math.round(performance.now() - t0), error: String((error as Error)?.message ?? error) }); throw error; }
  };
  return {
    getCachedNetworkIconDataUrl: traced('network', createIconCache('spcoin_network_icon_cache', tracedFetch('network', fetchNetworkIconBlob as any) as any, 'network', storage)),
    getCachedAccountIconDataUrl: traced('account', createIconCache('spcoin_account_icon_cache', tracedFetch('account', fetchAccountAvatarBlob as any) as any, 'account', storage)),
    getCachedTokenIconDataUrl: traced('token', createIconCache('spcoin_token_icon_cache', tracedFetch('token', fetchTokenIconBlob as any) as any, 'token', storage)),
    getCachedWalletIconDataUrl: traced('wallet', wallets),
  };
}

export type MeritWalletIconCaches = ReturnType<typeof createMeritWalletIconCaches>;

// Icons fetched in parallel, same baseUrl every other real fetch here goes
// through. A row whose icon fetch fails just renders with no icon
// (getCachedIconDataUrl never throws) rather than breaking the whole list.
export async function buildNetworkRows(
  chainId: number,
  baseUrl: string,
  caches: MeritWalletIconCaches,
  forceRefresh = false,
): Promise<MeritWalletNetworkRow[]> {
  const networks = listConfiguredNetworks({ showTestNets: true });
  const iconUrls = await Promise.all(
    // a network added by hand has no logo file: nothing to fetch
    networks.map((network) => (network.logoURL ? caches.getCachedNetworkIconDataUrl(network.logoURL, baseUrl, forceRefresh) : Promise.resolve(undefined))),
  );

  return networks.map((network, i) => ({
    id: String(network.chainId),
    symbol: network.symbol,
    name: network.name,
    isActive: network.chainId === chainId,
    isTestnet: network.isTestnet,
    disabled: network.disabled,
    unconnected: network.unconnected,
    iconSrc: iconUrls[i],
  }));
}

// fetchAccountListGroups doesn't know which account is "active" (a
// wallet-session concern, not this keystore-read's job) — no account is marked active here. The host passes
// the real selection (MeritWallet's activeAccountAddress); until one is chosen the header reads "Select Account".
export async function fetchAccountGroups(
  chainId: number,
  baseUrl: string,
  caches: MeritWalletIconCaches,
  forceRefresh = false,
  /** 2026-11-02 (owner request, both apps): called with the groups as soon as the rows are known (no avatars yet) and again as avatars arrive, so the list is on screen at once and fills in. The returned promise still resolves with the finished list. */
  onUpdate?: (groups: AccountListGroupData[]) => void,
): Promise<AccountListGroupData[] | undefined> {
  try {
    const groups = await fetchAccountListGroups(chainId, { baseUrl });
    const iconOf = new Map<string, string | undefined>();
    const build = (): AccountListGroupData[] =>
      groups.map((group) => ({
        ...group,
        accounts: group.accounts.map((account) => ({ ...account, iconSrc: iconOf.get(account.id) })),
      }));
    onUpdate?.(build());
    // a few avatars at a time, published at most every 150 ms: one slow avatar no longer holds the whole list back
    const flatAccounts = groups.flatMap((group) => group.accounts);
    let next = 0;
    let lastPublished = 0;
    const worker = async () => {
      while (next < flatAccounts.length) {
        const account = flatAccounts[next++];
        iconOf.set(account.id, await caches.getCachedAccountIconDataUrl(account.avatarURL, baseUrl, forceRefresh).catch(() => undefined));
        const now = Date.now();
        if (onUpdate && now - lastPublished >= 150) {
          lastPublished = now;
          onUpdate(build());
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, () => worker()));
    return build();
  } catch (error) {
    // undefined (not []) so MeritWallet's own `accountGroups ??
    // SAMPLE_ACCOUNT_GROUPS` fallback actually kicks in, rather than
    // rendering a real-but-empty account list.
    //
    // 2026-10-01 — a 404 here is NOT a fault. GET testAccounts answers 404
    // (deliberately) when no keystore file is configured for the requested
    // network — the normal state for any chain that isn't the local Hardhat
    // one, e.g. chainId 1 on a fresh boot. The fallback below is the
    // designed handling for exactly that, so it stays; only the log level
    // changes. Previously every mainnet/network-switch console.error'd a
    // FeedFetchError for a state the app was already handling correctly,
    // which buried real failures in noise. A genuine 5xx/network error is
    // still logged, and is the case worth being loud about.
    if (error instanceof FeedFetchError && error.status === 404) {
      return undefined;
    }
    // 2026-12-06 (owner: the extension's error page): a host that does not use the hosted app (the extension) refuses an unbundled feed at once, by design, and the fallback below is the designed handling: not a fault, so not logged.
    if (error instanceof FeedFetchError && error.status === 0 && /is not bundled/.test(error.message)) return undefined;
    reportFeedError('account list (falling back to sample data)', error);
    return undefined;
  }
}

// Shared "resolve icons in parallel, then map row+iconSrc to an
// AssetListEntry" tail for buildRecipientRows/buildTokenRows below.
async function withAssetIcons<TRow>(
  rows: TRow[],
  baseUrl: string,
  forceRefresh: boolean,
  getIconUrl: (row: TRow) => string,
  getCachedIconDataUrl: (url: string, baseUrl: string, forceRefresh?: boolean) => Promise<string | undefined>,
  toEntry: (row: TRow, iconSrc: string | undefined) => AssetListEntry,
): Promise<AssetListEntry[]> {
  const iconUrls = await Promise.all(rows.map((row) => getCachedIconDataUrl(getIconUrl(row), baseUrl, forceRefresh)));
  return rows.map((row, i) => toEntry(row, iconUrls[i]));
}

// The real, chain-scoped recipient directory (e.g. real sponsor-selected
// causes) — NOT the wallet's own accounts (fetchAccountGroups above); see
// spcoin-feeds/accounts' fetchAccountRoleList doc comment for the full
// reasoning behind that distinction.
export async function buildRecipientRows(
  chainId: number,
  baseUrl: string,
  caches: MeritWalletIconCaches,
  forceRefresh = false,
): Promise<AssetListEntry[] | undefined> {
  try {
    const rows = await fetchAccountRoleList('recipients', chainId, { baseUrl });
    return await withAssetIcons(
      rows,
      baseUrl,
      forceRefresh,
      (row) => row.avatarURL,
      caches.getCachedAccountIconDataUrl,
      (row, iconSrc) => ({ id: row.id, symbol: row.symbol, name: row.name, address: row.address, iconSrc }),
    );
  } catch (error) {
    // Same "undefined, not a real-but-empty array" fallback reasoning as
    // fetchAccountGroups above — lets MeritWallet's own `recipientRows ??
    // flatAccountRows` fallback kick in instead of rendering a genuinely
    // empty recipient list.
    reportFeedError('recipient list (falling back to wallet accounts)', error);
    return undefined;
  }
}

// 2026-10-03 — the "browse all known accounts" directory the web app's Send
// recipient picker opened (the old FEED_TYPE.REMOTE_ACCOUNT_SEND_LIST, now removed, backed by
// /api/spCoin/accounts — see components/views/RadioOverlayPanels/
// SendRecipientPanel.tsx and ActiveListPanel.tsx). This package fed Send's
// recipient list from the chain's recipient directory instead (buildRecipientRows
// above), so the two apps showed different lists for the same picker: the web
// listed every account folder, the extension only that chain's recipients.
// Sponsor's recipient picker stays on buildRecipientRows — the web app uses
// REMOTE_RECIPIENT_ACCOUNTS there. First page only (200 = the route's max),
// same as the web's own first request.
export async function buildAllAccountRows(
  baseUrl: string,
  caches: MeritWalletIconCaches,
  forceRefresh = false,
): Promise<AssetListEntry[] | undefined> {
  try {
    // through the feeds' own fetch so a host with no hosted app makes no request (it fails at once and the recipient list is used instead)
    const json = await fetchJson<{
      items?: { address?: string; data?: { name?: string; symbol?: string } }[];
    }>('/api/spCoin/accounts?allData=true&page=1&pageSize=200', { baseUrl }, { cache: 'no-store' });
    const rows = (json.items ?? []).filter((item) => typeof item.address === 'string');
    return await withAssetIcons(
      rows,
      baseUrl,
      forceRefresh,
      (row) => getAccountAvatarURL(row.address!),
      caches.getCachedAccountIconDataUrl,
      (row, iconSrc) => ({
        id: row.address!,
        symbol: row.data?.symbol,
        name: row.data?.name,
        address: row.address,
        iconSrc,
      }),
    );
  } catch (error) {
    // undefined (not []) so the caller's recipient-feed fallback still applies.
    reportFeedError('all-accounts list (falling back to recipient list)', error);
    return undefined;
  }
}

// Icon does NOT depend on the token record's own `logoURL` — getTokenLogoURL
// computes the same on-disk path convention a real web app's TokenLogo.tsx
// would use, independent of DB registration, so a token with no DB record
// still gets a real attempt at its real icon.
export async function buildTokenRows(
  chainId: number,
  baseUrl: string,
  caches: MeritWalletIconCaches,
  forceRefresh = false,
): Promise<AssetListEntry[] | undefined> {
  // 2026-10-13: no network chosen yet (chain id 0, for example while the active account is switching) is not a request to make: the tokens API answers 400 for it and the failure surfaced as an error screen.
  if (!(chainId > 0)) return undefined;
  try {
    let items: { address: string; symbol?: string; name?: string; decimals?: number }[];
    try {
      ({ items } = await fetchTokenList(chainId, { pageSize: TOKEN_LIST_PAGE_SIZE }, { baseUrl }));
    } catch (hostedError) {
      // A host with no hosted app (the extension) has no paged token endpoint: use the same list the shared pickers show (the engine's TOKEN_LIST feed, which reads the bundled
      // lists and treats the Hardhat chain as a Base fork), so the Swap pickers match the web app's instead of the three sample rows.
      const feed = await fetchAndBuildDataList(FEED_TYPE.TOKEN_LIST, chainId);
      // Same rows, same order as the hosted list: the hosted tokens API drops a token that has no details record and sorts the rest by address; the web picker then lists the native token first,
      // then the spCoins, then the rest in that order.
      const tokens = ((feed as { tokens?: { address?: string; symbol?: string; name?: string; decimals?: number; __invalid?: boolean }[] }).tokens ?? [])
        .filter((t) => typeof t.address === 'string' && !t.__invalid && Boolean(t.symbol) && t.symbol !== 'N/A')
        .sort((a, b) => tokenRank(a as { address: string }, chainId) - tokenRank(b as { address: string }, chainId) || String(a.address).toLowerCase().localeCompare(String(b.address).toLowerCase()));
      if (tokens.length === 0) throw hostedError;
      items = tokens.map((t) => ({ address: t.address!, symbol: t.symbol, name: t.name, decimals: t.decimals }));
    }
    // One order in every app, whichever source answered: the native token first, then the spCoins, then the rest by address (the hosted API answers by address alone).
    items = [...items].sort((a, b) => tokenRank(a, chainId) - tokenRank(b, chainId) || a.address.toLowerCase().localeCompare(b.address.toLowerCase()));
    return await withAssetIcons(
      items,
      baseUrl,
      forceRefresh,
      (t) => getTokenLogoURL(chainId, t.address),
      caches.getCachedTokenIconDataUrl,
      (t, iconSrc) => ({ id: t.address, symbol: t.symbol, name: t.name, address: t.address, decimals: t.decimals, iconSrc }),
    );
  } catch (error) {
    // Same "undefined, not a real-but-iconless array" fallback reasoning as
    // fetchAccountGroups above — lets MeritWallet's own `tokenRows ??
    // SAMPLE_TOKEN_ROWS` fallback kick in instead of rendering a real
    // lookup that partially failed.
    // 2026-12-06 (owner: the extension's error page): a host that does not use the hosted app (the extension) refuses an unbundled feed at once, by design, and the fallback below is the designed handling: not a fault, so not logged.
    if (error instanceof FeedFetchError && error.status === 0 && /is not bundled/.test(error.message)) return undefined;
    reportFeedError('token list (falling back to sample data)', error);
    return undefined;
  }
}
