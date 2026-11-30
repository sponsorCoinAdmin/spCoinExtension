import type { DefaultField } from './walletDefaults';
/** The slot names are the engine's WalletListSelectionSlot members for the defaults. */
export type DefaultSlot = 'defaultsNetwork' | 'defaultsSpCoin' | 'defaultsSellToken' | 'defaultsBuyToken' | 'defaultsActiveAccount' | 'defaultsRecipient' | 'defaultsAgent';
export declare const SLOT_FOR_DEFAULT_FIELD: Record<DefaultField, DefaultSlot>;
/** The title bar of the list opened for each default. */
export declare const DEFAULTS_LIST_TITLES: Record<DefaultSlot, string>;
