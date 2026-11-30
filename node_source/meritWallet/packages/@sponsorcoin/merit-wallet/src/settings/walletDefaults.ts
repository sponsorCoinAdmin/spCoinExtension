// File: settings/walletDefaults.ts
//
// 2026-11-29 (owner: "add these values to a new pane under config called Settings ... populated based on the network when the page is loaded ... persisted and can change"): the wallet's DEFAULT values, the pure part.
// Seven defaults: network, activeSpCoinAddress, swapSellTokenContract, swapBuyTokenContract, activeAccount, recipientAccount, agentAccount.
// The three tokens are kept PER NETWORK (a token is a different contract on each chain); the network and the three accounts are one choice for the wallet. Each value keeps its symbol, name and image with its address, so a row can show it without a lookup.
// THE RULE (owner): with no saved setting, only two defaults are filled, for the network the page is on: swapSellTokenContract = the native token, and swapBuyTokenContract = activeSpCoinAddress (the Active spCoin setting if the person set one, else the network's own active spCoin).
// Everything else (network, activeSpCoinAddress, activeAccount, recipientAccount, agentAccount) is EMPTY until the person sets it in the Settings pane. Every value is persisted. A value that is already saved, whether filled before or picked, is never overwritten.
// No imports: the React and storage parts are in useWalletDefaults.ts, so these rules are tested without a browser.

/** The address every chain's native token (ETH on Ethereum, MATIC on Polygon ...) is known by. Compared without regard to case. */
export const NATIVE_TOKEN_ADDRESS = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';

export const DEFAULTS_STORAGE_KEY = 'merit.walletDefaults.v1';

export interface DefaultEntity {
  address: string;
  symbol?: string;
  name?: string;
  logoURL?: string;
  /** A token's decimals: needed to use the token in an amount, so a token default without it is not applied to the trading screen. */
  decimals?: number;
}

export interface DefaultNetwork {
  chainId: number;
  name?: string;
  symbol?: string;
  logoURL?: string;
}

/** The defaults that belong to one network. */
export interface ChainDefaults {
  activeSpCoinAddress?: DefaultEntity;
  swapSellTokenContract?: DefaultEntity;
  swapBuyTokenContract?: DefaultEntity;
}

export interface WalletDefaults {
  network?: DefaultNetwork;
  activeAccount?: DefaultEntity;
  recipientAccount?: DefaultEntity;
  agentAccount?: DefaultEntity;
  byChain: Record<string, ChainDefaults>;
}

/** The seven fields, in the order the Settings pane shows them. */
export const DEFAULT_FIELDS = [
  'network',
  'activeSpCoinAddress',
  'swapSellTokenContract',
  'swapBuyTokenContract',
  'activeAccount',
  'recipientAccount',
  'agentAccount',
] as const;
export type DefaultField = (typeof DEFAULT_FIELDS)[number];

export const DEFAULT_FIELD_LABELS: Record<DefaultField, string> = {
  network: 'Network',
  activeSpCoinAddress: 'Active spCoin',
  swapSellTokenContract: 'Swap Sell Token',
  swapBuyTokenContract: 'Swap Buy Token',
  activeAccount: 'Active Account',
  recipientAccount: 'Recipient Account',
  agentAccount: 'Agent Account',
};

const CHAIN_FIELDS: readonly DefaultField[] = ['activeSpCoinAddress', 'swapSellTokenContract', 'swapBuyTokenContract'];
export const isChainField = (field: DefaultField): field is 'activeSpCoinAddress' | 'swapSellTokenContract' | 'swapBuyTokenContract' => CHAIN_FIELDS.includes(field);

/** What the Settings pane shows for the network the page is on: the three tokens of that network, and the wallet-wide values. */
export interface DefaultsView {
  network?: DefaultNetwork;
  activeSpCoinAddress?: DefaultEntity;
  swapSellTokenContract?: DefaultEntity;
  swapBuyTokenContract?: DefaultEntity;
  activeAccount?: DefaultEntity;
  recipientAccount?: DefaultEntity;
  agentAccount?: DefaultEntity;
}

export const emptyDefaults = (): WalletDefaults => ({ byChain: {} });

export const sameAddress = (a?: string, b?: string): boolean => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

function cleanText(value: unknown, max = 80): string | undefined {
  return typeof value === 'string' && value.length > 0 && value.length <= max ? value : undefined;
}

function cleanImage(value: unknown): string | undefined {
  // an image address or a path of the app's own: never anything that runs
  if (typeof value !== 'string' || value.length === 0 || value.length > 500) return undefined;
  if (/^\s*(javascript|data|vbscript):/i.test(value)) return undefined;
  return value;
}

