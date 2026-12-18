// File: src/registerBrowserData.ts
//
// 2026-11-19 (docs/design/standAloneWalletInstall.txt) -- the static data a browser wallet reads, registered from ONE snapshot the page hands over (the shared data package's bundledFeedData.json: network info, token lists, role account lists, the spCoin deployment map).
// This is the extension's src/bundledFeeds.ts as a function of the snapshot, so the wallet never asks a hosted app for anything: the feeds answer from the snapshot first (bundledFirst, hostedAllowed false) and the engine's network helpers read the same data.
// The snapshot is a parameter, not an import, so this package stays small and a host can supply a newer one. Call it once before the wallet mounts (registering twice is harmless).
import { registerBundledFeeds, setFeedNetworkPolicy } from '@sponsorcoin/spcoin-feeds/shared';
import { DATA_SOURCES, dataSourceUrl, readDataSourceId } from './accountServer';
import { createSpCoinDirectory } from './spCoinDirectory';
import { remoteActive, remoteFirst, type Handler } from './remoteTokens';
import { createAccountsApi, createBundledAccountsStore, createBundledTokensStore, createTokensApi } from '@sponsorcoin/spcoin-feeds/api';
import { listConfiguredNetworks } from '@sponsorcoin/spcoin-feeds/networks';
import { invalidateTokenListCache, loadSpCoinDeploymentMap, registerBundledFeeds as registerEngineBundledFeeds, registerLocalApi, registerNetworkData, registerSpCoinAddress, resolveSpCoinDiskChainId } from '@sponsorcoin/spcoin-exchange-engine';

export type BrowserDataSnapshot = Record<string, unknown>;

const SNAPSHOT_ID = Symbol.for('merit-wallet.browser.snapshot');

/** The snapshot the page registered (for the readers that need the bundled ABIs and the deployment map), or undefined before registration. */
export function registeredBrowserData(): BrowserDataSnapshot | undefined {
  return (globalThis as unknown as Record<symbol, BrowserDataSnapshot | undefined>)[SNAPSHOT_ID];
}

// 2026-11-27 (owner: the Sponsor Coin was in the data but not in the token list on sponsorcoin.org): the wallet keeps the token lists and token records it built in this browser (IndexedDB: the list pages for an hour, the records for a day) and shows them
// before it looks at the data. A build that brings different data (a coin deployed since) would therefore keep showing the old lists for a while. So the snapshot's token and coin data get a fingerprint, remembered on this device; when a new build's
// fingerprint differs, the cached lists are emptied once and rebuilt from the new data.
const STAMP_KEY = 'merit.snapshotStamp.v1';
function snapshotStamp(data: BrowserDataSnapshot): string {
  const keys = Object.keys(data).filter((k) => /tokenlist|\/api\/spCoin\/|\/api\/native-token|spCoinDeployment/i.test(k)).sort();
  let hash = 2166136261;
  for (const key of keys) {
    const text = key + JSON.stringify(data[key]);
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
  }
  return `${(hash >>> 0).toString(36)}:${keys.length}`;
}

