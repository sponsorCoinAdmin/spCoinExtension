/** The address every chain's native token (ETH on Ethereum, MATIC on Polygon ...) is known by. Compared without regard to case. */
export declare const NATIVE_TOKEN_ADDRESS = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE";
export declare const DEFAULTS_STORAGE_KEY = "merit.walletDefaults.v1";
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
export declare const DEFAULT_FIELDS: readonly ["network", "activeSpCoinAddress", "swapSellTokenContract", "swapBuyTokenContract", "activeAccount", "recipientAccount", "agentAccount"];
export type DefaultField = (typeof DEFAULT_FIELDS)[number];
export declare const DEFAULT_FIELD_LABELS: Record<DefaultField, string>;
export declare const isChainField: (field: DefaultField) => field is "activeSpCoinAddress" | "swapSellTokenContract" | "swapBuyTokenContract";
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
export declare const emptyDefaults: () => WalletDefaults;
export declare const sameAddress: (a?: string, b?: string) => boolean;
export declare function cleanEntity(value: unknown): DefaultEntity | undefined;
export declare function cleanNetwork(value: unknown): DefaultNetwork | undefined;
/** What was saved, or the empty defaults: anything unreadable or not shaped like defaults is dropped value by value, never trusted. */
export declare function parseDefaults(raw: string | null | undefined): WalletDefaults;
export declare const serializeDefaults: (defaults: WalletDefaults) => string;
/** The seven values as the pane shows them for a network. */
export declare function viewFor(defaults: WalletDefaults, chainId: number | undefined): DefaultsView;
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
/**
 * Fill the two defaults that are filled when nothing is saved: the sell token (the native token) and the buy token (the Active spCoin setting if the person set one, else the network's own active spCoin), and add the details a saved sell or buy token is missing when the same token is seen again.
 * Nothing else is ever filled: network, activeSpCoinAddress, activeAccount, recipientAccount and agentAccount stay empty until set. A value already there is never replaced. `chainId` is the network the page is on.
 * What is found goes through the same cleaning as a saved value (no script or inline images, no bad addresses). Returns the same object when nothing changed (so a caller can tell cheaply), and a new one when something was filled.
 */
export declare function populateDefaults(defaults: WalletDefaults, chainId: number | undefined, foundRaw: FoundDefaults): WalletDefaults;
/** One default set or cleared (undefined). A token field is kept for `chainId`; the other fields are the wallet's. Returns a new object. */
export declare function setDefault(defaults: WalletDefaults, chainId: number | undefined, field: DefaultField, value: DefaultEntity | DefaultNetwork | undefined): WalletDefaults;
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
export declare function tradeTokenFrom(entity: DefaultEntity | undefined, chainId: number | undefined): TradeToken | undefined;