/** An object without the keys that hold nothing (undefined), so a value saved and read back is the same as the one that was saved. */
function withoutEmpty<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

export function cleanEntity(value: unknown): DefaultEntity | undefined {
  const v = value as Partial<DefaultEntity> | null;
  if (!v || typeof v !== 'object' || typeof v.address !== 'string' || !ADDRESS.test(v.address)) return undefined;
  const decimals = typeof v.decimals === 'number' && Number.isInteger(v.decimals) && v.decimals >= 0 && v.decimals <= 77 ? v.decimals : undefined;
  return withoutEmpty({ address: v.address, symbol: cleanText(v.symbol, 32), name: cleanText(v.name), logoURL: cleanImage(v.logoURL), decimals });
}

export function cleanNetwork(value: unknown): DefaultNetwork | undefined {
  const v = value as Partial<DefaultNetwork> | null;
  if (!v || typeof v !== 'object' || typeof v.chainId !== 'number' || !Number.isInteger(v.chainId) || v.chainId < 1) return undefined;
  return withoutEmpty({ chainId: v.chainId, name: cleanText(v.name), symbol: cleanText(v.symbol, 32), logoURL: cleanImage(v.logoURL) });
}

/** What was saved, or the empty defaults: anything unreadable or not shaped like defaults is dropped value by value, never trusted. */
export function parseDefaults(raw: string | null | undefined): WalletDefaults {
  if (!raw) return emptyDefaults();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return emptyDefaults();
  }
  const p = parsed as Partial<WalletDefaults> | null;
  if (!p || typeof p !== 'object') return emptyDefaults();
  const out: WalletDefaults = { byChain: {} };
  const network = cleanNetwork(p.network);
  if (network) out.network = network;
  for (const key of ['activeAccount', 'recipientAccount', 'agentAccount'] as const) {
    const entity = cleanEntity(p[key]);
    if (entity) out[key] = entity;
  }
  if (p.byChain && typeof p.byChain === 'object') {
    for (const [chain, value] of Object.entries(p.byChain)) {
      if (!/^\d{1,10}$/.test(chain)) continue;
      const v = value as Partial<ChainDefaults> | null;
      const entry: ChainDefaults = {};
      for (const key of ['activeSpCoinAddress', 'swapSellTokenContract', 'swapBuyTokenContract'] as const) {
        const entity = cleanEntity(v?.[key]);
        if (entity) entry[key] = entity;
      }
      if (Object.keys(entry).length > 0) out.byChain[chain] = entry;
    }
  }
  return out;
}

export const serializeDefaults = (defaults: WalletDefaults): string => JSON.stringify(defaults);

/** The seven values as the pane shows them for a network. */
export function viewFor(defaults: WalletDefaults, chainId: number | undefined): DefaultsView {
  const chain = chainId != null ? defaults.byChain[String(chainId)] ?? {} : {};
  return {
    network: defaults.network,
    activeSpCoinAddress: chain.activeSpCoinAddress,
    swapSellTokenContract: chain.swapSellTokenContract,
    swapBuyTokenContract: chain.swapBuyTokenContract,
    activeAccount: defaults.activeAccount,
    recipientAccount: defaults.recipientAccount,
    agentAccount: defaults.agentAccount,
  };
}

/** What the network can tell right now, for filling the two defaults that are filled. Anything not known yet is left out. */
export interface FoundDefaults {
  /** The network's native token (sell default). */
  native?: DefaultEntity;
  /** The network's own active spCoin (buy default, unless the person set the Active spCoin setting). */
  spCoin?: DefaultEntity;
  /** The network the wallet is on now (the Network default, which is the wallet's, not one network's). Filled only while no Network default is saved. */
  network?: DefaultNetwork;
  /** The wallet's own (persisted) active account. Filled only while no Active Account default is saved. */
  activeAccount?: DefaultEntity;
}

/** A saved value with the details it is missing (symbol, name, image) taken from the same thing seen again. Never replaces a detail that is there, and never turns one value into another (the address must be the same). Returns the same object when nothing was added. */
function topUp(existing: DefaultEntity | undefined, found: DefaultEntity | undefined): DefaultEntity | undefined {
  if (!existing || !found || !sameAddress(existing.address, found.address)) return existing;
  const next: DefaultEntity = { ...existing };
  let changed = false;
  for (const key of ['symbol', 'name', 'logoURL'] as const) {
    if (!next[key] && found[key]) {
      next[key] = found[key];
      changed = true;
    }
  }
  if (next.decimals === undefined && found.decimals !== undefined) {
    next.decimals = found.decimals;
    changed = true;
  }
  return changed ? next : existing;
}