export function registerBrowserData(data: BrowserDataSnapshot): void {
  const g = globalThis as unknown as Record<symbol, unknown>;
  if (g[SNAPSHOT_ID] === data) return;
  g[SNAPSHOT_ID] = data;
  try {
    const stamp = snapshotStamp(data);
    if (localStorage.getItem(STAMP_KEY) !== stamp) {
      localStorage.setItem(STAMP_KEY, stamp);
      void invalidateTokenListCache();
    }
  } catch {
    // storage blocked: the cache keeps its own expiry
  }

  registerBundledFeeds(data);
  setFeedNetworkPolicy({ bundledFirst: true, hostedAllowed: false, localAssets: true });

  const listOf = (path: string): unknown[] => {
    const raw = data[path] ?? data[path.toLowerCase()];
    return Array.isArray(raw) ? raw : [];
  };
  const tokenListOf = (chainId: number): unknown[] => {
    const key = Object.keys(data).find((k) => k.toLowerCase() === `/assets/blockchains/${chainId}/tokenlist.json`);
    return key && Array.isArray(data[key]) ? (data[key] as unknown[]) : [];
  };
  const tokenListChains = Object.keys(data).flatMap((k) => {
    const m = /^\/assets\/blockchains\/(\d+)\/tokenlist\.json$/i.exec(k);
    return m ? [Number(m[1])] : [];
  });
  registerEngineBundledFeeds({
    accountRoles: {
      recipients: listOf('/assets/accounts/recipients.accounts.json'),
      agents: listOf('/assets/accounts/agents.accounts.json'),
      sponsors: [],
    },
    // the chains with a token list are whatever the snapshot carries (the shared data package's set), not a list kept here
    tokenLists: Object.fromEntries(tokenListChains.map((id) => [id, tokenListOf(id)])),
  });

  // 2026-11-20: each chain's default settings are read from the data itself (every chain the snapshot carries) and registered FIRST: the network feed takes the endpoint of a network that carries none of its own (the Hardhat test chain) from them, so the list below has that chain only when the data does
  const defaultSettings = Object.fromEntries(
    Object.keys(data).flatMap((k) => {
      const m = /^\/assets\/blockchains\/(\d+)\/defaultNetworkSettings\.json$/i.exec(k);
      return m ? [[Number(m[1]), data[k]]] : [];
    }),
  );
  registerNetworkData({ chainIdList: [], defaultSettings: defaultSettings as never, configuredNetworks: [] });
  const configured = listConfiguredNetworks({ showTestNets: true });
  registerNetworkData({
    chainIdList: configured.map((n) => ({ chainId: n.chainId, name: n.name, symbol: n.symbol })),
    defaultSettings: defaultSettings as never,
    configuredNetworks: configured as unknown[],
  });

  // the token lists come from the same handler the web app serves at /api/spCoin/tokens, run in this page over the snapshot
  const store = createBundledTokensStore(data, { supportedChainIds: () => configured.map((n) => n.chainId), diskChainId: (chainId) => resolveSpCoinDiskChainId(chainId) });
  const tokensApi = createTokensApi(store);
  // 2026-12-12 (owner: the top-100 list built on a server must reach the wallet): ask the chosen Data Source first, the bundled snapshot is the fallback
  const remote = { base: () => dataSourceUrl(readDataSourceId()), onBaseChange: () => invalidateTokenListCache() };
  // 2026-12-13 (owner: one spCoin directory every host reads): the spCoins deployed on the chain (Prod's directory, and the chosen server's) are put first in the list, after which the native token is placed first by the wallet
  const directory = createSpCoinDirectory({
    bases: () => [(DATA_SOURCES.find((s) => s.id === 'prod') ?? DATA_SOURCES[1]).url, dataSourceUrl(readDataSourceId())],
    onCoin: (chainId, coin) => registerSpCoinAddress(chainId, coin.address),
  });
  registerLocalApi('/api/spCoin/tokens', { get: directory.wrapList(remoteFirst('/api/spCoin/tokens', tokensApi.list, remote)), post: remoteFirst('/api/spCoin/tokens', tokensApi.batch, remote) });
  // 2026-11-28 (owner: no accounts in Send): the account directory (the Send recipient list and the sponsors list read it) is answered in-process the same way, from the account profiles the snapshot carries
  const accountsApi = createAccountsApi(createBundledAccountsStore(data));
  registerLocalApi('/api/spCoin/accounts', { get: accountsApi.list, post: accountsApi.batch });
  // the active spCoin of each chain: the chosen Data Source's server first (it knows what was deployed or removed since this build), the snapshot only when that server cannot be reached
  // every chain the wallet knows (the configured ones and the ones the data carries default settings for, like the Hardhat chain), whether or not the snapshot has a record for it: the snapshot answers only when the server cannot be reached, and says "none" when it has no record
  const activeChains = [...new Set([...configured.map((n) => n.chainId), ...Object.keys(defaultSettings).map(Number)])];
  for (const chainId of activeChains) {
    const path = `/api/spCoin/lab/networks/${chainId}/activeSpCoin`;
    const record = data[path];
    const snapshotAnswer: Handler = async () => (record && typeof record === 'object' ? { status: 200, body: record } : { status: 404, body: { error: 'No active spCoin.' } });
    registerLocalApi(path, { get: remoteActive(path, snapshotAnswer, remote) });
  }
  const deployment = data['/resources/data/networks/spCoinDeployment.json'];
  if (deployment) loadSpCoinDeploymentMap(deployment as never);
}
