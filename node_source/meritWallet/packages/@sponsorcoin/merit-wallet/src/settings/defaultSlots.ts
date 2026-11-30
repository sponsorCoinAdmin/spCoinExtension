// File: settings/defaultSlots.ts
//
// 2026-11-29 (owner: the Settings section): which wallet list slot each default value opens, and the title of that list. Pure text, so it is checked in a test: every default has its own slot, and every slot has a title.
import type { DefaultField } from './walletDefaults';

/** The slot names are the engine's WalletListSelectionSlot members for the defaults. */
export type DefaultSlot = 'defaultsNetwork' | 'defaultsSpCoin' | 'defaultsSellToken' | 'defaultsBuyToken' | 'defaultsActiveAccount' | 'defaultsRecipient' | 'defaultsAgent';

export const SLOT_FOR_DEFAULT_FIELD: Record<DefaultField, DefaultSlot> = {
  network: 'defaultsNetwork',
  activeSpCoinAddress: 'defaultsSpCoin',
  swapSellTokenContract: 'defaultsSellToken',
  swapBuyTokenContract: 'defaultsBuyToken',
  activeAccount: 'defaultsActiveAccount',
  recipientAccount: 'defaultsRecipient',
  agentAccount: 'defaultsAgent',
};

/** The title bar of the list opened for each default. */
export const DEFAULTS_LIST_TITLES: Record<DefaultSlot, string> = {
  defaultsNetwork: 'Select Default Network',
  defaultsSpCoin: 'Select Default spCoin',
  defaultsSellToken: 'Select Default Sell Token',
  defaultsBuyToken: 'Select Default Buy Token',
  defaultsActiveAccount: 'Select Default Active Account',
  defaultsRecipient: 'Select Default Recipient Account',
  defaultsAgent: 'Select Default Agent Account',
};
