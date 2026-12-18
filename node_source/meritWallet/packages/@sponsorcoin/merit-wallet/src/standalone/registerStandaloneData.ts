// File: src/standalone/registerStandaloneData.ts
//
// 2026-11-19 (docs/design/standAloneWalletInstall.txt) -- the static data a stand-alone wallet reads, registered from ONE snapshot the page hands over (the shared data package's bundledFeedData.json: network info, token lists, role account lists, the spCoin deployment map).
// This is the extension's src/bundledFeeds.ts as a function of the snapshot, so the wallet never asks a hosted app for anything: the feeds answer from the snapshot first (bundledFirst, hostedAllowed false) and the engine's network helpers read the same data.
// The snapshot is a parameter, not an import, so this package stays small and a host can supply a newer one. Call it once before the wallet mounts (registering twice is harmless).
import { registerBundledFeeds, setFeedNetworkPolicy } from '@sponsorcoin/spcoin-feeds/shared';
import { createAccountsApi, createBundledAccountsStore, createBundledTokensStore, createTokensApi } from '@sponsorcoin/spcoin-feeds/api';
import { listConfiguredNetworks } from '@sponsorcoin/spcoin-feeds/networks';
import { loadSpCoinDeploymentMap, registerBundledFeeds as registerEngineBundledFeeds, registerLocalApi, registerNetworkData, resolveSpCoinDiskChainId, tokenListsFromSnapshot } from '@sponsorcoin/spcoin-exchange-engine';

export type StandaloneDataSnapshot = Record<string, unknown>;

const SNAPSHOT_ID = Symbol.for('merit-wallet.standalone.snapshot');

export function registerStandaloneData(snapshot: StandaloneDataSnapshot): void {
  const g = globalThis as unknown as Record<symbol, unknown>;
  if (g[SNAPSHOT_ID] === snapshot) return;
  g[SNAPSHOT_ID] = snapshot;
  const data = snapshot;

  registerBundledFeeds(data);
  setFeedNetworkPolicy({ bundledFirst: true, hostedAllowed: false, localAssets: true });

  const listOf = (path: string): unknown[] => {
    const raw = data[path] ?? data[path.toLowerCase()];
    return Array.isArray(raw) ? raw : [];
  };
  registerEngineBundledFeeds({
    accountRoles: {
      recipients: listOf('/assets/accounts/recipients.accounts.json'),
      agents: listOf('/assets/accounts/agents.accounts.json'),
      sponsors: [],
    },
    // 2026-12-15 (owner: the token list follows the network): every chain the snapshot has a list for, not a fixed set
    tokenLists: tokenListsFromSnapshot(data),
  });

  const configured = listConfiguredNetworks({ showTestNets: true });
  registerNetworkData({
    chainIdList: configured.map((n) => ({ chainId: n.chainId, name: n.name, symbol: n.symbol })),
    defaultSettings: Object.fromEntries(configured.map((n) => [n.chainId, data['/assets/blockchains/' + n.chainId + '/defaultNetworkSettings.json'] ?? {}])) as never,
    configuredNetworks: configured as unknown[],
  });

  // the token lists come from the same handler the web app serves at /api/spCoin/tokens, run in this page over the snapshot
  const store = createBundledTokensStore(data, { supportedChainIds: () => configured.map((n) => n.chainId), diskChainId: (chainId) => resolveSpCoinDiskChainId(chainId) });
  const tokensApi = createTokensApi(store);
  registerLocalApi('/api/spCoin/tokens', { get: tokensApi.list, post: tokensApi.batch });
  // 2026-11-28 (owner: no accounts in Send): the account directory (the Send recipient list and the sponsors list read it) is answered in-process the same way, from the account profiles the snapshot carries
  const accountsApi = createAccountsApi(createBundledAccountsStore(data));
  registerLocalApi('/api/spCoin/accounts', { get: accountsApi.list, post: accountsApi.batch });
  // the active spCoin of each chain, answered in-process: the snapshot's record, or "none" (404) when it has none. Every configured chain is registered either way, so a chain whose record was removed (the Hardhat test chain after a Remove) is never fetched from a server this host does not have.
  // (the configured networks plus every chain the snapshot carries default settings for, like the Hardhat test chain that the network list does not carry)
  const activeChains = [...new Set([...configured.map((n) => n.chainId), ...Object.keys(data).flatMap((k) => { const m = /^\/assets\/blockchains\/(\d+)\/defaultNetworkSettings\.json$/i.exec(k); return m ? [Number(m[1])] : []; })])];
  for (const chainId of activeChains) {
    const path = `/api/spCoin/lab/networks/${chainId}/activeSpCoin`;
    const record = data[path];
    registerLocalApi(path, { get: async () => (record && typeof record === 'object' ? { status: 200, body: record } : { status: 404, body: { error: 'No active spCoin.' } }) });
  }
  const deployment = data['/resources/data/networks/spCoinDeployment.json'];
  if (deployment) loadSpCoinDeploymentMap(deployment as never);
}
