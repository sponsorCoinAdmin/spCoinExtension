// File: src/bundledFeeds.ts
//
// 2026-10-11 (docs/nodeSourceMigrationPlan.txt row 28, owner: independence is 100 percent): the snapshot now comes from the shared data package (@sponsorcoin/spcoin-data, the git submodule at node_source/spCoinData),
// which the web app (the data owner) rebuilds with its own script; this extension never reads the web app's source or files.
// 2026-10-08 (docs/meritWalletNpmDesignToDo.txt, table row 17, E5) -- registers the snapshot (bundledFeedData.json) with the feeds
// package, so the network info, token lists, role account lists and spCoin ABIs are still available when the hosted app cannot be reached
// (the feeds ask the network first; fresh data wins). Import this file once at startup, before any feed is read.
import { registerBundledFeeds, setFeedNetworkPolicy } from '@sponsorcoin/spcoin-feeds/shared';
import { registerBundledFeeds as registerEngineBundledFeeds, registerNetworkData, registerLocalApi, resolveSpCoinDiskChainId } from '@sponsorcoin/spcoin-exchange-engine';
import { createTokensApi, createBundledTokensStore, createAccountsApi, createBundledAccountsStore } from '@sponsorcoin/spcoin-feeds/api';
import { listConfiguredNetworks } from '@sponsorcoin/spcoin-feeds/networks';
import snapshot from '../node_source/spCoinData/packages/@sponsorcoin/spcoin-data/bundledFeedData.json';

registerBundledFeeds(snapshot as Record<string, unknown>);
// localAssets (2026-10-12): the token and network logos ship inside the extension (the data package's assets/blockchains, copied by vite.config.ts), so those paths are read from its own files.
// 2026-10-11 (docs/nodeSourceMigrationPlan.txt row 25, owner: "I do not want any dependency on the web app"): the extension answers from its own bundle and never asks the hosted app: a bundled path is served without any request, anything else fails at once.
setFeedNetworkPolicy({ bundledFirst: true, hostedAllowed: false, localAssets: true });

// 2026-10-11 (plan row 13): the engine's list builder (the shared pickers) keeps its own bundled-feed registry: the role account lists and the per-chain token lists, taken from the same snapshot.
const data = snapshot as Record<string, unknown>;
const listOf = (path: string): unknown[] => {
  const raw = data[path] ?? data[path.toLowerCase()];
  return Array.isArray(raw) ? raw : [];
};
const tokenListOf = (chainId: number): unknown[] => {
  const key = Object.keys(data).find((k) => k.toLowerCase() === `/assets/blockchains/${chainId}/tokenlist.json`);
  return key && Array.isArray(data[key]) ? (data[key] as unknown[]) : [];
};
registerEngineBundledFeeds({
  accountRoles: {
    // 2026-11-16 (owner rules, docs/accountRegistryRules.txt): one shared registry file per role for every network; every account is a sponsor, so there is no sponsors file
    recipients: listOf('/assets/accounts/recipients.accounts.json'),
    agents: listOf('/assets/accounts/agents.accounts.json'),
    sponsors: [],
  },
  tokenLists: Object.fromEntries([1, 8453, 137, 31337, 11155111].map((id) => [id, tokenListOf(id)])),
});

// The engine's network helpers (the context's network record: name, symbol, RPC) read the static network data a host registers: each chain's default settings from the bundle, and the chain list
// and configured networks from the feeds package's own registry.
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

// 2026-10-20 (docs/meritMigration.txt part 2, row 4): the token lists come from the SAME handler the web app serves at /api/spCoin/tokens (spcoin-feeds createTokensApi), run in this process with a store over the bundle. It decides which tokens a list holds, in what order (by address), and drops the ones with no record, so the receive list shows what the web's shows (before, the raw bundled list was used: an unnamed N/A token and the sample bad address appeared).
const bundledTokensStore = createBundledTokensStore(data, { supportedChainIds: () => configured.map((n) => n.chainId), diskChainId: (chainId) => resolveSpCoinDiskChainId(chainId) });
const bundledTokensApi = createTokensApi(bundledTokensStore);
registerLocalApi('/api/spCoin/tokens', { get: bundledTokensApi.list, post: bundledTokensApi.batch });
// 2026-11-28 (owner: no accounts in Send): the account directory (the Send recipient list and the sponsors list read it) is answered in-process the same way, from the account profiles the bundle carries
const bundledAccountsApi = createAccountsApi(createBundledAccountsStore(data));
registerLocalApi('/api/spCoin/accounts', { get: bundledAccountsApi.list, post: bundledAccountsApi.batch });
// 2026-10-20 (docs/meritMigration.txt row 27): the active spCoin of each chain, the record the web app serves at /api/spCoin/lab/networks/<chainId>/activeSpCoin. The engine's fetchServerActiveSpCoin asks the in-process API first, so the extension no longer carries its own lookup.
for (const { chainId } of configured) {
  const record = data[`/api/spCoin/lab/networks/${chainId}/activeSpCoin`];
  if (record && typeof record === 'object') registerLocalApi(`/api/spCoin/lab/networks/${chainId}/activeSpCoin`, { get: async () => ({ status: 200, body: record }) });
}

/** The bundled snapshot itself, for code that reads a file directly (the spCoin ABI and deployment map). */
export const bundledFeedData = snapshot as Record<string, unknown>;