/**
 * Fill the two defaults that are filled when nothing is saved: the sell token (the native token) and the buy token (the Active spCoin setting if the person set one, else the network's own active spCoin), and add the details a saved sell or buy token is missing when the same token is seen again.
 * Nothing else is ever filled: network, activeSpCoinAddress, activeAccount, recipientAccount and agentAccount stay empty until set. A value already there is never replaced. `chainId` is the network the page is on.
 * What is found goes through the same cleaning as a saved value (no script or inline images, no bad addresses). Returns the same object when nothing changed (so a caller can tell cheaply), and a new one when something was filled.
 */
export function populateDefaults(defaults: WalletDefaults, chainId: number | undefined, foundRaw: FoundDefaults): WalletDefaults {
  if (chainId == null) return defaults;
  const native = foundRaw.native ? cleanEntity(foundRaw.native) : undefined;
  const key = String(chainId);
  const have: ChainDefaults = defaults.byChain[key] ?? {};
  // the buy token is the active spCoin: the person's own setting for this network first, else what the network says
  const foundSpCoin = foundRaw.spCoin ? cleanEntity(foundRaw.spCoin) : undefined;
  // the Active spCoin default is the network's own active spCoin, only while none is saved (a saved one only has missing details topped up)
  const activeSp = have.activeSpCoinAddress ? topUp(have.activeSpCoinAddress, foundSpCoin) : foundSpCoin;
  const sell = have.swapSellTokenContract ? topUp(have.swapSellTokenContract, native) : native;
  const buy = have.swapBuyTokenContract ? topUp(have.swapBuyTokenContract, activeSp) : activeSp;
  // the Network default is the wallet's own: the network it is on now, only while none is saved (a saved one is never replaced)
  const network = defaults.network ?? (foundRaw.network ? cleanNetwork(foundRaw.network) : undefined);
  const networkNew = network !== defaults.network;
  // the Active Account default is the wallet's own active account, only while none is saved (a saved one only has missing details topped up)
  const account = defaults.activeAccount ? topUp(defaults.activeAccount, foundRaw.activeAccount ? cleanEntity(foundRaw.activeAccount) : undefined) : foundRaw.activeAccount ? cleanEntity(foundRaw.activeAccount) : undefined;
  const accountNew = account !== defaults.activeAccount;
  if (sell === have.swapSellTokenContract && buy === have.swapBuyTokenContract && activeSp === have.activeSpCoinAddress && !networkNew && !accountNew) return defaults;
  const entry: ChainDefaults = { ...have };
  if (sell) entry.swapSellTokenContract = sell;
  if (buy) entry.swapBuyTokenContract = buy;
  if (activeSp) entry.activeSpCoinAddress = activeSp;
  const next: WalletDefaults = { ...defaults, byChain: { ...defaults.byChain, [key]: entry } };
  if (network) next.network = network;
  if (account) next.activeAccount = account;
  return next;
}

/** One default set or cleared (undefined). A token field is kept for `chainId`; the other fields are the wallet's. Returns a new object. */
export function setDefault(defaults: WalletDefaults, chainId: number | undefined, field: DefaultField, value: DefaultEntity | DefaultNetwork | undefined): WalletDefaults {
  const next: WalletDefaults = { ...defaults, byChain: { ...defaults.byChain } };
  if (field === 'network') {
    const network = cleanNetwork(value);
    if (network) next.network = network;
    else delete next.network;
    return next;
  }
  if (isChainField(field)) {
    if (chainId == null) return defaults;
    const key = String(chainId);
    const entry: ChainDefaults = { ...(next.byChain[key] ?? {}) };
    const entity = cleanEntity(value);
    if (entity) entry[field] = entity;
    else delete entry[field];
    if (Object.keys(entry).length > 0) next.byChain[key] = entry;
    else delete next.byChain[key];
    return next;
  }
  const entity = cleanEntity(value);
  if (entity) next[field] = entity;
  else delete next[field];
  return next;
}

/** The token record the trading screen uses, made from a token default: undefined unless the default has what a token needs (an address and decimals), because a token without decimals cannot be used in an amount. Amounts and balances start at zero. */
export interface TradeToken {
  address: string;
  symbol?: string;
  name?: string;
  decimals: number;
  chainId: number;
  amount: bigint;
  balance: bigint;
  totalSupply: bigint;
  logoURL?: string;
}

export function tradeTokenFrom(entity: DefaultEntity | undefined, chainId: number | undefined): TradeToken | undefined {
  if (!entity || chainId == null || entity.decimals === undefined) return undefined;
  return { address: entity.address, symbol: entity.symbol, name: entity.name, decimals: entity.decimals, chainId, amount: 0n, balance: 0n, totalSupply: 0n, ...(entity.logoURL ? { logoURL: entity.logoURL } : {}) };
}
