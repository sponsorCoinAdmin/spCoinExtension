// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/MeritWallet.tsx
// 2026-10-08 — moved here, unchanged apart from its imports, from @sponsorcoin/spcoin-panels (docs/meritWalletNpmDesignToDo.txt, S1).
// Self-contained Merit Wallet component — 2026-09-14, per docs/design/
// extensionPlan.txt's "Direction changed" entry (one shared `MeritWallet`
// component instead of two independently-rebuilt wallets), simplified on
// direct request: "the extension should embed just MeritWallet.tsx" — not
// a bare shell requiring the caller to assemble header/account-row/tabs/
// panel-bodies itself via 3 injected slots (that earlier design, tried
// first, put real composition work back on every consumer).
//
// This component now composes its own header (WalletHeader +
// NetworkSelectDropDown), account row (WalletAccountHeader), tab title
// (PanelTitle), tab strip + active panel body (MenuTabHeaderBar +
// TradingStationPanel/SendTabPanel/SponsorshipPanel/
// ManageSponsorshipsPanel/WalletConfigPanel) internally, using this same
// package's own portable, inert placeholder versions of each — the exact
// composition sidepanel.ts used to hand-assemble itself. A consumer now
// just renders `<MeritWallet onClose={...} />` and gets the whole nested
// layout for free.
//
// No @/-aliased imports, no Tailwind (a component library shouldn't
// require every consumer to run a Tailwind pipeline — see
// WalletHeader.tsx's own header comment), so this has no dependency on
// any one app's ExchangeContext/panel-tree/styling pipeline. Every piece
// composed here is already independently portable — see each file's own
// doc comment (WalletHeader.tsx, WalletAccountHeader.tsx, PanelTitle.tsx,
// MenuTabHeaderBar.tsx, and the 5 tab-panel files).
//
// `'MERIT_WALLET'` itself is deliberately NOT gated inside
// this component — extensionPlan.txt's "Third slice" entry ruled that
// migration out (PasswordGateOrchestrator.tsx depends on it app-wide;
// migrating it wrong risks the password gate failing to force closed).
// Whether/when to render this component at all stays the host's call.

'use client';

import { armSecurityResume, registerRecoveryFileOpener, registerRecoveryPasskeyOpener, registerRecoveryQuestionsOpener, registerRecoveryOpener, registerPhraseFreeOpener, requestSecurityOpen, securityResumeActive } from './security/securityGate';
import { commitViaReceiver, loadStartupBundle, loadStartupPictures, getShownAccountType, subscribeShownAccountType } from '@sponsorcoin/spcoin-exchange-engine';
import WalletImage from './WalletImage';
import { AccountPicture } from './panels/AnonymousAvatar';
import { popupStyle, engineTagStyle, lockLogoStyle, fitImageStyle, walletFrameStyle, walletFrameCss, walletFrameClassName, debugBugStyle, scrollBoxStyle, passwordRecoveryStyle, configSectionStyle, startWalletTheme } from '@sponsorcoin/spcoin-common/styles';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MeritWalletType, configTitle } from './walletType';
import { requestDisplayStackReveal, PlatformCopyProvider, AccountRoleSourceContext, planSwapDirection, swapArrowAvailable } from '@sponsorcoin/spcoin-panels';
import { MouseScrollProvider, useWheelScroll } from './display/mouseScroll';
import { useWalletFrameScale, frameScaleControl, useTableDataScale, tableScaleControl, OwnDisplayScale, useMetaTableScale, metaTableScaleControl, usePanelSizeScale, panelSizeScaleControl, PANEL_SCALE_MIN, PANEL_SCALE_MAX, useMessagePanelsScale, messagePanelsScaleControl, MESSAGE_SCALE_MIN, MESSAGE_SCALE_MAX, useMouseScrollScale, mouseScrollScaleControl, TABLE_SCALE_MIN, TABLE_SCALE_MAX, META_SCALE_MIN, META_SCALE_MAX, FRAME_BASE_FACTOR } from './display/walletFrameScale';
import { usePeerStates, type PeerConnection } from './peer/peerConnection';
import { WALLET_SLUG_ID } from './wallet/walletSlugs';
import { getAddress, formatUnits } from 'viem';
import { addPageMapping, ACTIVE_LIST_PANEL_MODES, getActiveStackName, getStacksByName, useTopPanelEntryData, setEntryData, type PanelName } from '@sponsorcoin/spcoin-common/panels';
import { getEntryData } from '@sponsorcoin/spcoin-common/panels';
import { useWalletDefaults } from './settings/useWalletDefaults';
import WalletSettingsSection from './settings/WalletSettingsSection';
import { NATIVE_TOKEN_ADDRESS as DEFAULT_NATIVE_TOKEN_ADDRESS, viewFor as defaultsViewFor, tradeTokenFrom, type FoundDefaults } from './settings/walletDefaults';
import { SLOT_FOR_DEFAULT_FIELD, DEFAULTS_LIST_TITLES, type DefaultSlot } from './settings/defaultSlots';
import type { APP_TYPE } from '@sponsorcoin/spcoin-common';
import type { TokenContract } from '@sponsorcoin/spcoin-common/context';
import { TRADE_DIRECTION, FEED_TYPE } from '@sponsorcoin/spcoin-common/context';
import { ensureAbsoluteAssetURL } from './account/form/formHelpers';
import { useAppChainId, loadAccountRecord, registerAccountDetailOpener, registerPreOpenAction, setAccountStoreBaseUrl, engineTrace, plainSendStepStore, stepThroughApprovalStore, stepPanelContentStore, stepPanelTitleStore, useStepPanel, panelSystemsDump, displayStacksDump, visibilityLogDump, setPanelParms, clearPanelParms } from '@sponsorcoin/spcoin-exchange-engine';
import { StakeConfirmPopup, useWalletListed, amountGate, TableDataScaleProvider, MetaTableScaleProvider, PanelSizeScaleProvider, MessagePanelsScaleProvider } from '@sponsorcoin/spcoin-panels';
import { usePanelTree, usePanelVisible, useOpenActiveListPanel, useActiveListPanelChild, useRegisterListReceivers, useEnforcePanelAncestorVisibility, useAgentAccount, useActiveAccount, useSelectedAccount, buildSpCoinAccount, hydrateAccountFromAddress, useExchangeContext, useSellTokenContract, useBuyTokenContract, useSendTokenContract, useTradeTokenTabSync, useRepairMissingTradeTokens, useActiveListPanelParams, useUniBuyTokenContract, useEngineBuyTokenContract, useSlippage, useTradeDirection, useSellAmount, useBuyAmount, announceTargetEngine, useYieldDirectionToOtherTarget, activeListPanelStore, type WalletListSelectionSlot, panelTreeTrace, useDisplayStack, clampDisplay, isIntermediateDecimal, maxInputSz, TYPING_GRACE_MS } from '@sponsorcoin/spcoin-exchange-engine';
import { setRecipientSiteHandler, useRoleAccountMode, ImportNetwork, useHideTodoNetworks, useWalletMode, resolveWalletMode, type NetworkRowMenuItem, AssetSelectListPanel as AssetSelectListPanelHost, PanelGate, UniSelectPanelWithSwap, OneInchSelectPanel, setWalletAssetBaseUrl, useWalletListTitle, WalletConnectProvider, ConfigSlippagePanel, LoginHeader, WalletNetworkHeader, ManageSponsorshipsPanel, AgentHeaderPanel, PasswordPanel, type AssetListEntry, AccountListCard, type AccountListGroup, type AccountListRemoteSelection, SponsorStakingListPanel, AssetListSelectPanel, PanelTreePanel, WalletBalanceContext, useFetchedBalanceResult, fetchedBalanceText, type FetchBalance, NetworkListTable, type NetworkListEntry, WalletConfigPanel, type OpenTarget, type MeritWalletPasswordMode as ConfigPasswordMode, type MeritExtensionChannel, type SecurityParts, TokenLogo, AccountAvatar, WalletPasswordSettings } from '@sponsorcoin/spcoin-panels';
import type { Wallet } from './wallet/wallet';
import { domPlatform } from './platform/domPlatform';
import { meritDebug } from './debug/debugStore';
import { MeritPlatformContext, usePlatform, withPasskeyRoom, type MeritPlatform } from './platform/platform';
import { RefreshTreeProvider, ImageCacheContext } from './refresh/refreshReact';
import { createRefreshTree } from './refresh/refreshTree';
import { ALL_WALLET_DERIVATIONS, mergeWalletProps, useWalletDerivedProps, type WalletDerivation } from './wallet/walletProps';
import { useApproverAccounts } from './wallet/approverAccountsReact';
import { useApprovalMessagePanel } from './auth/useApprovalMessagePanel';
import { accountNoticeStore } from './auth/accountNoticeStore';
import { useAccountNoticeMessagePanel } from './auth/useAccountNoticeMessagePanel';
import { useChainInfo } from './panels/useChainInfo';
import type { ApproverHost } from './wallet/approverAccounts';
import { walletName, type AuthenticatorId } from './auth/authenticator';
import { STATUS } from '@sponsorcoin/spcoin-common/context';
import type { IconCacheStorage } from '@sponsorcoin/spcoin-feeds/shared';
import { STATIC_ASSET_ICON_URL } from '@sponsorcoin/spcoin-feeds/shared';
import { Ban, Eye, Pencil } from 'lucide-react';
import { addCustomNetwork, editNetwork, getNetworkConfiguration, setNetworkDisabled, subscribeCustomNetworks } from '@sponsorcoin/spcoin-feeds/networks';
import { createMeritWalletIconCaches, buildNetworkRows as selfFetchNetworkRows, fetchAccountGroups as selfFetchAccountGroups, buildTokenRows as selfFetchTokenRows, NetworkSelectDropDown, WalletAccountHeader, PanelTitle, MenuTabHeaderBar, type MenuTabKey, WalletRadioPanels, TradingStationPanel, SendTabPanel, MeritInfoPanelReal, type MeritWalletNetworkRow } from './panels';
import TokenPanel from './TokenPanel';
import { useEntryPreviewToken } from './useEntryPreviewToken';
import { TokenBuyPanel, TokenSellPanel, TokenBuySwapPanel, TokenSellSwapPanel, TokenSendPanel } from './TokenSlotPanels';
import ConnectedNetworkPanel from './ConnectedNetworkPanel';
// Panel visibility in this component goes through exactly one engine:
// @sponsorcoin/spcoin-exchange-engine's panelStore, read via PanelGate /
// usePanelVisible. The package's own separate store (panelState.ts) was
// deleted 2026-10-02 — see this package's index.ts header for why a
// second store let a tree toggle silently do nothing.
import ConnectedMessagePanel from './ConnectedMessagePanel';
import { PanelPopupHost, panelPopupStore } from './panelPopupStore';
import { useMeritApprovalMessagePanel, type ApprovalHost } from './approval/useMeritApprovalMessagePanel';
import { pendingApprovalMessageStore } from './approval/pendingApprovalMessageStore';
import { useAccountRoles } from './panels/useAccountRoles';
import ConnectedRewardsPanel, { type RewardsHost, type RewardsPanelExtras } from './rewards/ConnectedRewardsPanel';
import AddAccountFlow, { type AddAccountHost } from './account/AddAccountFlow';
import ConnectedSponsorPanel from './sponsor/ConnectedSponsorPanel';
import { ConnectedTradeButton, type TradeHost } from './trade/tradeHost';
import WalletSessionDialogs, { sessionConfigHandlers, type WalletSessionDialog } from './config/WalletSessionDialogs';
import type { WalletSessionHost } from './walletSessionHost';
import AccountDetailScreen, { type AccountDetailHost } from './account/AccountDetailScreen';
import WalletDetailScreen from './account/WalletDetailScreen';
import { resolveAccountSource } from './account/accountSource';
import type { spCoinAccount } from '@sponsorcoin/spcoin-common/context';
import RecoveryPhraseScreen from './RecoveryPhraseScreen';
import SecuritySetupScreen, { type SecuritySetupHost } from './SecuritySetupScreen';
import { ManageSecurityOptions, PasswordRows, SecuritySetupPage, type SecuritySetupKind } from './securitySetupParts';
import { derivePrfSecret } from './security/passkey';
import SecurityWarningScreen from './SecurityWarningScreen';
import UnlockSecondStep from './UnlockSecondStep';
import { setStakingListMode, useStakingListMode } from './sponsor/stakingListMode';
import { anySignInStep, requiredSignInSteps, type SignInOptions } from './security/signInOptions';
import WalletOnboardingPanel, { type WalletOnboardingPanelProps } from './WalletOnboardingPanel';
import PasswordRecoveryPanel from './PasswordRecoveryPanel';
import type { RecoveryMethodInput } from './vault/vaultCrypto';
import ConnectedSponsorStakingList, { type SponsorStakingHost } from './sponsor/ConnectedSponsorStakingList';
import { buildSendReceipt, toMessageAccount, type HostTransactionResult } from './receipt/transactionReceipts';
import { isNativePlaceholder } from './send/sendTransfer';
import { parseDecimalAmount } from './swap/parseDecimalAmount';
import { useTransactionReceipt } from './receipt/useTransactionReceipt';
import { ActiveAccountProfileContext } from './swap/activeAccountProfile';
import ConnectedAgentSelectDropDown from './AgentSelectDropDown';
import { useNativeToken, useFeedPrefetch, recentAccountsStore } from '@sponsorcoin/spcoin-exchange-engine';

// parseDecimalAmount (decimal text -> bigint, an empty box is 0) lives in ./swap/parseDecimalAmount.ts.
// 2026-09-21, Path A ("single source of truth") — the 5-tab strip's own
// real panel-tree ids, all confirmed members of RADIO_PANEL_GROUPS'
// MAIN_RADIO_OVERLAY_PANELS group (verified by reading panelGroups.ts
// directly, not assumed), so useEnforceRadioPanelGroups below already
// gives correct mutual-exclusivity for free — no hand-rolled reset
// needed the way the old local-state activeTab did.
const TAB_PANEL_IDS: Record<MenuTabKey, PanelName> = {
  SWAP: 'TRADING_STATION_PANEL',
  SEND: 'SEND_PANEL',
  SPONSOR: 'SPONSORSHIP_PANEL',
  REWARDS: 'MANAGE_SPONSORSHIPS_PANEL',
  CONFIG: 'WALLET_CONFIG_PANEL',
};
const TAB_KEY_BY_PANEL_ID: Partial<Record<PanelName, MenuTabKey>> = Object.fromEntries(
  (Object.entries(TAB_PANEL_IDS) as [MenuTabKey, PanelName][]).map(([tab, id]) => [id, tab]),
);

// 2026-10-08 (docs/meritWalletNpmDesignToDo.txt row 7): the radio-group table with its fallbacks and containers is radioPanelGroups.ts, the
// web app's version, shared with WalletOverlayHost. This file used to keep its own copy, which lacked the STAKED_SP_COIN_PANEL_MODES fallback.
// EMPTY_RADIO_PANEL_GROUPS is manageRadioPanels=false's no-op input (see that prop's doc comment on MeritWalletProps).
import type { AuthenticationType } from './auth/authenticationType';
import { PersistedTimeoutPicker } from './walletConfigPanelProps';
import { DebugBugButton, DebugConfigSection, useDebugRuntime } from './debug/DebugBug';
import { installRpcGate } from './platform/rpcGateDevice';
import { afterDelay, picturesStillLoading } from './platform/panelScroll';

// 2026-12-14 (name-keyed panel system): this component's panels register themselves once, at module level. The meta carries each panel's rules (parent, tab, overlay, stack).
addPageMapping('ASSET_SELECT_LIST_PANEL', { parent: 'WALLET_RADIO_PANELS', overlay: true, stackComponent: true, radioGroup: 'MAIN_RADIO_OVERLAY_PANELS' });
addPageMapping('ACCOUNT_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('ZERO_X_CONFIG_SLIPPAGE_PANEL', { parent: 'ZERO_X_BUY_SELECT_PANEL', nonIndexed: true });
addPageMapping('MESSAGE_PANEL', { parent: 'WALLET_RADIO_PANELS', overlay: true, stackComponent: true, radioGroup: 'MAIN_RADIO_OVERLAY_PANELS', entry: true });
addPageMapping('SELL_SELECT_PANEL', { parent: 'EXCHANGE_TRADING_PAIR', defaultVisible: true });
addPageMapping('SWAP_ARROW_BUTTON', { parent: 'EXCHANGE_TRADING_PAIR', defaultVisible: true });
addPageMapping('TOKEN_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('MENU_TAB_HEADER_BAR', { parent: 'MERIT_WALLET', defaultVisible: true });
addPageMapping('MERIT_WALLET', { defaultVisible: true, forceOnBoot: true });
addPageMapping('ACCOUNT_LOGO', { parent: 'ACCOUNT_PANEL', defaultVisible: true });
addPageMapping('ACCOUNT_META_DATA', { parent: 'ACCOUNT_PANEL', defaultVisible: true });
addPageMapping('TOKEN_LOGO', { parent: 'TOKEN_PANEL', defaultVisible: true });
addPageMapping('WALLET_NETWORK_HEADER', { parent: 'MERIT_WALLET', defaultVisible: true });
addPageMapping('SELL_TOKEN_SELECT_DROP_DOWN', { parent: 'SELL_SELECT_PANEL', defaultVisible: true });
addPageMapping('SPONSOR_STAKING_LIST', { parent: 'WALLET_RADIO_PANELS', overlay: true, stackComponent: true, radioGroup: 'MAIN_RADIO_OVERLAY_PANELS', entry: true });
addPageMapping('PANEL_TITLE', { parent: 'MERIT_WALLET', defaultVisible: true });
addPageMapping('ADD_WALLET_ACCOUNT', { parent: 'ACCOUNT_WALLET_LIST', stackComponent: true });
addPageMapping('IMPORT_A_WALLET', { parent: 'ADD_WALLET_ACCOUNT', stackComponent: true, radioGroup: 'ADD_WALLET_ACCOUNT_MODES' });
addPageMapping('IMPORT_AN_ACCOUNT', { parent: 'ADD_WALLET_ACCOUNT', stackComponent: true, radioGroup: 'ADD_WALLET_ACCOUNT_MODES' });
addPageMapping('MERIT_INFO_PANEL', { parent: 'WALLET_RADIO_PANELS', overlay: true, stackComponent: true, radioGroup: 'MAIN_RADIO_OVERLAY_PANELS', entry: true });
addPageMapping('CREATE_ACCOUNT', { parent: 'ADD_WALLET_ACCOUNT', stackComponent: true, radioGroup: 'ADD_WALLET_ACCOUNT_MODES' });
addPageMapping('PASSWORD_PANEL', { parent: 'WALLET_RADIO_PANELS', overlay: true, stackComponent: true, radioGroup: 'MAIN_RADIO_OVERLAY_PANELS', entry: true });
addPageMapping('AGENT_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('SPONSOR_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('STAKED_RECIPIENT_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('RECIPIENT_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('ASSET_RADIO_PANELS', { parent: 'WALLET_RADIO_PANELS', overlay: true, stackComponent: true, radioGroup: 'MAIN_RADIO_OVERLAY_PANELS' });
addPageMapping('AGENT_LOGO', { parent: 'AGENT_PANEL', defaultVisible: true });
addPageMapping('AGENT_META_DATA', { parent: 'AGENT_PANEL', defaultVisible: true });
addPageMapping('SPONSOR_LOGO', { parent: 'SPONSOR_PANEL', defaultVisible: true });
addPageMapping('SPONSOR_META_DATA', { parent: 'SPONSOR_PANEL', defaultVisible: true });
addPageMapping('RECIPIENT_LOGO', { parent: 'RECIPIENT_PANEL', defaultVisible: true });
addPageMapping('RECIPIENT_META_DATA', { parent: 'RECIPIENT_PANEL', defaultVisible: true });
addPageMapping('TOKEN_BUY_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('TOKEN_BUY_LOGO', { parent: 'TOKEN_BUY_PANEL', defaultVisible: true });
addPageMapping('TOKEN_BUY_META_DATA', { parent: 'TOKEN_BUY_PANEL', defaultVisible: true });
addPageMapping('TOKEN_SELL_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('TOKEN_SELL_LOGO', { parent: 'TOKEN_SELL_PANEL', defaultVisible: true });
addPageMapping('TOKEN_SELL_META_DATA', { parent: 'TOKEN_SELL_PANEL', defaultVisible: true });
addPageMapping('TOKEN_BUY_SWAP_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('TOKEN_BUY_SWAP_LOGO', { parent: 'TOKEN_BUY_SWAP_PANEL', defaultVisible: true });
addPageMapping('TOKEN_BUY_SWAP_META_DATA', { parent: 'TOKEN_BUY_SWAP_PANEL', defaultVisible: true });
addPageMapping('TOKEN_SELL_SWAP_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('TOKEN_SELL_SWAP_LOGO', { parent: 'TOKEN_SELL_SWAP_PANEL', defaultVisible: true });
addPageMapping('TOKEN_SELL_SWAP_META_DATA', { parent: 'TOKEN_SELL_SWAP_PANEL', defaultVisible: true });
addPageMapping('TOKEN_SEND_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('TOKEN_SEND_LOGO', { parent: 'TOKEN_SEND_PANEL', defaultVisible: true });
addPageMapping('TOKEN_SEND_META_DATA', { parent: 'TOKEN_SEND_PANEL', defaultVisible: true });
addPageMapping('PANEL_TREE_PANEL', { parent: 'WALLET_RADIO_PANELS', overlay: true, stackComponent: true, radioGroup: 'MAIN_RADIO_OVERLAY_PANELS', entry: true });
addPageMapping('WALLET_PANEL', { parent: 'ASSET_RADIO_PANELS', stackComponent: true, radioGroup: 'ASSET_RADIO_PANELS', entry: true });
addPageMapping('WALLET_LOGO', { parent: 'WALLET_PANEL', defaultVisible: true });
addPageMapping('WALLET_META_DATA', { parent: 'WALLET_PANEL', defaultVisible: true });
addPageMapping('WALLET_LIST_SELECT_PANEL', { parent: 'ACCOUNT_WALLET_LIST', stackComponent: true, radioGroup: 'ADD_WALLET_ACCOUNT_MODES' });
addPageMapping('VALIDATE_REMOTE_CONNECT', { parent: 'WALLET_RADIO_PANELS', overlay: true, stackComponent: true, radioGroup: 'MAIN_RADIO_OVERLAY_PANELS', entry: true });
addPageMapping('IMPORT_WALLET', { parent: 'ADD_WALLET_ACCOUNT', stackComponent: true, radioGroup: 'ADD_WALLET_ACCOUNT_MODES' });
addPageMapping('IMPORT_NETWORK', { parent: 'NETWORK_LIST', stackComponent: true });
addPageMapping('SECURITY_PASSKEY_PANEL', { parent: 'WALLET_CONFIG_PANEL', stackComponent: true, persist: 'resetOnBoot', entry: true });
addPageMapping('SECURITY_AUTHENTICATOR_PANEL', { parent: 'WALLET_CONFIG_PANEL', stackComponent: true, persist: 'resetOnBoot', entry: true });
addPageMapping('PASSWORD_SETTINGS', { parent: 'WALLET_CONFIG_PANEL', stackComponent: true, persist: 'resetOnBoot', entry: true });
addPageMapping('RECOVERY_SETTINGS', { parent: 'WALLET_CONFIG_PANEL', stackComponent: true, persist: 'resetOnBoot', entry: true });
addPageMapping('RECOVERY_CODE_SETTINGS', { parent: 'WALLET_CONFIG_PANEL', stackComponent: true, persist: 'resetOnBoot', entry: true });
addPageMapping('RECOVERY_FILE_SETTINGS', { parent: 'WALLET_CONFIG_PANEL', stackComponent: true, persist: 'resetOnBoot', entry: true });
addPageMapping('RECOVERY_PASSKEY_SETTINGS', { parent: 'WALLET_CONFIG_PANEL', stackComponent: true, persist: 'resetOnBoot', entry: true });
addPageMapping('RECOVERY_QUESTIONS_SETTINGS', { parent: 'WALLET_CONFIG_PANEL', stackComponent: true, persist: 'resetOnBoot', entry: true });


// 2026-12-06: from the first request on, every JSON-RPC call is paced and retried by the gate (see chain/rpcGate.ts)
installRpcGate();

// 2026-09-15, on request ("the Token/Account/NetworkSelectListDropdown
// chevrons [need] to be linked to the required panels") — which
// ACTIVE_LIST_PANEL_MODES-equivalent list (if any) is currently overlaying
// the active tab's own body. 'account' added once AccountListCard.tsx
// (ACCOUNT_WALLET_LIST's own distinct layout) was built; 'network'
// added once NetworkListTable.tsx (NETWORK_LIST's own distinct layout) was
// built. 'sponsorPayToken'/'sponsorRecipient' added same day, on direct
// correction ("you did not do the sponsor tab") — SponsorshipPanel.tsx has
// the exact same pay-token/recipient pill pair Swap/Send already had wired,
// just missed in the first pass over all five tabs.
type ActiveListMode = WalletListSelectionSlot | null;

// 2026-09-21, Path A — which real id each ActiveListMode value opens.
// Several modes share one list TYPE (sellToken/buyToken/sendToken/
// sponsorPayToken all open the same token list) — distinguishing WHICH
// trade slot a list fills has no panel-tree equivalent and correctly
// is stored with the active-list params by the exchange engine and read by
// `commitSelection`
// below) — same separation the real web app's own TokenSelectDropDown
// already uses between panel visibility and which ExchangeContext field
// a pick writes into.
//
// 2026-09-30, real bug fix (live report, with a trace log — picking a
// token from the ZERO_X "You Receive" dropdown returned to a "Select a
// Token" overlay instead of the Trading Station tab, with the pick
// landing in the wrong panel). Root cause: these used to point at the
// real app's SHARED ids (TOKEN_LIST,
// ACCOUNT_RECIPIENT_LIST, ACCOUNT_WALLET_LIST, NETWORK_LIST)
// — the exact ids the real web app's own ActiveListPanel.tsx/
// PanelListSelectWrapper.tsx are built on. On any page where both Merit
// Wallet and the real app's own exchange UI are mounted at once (e.g. the
// /Test page), opening one of these from Merit Wallet ALSO activated the
// real app's generic picker, and the two independently reacted to the
// same flags with their own, conflicting close/restore logic — a real
// trace showed the real app's own `PanelListSelectWrapper:handleCommit`
// firing for a click made inside Merit Wallet's own floating window.
// Switched to Merit Wallet's own private ids (spCoinDisplay.ts,
// MERIT_WALLET_*_LIST_OVERLAY — see that enum's own doc comment), one per
// real list TYPE this map opens, so Merit Wallet can never again collide
// with the real app's shared picker. This map's job is unchanged: picking
// a row still writes back through `commitSelection`'s `slot` (captured
// from `activeListMode` before closing) into whichever caller opened the
// list — sellToken/buyToken write the real ExchangeContext token
// contracts, every other slot writes this component's own `selections`
// state keyed by slot. Only WHICH FLAG marks "a list is open" changed.
//
// 2026-09-22, real fix (live report, with a real-web-app screenshot
// comparison) — sendRecipient was wrongly sharing sponsorRecipient's own
// list id, an assumption never checked against the real app: the real
// web app's own Send recipient picker opens the full "browse all known
// accounts" directory, a different, wider list than Sponsor's own
// recipient picker. Preserved here as two distinct private ids
// (MERIT_WALLET_SEND_RECIPIENT_LIST_OVERLAY vs.
// MERIT_WALLET_SPONSOR_RECIPIENT_LIST_OVERLAY) for the same reason.
// Both since retired (2026-10-23, docs/re-architect_WIP/meritFixes.txt §13-14) — neither
// name exists in the enum anymore; sendRecipient now opens the recipient list
// (ACCOUNT_RECIPIENT_LIST, 2026-12-22), sponsorRecipient's own mode was removed
// earlier still (2026-10-11) when the Sponsor tab moved onto
// ACCOUNT_RECIPIENT_LIST directly.
// 2026-10-03 — token/account feeds return lowercase addresses, while the web
// app shows EIP-55 checksummed ones (0xEe…EEeE vs 0xee…eeee for the very same
// token). Normalize once, where a pick is committed, so every slot displays the
// same form in both apps. Non-address strings (e.g. "NetworkId : 1") pass through.
function toChecksumAddress(address?: string): string | undefined {
  if (!address) return address;
  try {
    return getAddress(address);
  } catch {
    return address;
  }
}

// 2026-10-22/23, owner investigation (docs/re-architect_WIP/meritFixes.txt) — attempted
// switching all six modes to the real shared ids at once; found Merit
// Wallet already mounts AssetSelectListPanel internally (sharedListHost)
// for the Sponsor tab's own shared-id pickers, and its render-priority
// chain picks sharedListHost over this component's own listOverlay
// whenever ASSET_SELECT_LIST_PANEL is visible — so switching these modes
// to real, properly-nested ids without also unifying the two renderers
// would blank Merit's own network/account/token screens, not just risk a
// cross-page collision. Reverted, then redone one mode at a time instead,
// each verified live before the next: sellToken/buyToken/sendToken first
// (TOKEN_LIST, see paramsForMode's own doc comment below for the
// mechanism and the stale-closure bug found along the way), confirmed
// live; then this round, sendRecipient/account/network, completing the
// set — all six now open through openActiveListPanel (see setActiveList
// below), not a bare openPanel(). account/network additionally needed
// AssetSelectListPanel to gain a host-rendered branch (renderAccountManagement/
// renderNetworkList below) since, unlike the other four, nothing in
// AssetSelectListPanel renders ACCOUNT_WALLET_LIST/NETWORK_LIST through
// PanelListSelectWrapper — those need the host's own wallet/network data,
// not a generic feed.
// 2026-12-22 (owner): the Send recipient's picture knows whether the chosen account is a recipient, an agent or a sponsor (from its saved roles), so a click opens the right account detail; with no saved role it stays a recipient
// 2026-12-31 (owner: BIDEN's pill showed the Recipient picture and opened as Sponsor, blank): the folder the pill's picture comes from IS its type, the one source for the picture, the hover and what a click opens
const roleOfPicture = (src?: string | null): 'sponsor' | 'recipient' | 'agent' | undefined => /\/accounts\/(sponsor|recipient|agent)s\//i.exec(String(src ?? ''))?.[1]?.toLowerCase() as 'sponsor' | 'recipient' | 'agent' | undefined;
function RoleRecipientAvatar(props: React.ComponentProps<typeof AccountAvatar>) {
  const roleMode = useRoleAccountMode(props.address, 'RECIPIENT_ACCOUNT');
  // 2026-12-24 (owner: the hover must name the type the account was picked as: SPONSOR / RECIPIENT / AGENT ACCOUNT): the type chosen in the picker is kept per address (the Recents record); it wins over the saved roles, which stay the fallback
  React.useSyncExternalStore(recentAccountsStore.subscribe, recentAccountsStore.getSnapshot, recentAccountsStore.getSnapshot);
  // 2026-12-25 (owner: one place for the type of every account): the type saved WITH the Send recipient wins; the Recents record is the fallback for one saved before that
  const savedType = useExchangeContext().exchangeContext?.apiCoreSyncedMembers?.accounts?.sendRecipientAddress?.pickedAs;
  const picked = roleOfPicture(props.logoURL) ?? savedType ?? (props.address ? recentAccountsStore.getType('sendRecipient', props.address) : undefined);
  const mode = picked === 'sponsor' ? 'SPONSOR_ACCOUNT' : picked === 'agent' ? 'AGENT_ACCOUNT' : picked === 'recipient' ? 'RECIPIENT_ACCOUNT' : roleMode;
  return React.createElement(AccountAvatar, { ...props, mode });
}
const LIST_PANEL_ID_FOR_MODE: Record<Exclude<ActiveListMode, null>, PanelName> = {
  sellToken: 'TOKEN_LIST',
  buyToken: 'TOKEN_LIST',
  sendToken: 'TOKEN_LIST',
  // 2026-12-22 (owner): no list of their own: the recipient list, opened with their own ownerId, shows the source dropdown (Recents / Wallets / Recipients / Agents)
  sendRecipient: 'ACCOUNT_LIST',
  // the Rewards tab's account dropdown picks from the same sources as the Send recipient
  rewardsAccount: 'ACCOUNT_RECIPIENT_LIST',
  account: 'ACCOUNT_WALLET_LIST',
  network: 'NETWORK_LIST',
  // 2026-11-29 (owner: the Settings section): each default opens the shared list of its own kind
  defaultsNetwork: 'NETWORK_LIST',
  defaultsSpCoin: 'TOKEN_LIST',
  defaultsSellToken: 'TOKEN_LIST',
  defaultsBuyToken: 'TOKEN_LIST',
  defaultsActiveAccount: 'ACCOUNT_WALLET_LIST',
  defaultsRecipient: 'ACCOUNT_RECIPIENT_LIST',
  defaultsAgent: 'ACCOUNT_AGENT_LIST',
};

// Sample groups for AccountListCard.tsx (ACCOUNT_WALLET_LIST) — same
// "Doggie | Hot Dog" example already used elsewhere in this file's own
// sample data. No row is flagged isActive: the header must read "Select Account" until a real account is chosen, never a sample address.
const SAMPLE_ACCOUNT_GROUPS: AccountListGroup[] = [
  {
    id: 'hardhat',
    label: 'Merit Wallet',
    isActiveSource: true,
    accounts: [
      { id: '0xf3', symbol: 'Doggie', name: 'Hot Dog', address: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266' },
      { id: '0x709', symbol: 'HH_BASE_1', name: 'HH 1', address: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8' },
      { id: '0x3c4', symbol: 'HH_BASE_2', name: 'HH 2', address: '0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc' },
    ],
  },
  {
    id: 'metamask',
    label: 'MetaMask',
    isActiveSource: false,
    connectLabel: 'Connect',
    accounts: [],
  },
];

// Sample rows for NetworkListTable.tsx (NETWORK_LIST) — one active mainnet
// (Ethereum) plus two more, matching networks.tsx's own "active pinned
// first" convention.
const SAMPLE_NETWORK_ROWS: NetworkListEntry[] = [
  { id: 'eth-mainnet', symbol: 'ETH', name: 'Ethereum', address: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE', isActive: true },
  { id: 'polygon', symbol: 'MATIC', name: 'Polygon', address: '0x00000000000000000000000000000000001010' },
  { id: 'hardhat', symbol: 'HH', name: 'Hardhat', address: '0x0000000000000000000000000000000000539b' },
];

export type { MeritWalletNetworkRow };

/** The account detail host of a wallet whose host injects none: every account is shown, none can be edited here. */
const READ_ONLY_ACCOUNT_DETAIL_HOST: AccountDetailHost = {
  form: {
    signerLabel: 'This wallet',
    processLogo: async (file) => file,
    // the account's saved image, the same one the lists and the approval screen show
    resolveAvatar: async (address) => {
      const url = String(((await loadAccountRecord(address).catch(() => undefined)) as { logoURL?: unknown } | undefined)?.logoURL ?? '');
      return url ? ensureAbsoluteAssetURL(url) : undefined;
    },
    signIn: async () => { throw new Error('This wallet cannot edit accounts here.'); },
  },
  connected: false,
  canEdit: () => false,
};

export interface MeritWalletProps {
  /** 2026-11-24 (owner): which type of Merit Wallet this is (EXT, WEB_APP, WEB, ANDROID, IPHONE). Shown in the Config title; never branched on. */
  walletType?: MeritWalletType;
  /** Docked (full-height, square corners, no right border — a split-pane
   *  layout) vs. floating/dialog (rounded corners, capped height). Default
   *  false. */
  docked?: boolean;
  /** Drops the web app's 380px cap in favor of a plain 100% width — for a
   *  consumer (like a Chrome side panel) that's already narrow and
   *  user-resizable rather than floating inside a wider page. Default
   *  false. */
  fullWidth?: boolean;
  /** Forwarded to the header's close (X) button. Required — every real
   *  consumer needs a way to close this. */
  onClose: () => void;
  /** Forwarded to WalletHeader's own titleBadgeSrc — override for a
   *  consumer whose default asset path won't resolve (see
   *  WalletHeader.tsx's own doc comment on why the extension needs this). */
  titleBadgeSrc?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** 2026-11-20 (owner: "can the phone's back button do the same as the app's back button?"): tells the host whether Back has somewhere to go, and hands it the same action the header's arrow runs. Called when that changes. A browser host ties the phone's back button to it. */
  onNavigationChange?: (state: { canGoBack: boolean; /** how many Back presses lead home (0 at home) */ depth: number; goBack: () => void }) => void;
  /** 2026-11-20: when the wallet opens with an empty screen stack, put the visible tab on it (the stack rule is "the visible tab is on the stack before anything opens"), so Back from a list returns to that tab and not to the About screen. Off by default: the web app and the extension keep their own start-up. */
  seedTabOnStack?: boolean;
  /** Forwarded to WalletHeader's own appType — the real source of truth
   *  for which close icon renders (see that file's own doc comment).
   *  Omit for the default X, correct for the web app and any not-yet-wired
   *  future platform. */
  appType?: APP_TYPE;
  /** Forwarded to WalletHeader's own wwwIconSrc — only meaningful when
   *  `appType === APP_TYPE.EXTENSION`, since only that caller can resolve
   *  the real chrome.runtime.getURL(...) asset path. */
  wwwIconSrc?: string;
  /** Forwarded to WalletHeader's own closeIconSrc — an explicit manual
   *  override, still supported, that takes priority over the
   *  `appType`-driven choice above. See that file's own doc comment. */
  closeIconSrc?: string;
  /** Forwarded to every AssetListRow's own infoIconSrc (see that file's
   *  doc comment) — same "extension bundles its own copy, passes
   *  chrome.runtime.getURL(...)" reasoning as titleBadgeSrc/closeIconSrc
   *  above. Omit to use AssetListRow's own default (the web app's hosted
   *  path), correct when this component is embedded directly in that app. */
  infoIconSrc?: string;
  // 2026-09-14, on request ("persist the merit wallet") — which tab and
  // menu-open state to start on, plus a notification every time either
  // changes. This component still owns the live state itself (a plain
  // useState seeded from these, not a fully controlled prop) — same
  // "uncontrolled, seeded + notified" shape as the rest of this file's own
  // optional callback props (onRefresh, onClose), not a new pattern. A
  // consumer that wants this to survive a remount (spCoinExtension's
  // sidepanel.ts, whose whole page — and this component with it — is torn
  // down every time the Chrome side panel closes, unlike a normal SPA
  // route change) reads its own persisted store for the initial values and
  // writes it again on each callback; this component has no opinion on
  // where or whether that persistence happens.
  initialActiveTab?: MenuTabKey;
  onActiveTabChange?: (tab: MenuTabKey) => void;
  initialMenuOpen?: boolean;
  onMenuOpenChange?: (open: boolean) => void;
  // Same "uncontrolled, seeded + notified" shape as initialActiveTab/
  // initialMenuOpen just above — NOT a plain pass-through prop (an earlier
  // pass here got this wrong: a raw `openTarget` prop with no internal
  // state means clicking Local/Prod fires onOpenTargetChange but nothing
  // ever re-renders WalletConfigPanel with the new value, since the
  // consumer's own render call that supplied `openTarget` never re-runs on
  // this component's account — the radio would silently stay on the old
  // selection until the whole page next remounted). initialOpenTarget seeds
  // real internal state instead, exactly like activeTab/menuOpen.
  initialOpenTarget?: OpenTarget;
  onOpenTargetChange?: (target: OpenTarget) => void;
  // Real-data injection points, added 2026-09-16 so a consumer with a real
  // feed (spCoinExtension via @sponsorcoin/spcoin-feeds) can replace this
  // component's own hardcoded SAMPLE_NETWORK_ROWS/SAMPLE_ACCOUNT_GROUPS.
  // Omit either (or both) to keep today's placeholder behavior unchanged.
  // 2026-09-29 update: this component now DOES depend on
  // @sponsorcoin/spcoin-feeds directly (see the self-fetch props below) —
  // these explicit props still take priority over self-fetching either way,
  // so a caller that already has its own real feed (spCoinExtension) is
  // completely unaffected by that; only a caller supplying neither this
  // prop nor chainId still gets the original placeholder-sample behavior.
  networkRows?: MeritWalletNetworkRow[];
  accountGroups?: AccountListGroup[];
  // 2026-09-16, on request ("find the icons like the web page finds them
  // and put them in the list like TokenListDropDown and AccountListDropDown")
  // — the shared "TOKEN META" list (TOKEN_LIST) had no equivalent
  // real-data injection point at all yet (unlike networkRows/accountGroups
  // above); a consumer with a real token feed (@sponsorcoin/spcoin-feeds/
  // tokens) passes rows here, each optionally carrying `iconSrc` (see
  // AssetListRow.tsx's own doc comment) for a real logo. Omit to keep
  // today's SAMPLE_TOKEN_ROWS placeholder unchanged. REMOTE_ACCOUNT_AGENT_
  // LIST/ACCOUNT_RECIPIENT_LIST need no separate prop — they now
  // reuse accountGroups' own accounts (see effectiveAccountGroups below),
  // which already carry real icons once a caller supplies real accountGroups.
  tokenRows?: AssetListEntry[];
  // 2026-10-23 — recipientRows removed: its only purpose was seeding
  // Merit's own sendRecipient list rendering (FEED_TYPE.REMOTE_RECIPIENT_
  // ACCOUNTS), already replaced by the shared package's own
  // PanelListSelectWrapper recipient list (docs/
  // meritFixes.txt §12) — nothing in this file reads a resolved recipient
  // list anymore.
  /** 2026-10-09 -- turns the Rewards tab live (Trading / Staked / Pending with estimate and claim, Auto Refresh), the same card and data hook the web app runs. Omit for the static table. */
  rewardsHost?: RewardsHost;
  /** What the host adds around the Rewards card: a shared Auto Refresh store, the Deposit Account row's starting address, a refresh registration hook and a trace sink (all data or functions). */
  rewardsExtras?: RewardsPanelExtras;
  /**
   * 2026-10-09 -- turns the Sponsored Recipient Accounts list (opened from Rewards > Unstake) live, with Un-Stake: the web app's card and confirm popup over the host's
   * chain reads and one send-an-unstake-transaction function. 
   */
  stakingHost?: SponsorStakingHost;
  /** The host's real active account. When provided (even as ''), it alone decides which row is active: '' means none, so the header reads "Select Account". Omit to keep each row's own isActive flag (the extension's own feed). */
  activeAccountAddress?: string;
  /** 2026-10-13: the active account's profile as the host knows it (any wallet's account, not only the keystore's). The header's account pill shows it when no listed row is the active one (a MetaMask account is not in the keystore list). */
  activeAccountName?: string;
  activeAccountSymbol?: string;
  activeAccountLogoURL?: string;
  // 2026-09-29 — self-fetch opt-in. Supplying chainId is the real signal
  // "please fetch real data yourself" (via @sponsorcoin/spcoin-feeds,
  // generalized from spCoinExtension's own already-proven fetch logic —
  // see meritWalletDataFetch.ts's own doc comment): whichever of
  // networkRows/accountGroups/tokenRows above the caller did
  // NOT also supply explicitly gets self-fetched instead of falling back to
  // SAMPLE_*. Omit chainId entirely and nothing here changes — same
  // placeholder-or-explicit-prop behavior as before this existed. A caller
  // that already supplies all four explicitly (spCoinExtension today) needs
  // neither chainId nor baseUrl — explicit props always win regardless.
  chainId?: number;
  // Same convention as fetchJson.ts's own FetchJsonConfig.baseUrl — '' by
  // default (same-origin, the web app's own case). Only meaningful together
  // with chainId; ignored otherwise.
  baseUrl?: string;
  // Where self-fetched icons get cached — defaults to a safe, zero-config
  // in-memory fallback (createInMemoryIconCacheStorage) if omitted. A
  // caller wanting real persistence across sessions passes
  // createLocalStorageIconCacheStorage() (or, for an extension, its own
  // chrome.storage.local-backed adapter) from @sponsorcoin/spcoin-feeds/
  // shared. Ignored when chainId is omitted (nothing to cache).
  storage?: IconCacheStorage;
  // 2026-09-29 — self-fetch has no way to know "the caller wants fresh
  // data now" on its own (it only runs once per chainId/baseUrl change,
  // by design — see that effect's own doc comment). refreshToken is that
  // signal: bump it (e.g. ++value) from the SAME onRefresh handler that
  // already exists below, and self-fetch re-runs with forceRefresh:true
  // for whichever of the 4 row lists it owns (an explicit prop is still
  // never touched, refresh or not — same "explicit prop always wins"
  // rule as everywhere else). Omit entirely if the caller never refreshes
  // self-fetched data specifically (e.g. it only supplies explicit props,
  // or has nothing self-fetched to refresh) — self-fetch still runs once
  // on mount either way.
  refreshToken?: number;
  // 2026-09-16, on live report ("assetSelectDropDown is supposed to...
  // return the address back to the caller... works in the web page, but
  // not in the extension") — root cause: onSelect on every list row (see
  // closeListOverlay's own doc comment below) only ever closed the
  // overlay, it never told the caller WHICH row was picked. That was an
  // honest limitation while accountGroups/networkRows were both hardcoded
  // SAMPLE_* data with no real "become active" concept behind them — once
  // a consumer supplies real accountGroups/networkRows (spCoinExtension
  // via @sponsorcoin/spcoin-feeds), there IS something real to commit a
  // pick into, this component just never grew the callback to do it. The
  // real app's own (non-portable) MeritWallet.tsx never hit this because
  // its own AssetSelectDropDown/ActiveListPanel wiring goes straight
  // through ExchangeContext, not through this package at all. Omit either
  // to keep today's inert (close-only) behavior.
  /** A row of the account list was chosen. `groupId` is the approver's group the row sits in (the wallet's backend id) when the list is the per-approver list. */
  onAccountRowSelect?: (accountId: string, groupId?: string) => void | boolean | Promise<boolean | void>;
  onNetworkRowSelect?: (networkId: string) => void;
  // 2026-09-16, on request ("when the avatar.png is selected we should get
  // ACCOUNT_PANEL with the address sent as a parameter to open the
  // avatar.png and the info.json to populate the tables") — fired when
  // WalletAccountHeader's own avatar icon is clicked (distinct from the
  // rest of the row, which still opens the account LIST via
  // onAccountRowSelect above — same icon-vs-row split NetworkSelectDropDown
  // already has). The caller's job to actually fetch avatar/info.json for
  // this address and pass the result back via `accountDetail` below — this
  // component has no feed dependency of its own, same boundary every other
  // real-data prop here draws.
  onAccountIconClick?: (address: string) => void;
  /** 2026-10-08 (table row 21): the "Add a Wallet/Account" button at the foot of the account list. Omit it and the list shows the button inert, as before. */
  onAddAccount?: () => void;
  /** Data to render in the account-details overlay once
   *  onAccountIconClick's caller has resolved it. `address` gates which
   *  click this answers — this component shows a loading state for any
   *  address that doesn't (yet) match the one currently being viewed,
   *  rather than briefly flashing a stale previous account's details. */
  accountDetail?: {
    address: string;
    avatarSrc?: string;
    name?: string;
    symbol?: string;
    email?: string;
    website?: string;
    description?: string;
  } | null;
  /**
   * 2026-10-09 -- lets the user edit the public profile of the wallet's own accounts from Account Details (name, symbol, email, website, description, avatar), the web
   * app's account editor over the host's signer. Omit and Account Details stays read-only.
   */
  /** docs/re-architect_WIP/meritMigration.txt row 14: the account detail screen (avatar, profile table, Private Key row) over this host's data and functions. */
  accountDetailHost?: AccountDetailHost;
  /** 2026-10-10 (docs/design/accountAuthDesign.txt section 17 item 2): what the shared Add a Wallet/Account flow does for this host. When given, the list's button opens the shared flow; otherwise onAddAccount is called as before. */
  addAccountHost?: AddAccountHost;
  /** 2026-10-31 (owner design): the account list was opened BY A REMOTE (a site asking the wallet to connect). The list opens by itself, titled "Remote <caller> Account Selector", every row has a Connect / Connected button and the footer is Done / Cancel. */
  remoteSelection?: AccountListRemoteSelection;
  /** 2026-11-03 (owner request): a request the person must answer (connect this site, sign, send) is VALIDATE_REMOTE_CONNECT, a page inside the wallet's own chrome (header, title bar, tabs). The host supplies the page and what its back arrow does (refuse); the component opens and closes the panel with it. */
  approvalPage?: { title: string; element: React.ReactNode; onCancel: () => void };
  // 2026-09-16, on request ("do the same for the info.png in the lists")
  // — every AssetListRow already had a real, unwired `onInfoClick` (see
  // that file's own doc comment); this is the same icon-click-opens-a-
  // detail-view mechanism as onAccountIconClick/accountDetail above,
  // applied to every list row's own (i) info button instead of just the
  // header avatar. Account-shaped rows (Active Account Selection/Select
  // Recipient/Select Agent) reuse onAccountIconClick/accountDetail
  // unchanged, since they're the same entity shape.
  // 2026-10-23 — onTokenIconClick (the token-row equivalent) removed:
  // its only caller was Merit's own "Select a Token" list rendering,
  // which this same date's redesign (docs/re-architect_WIP/meritFixes.txt §11) replaced
  // with the shared package's generic PanelListSelectWrapper — nothing
  // calls this anymore.
  // 2026-10-26 — `tokenDetail` itself removed too: TOKEN_PANEL's own
  // overlay now renders TokenPanel.tsx (the package's panel-tree-aware
  // screen, reading TOKEN_META_DATA/TOKEN_LOGO visibility directly the way
  // AccountDetailScreen reads its own ACCOUNT_LOGO/ACCOUNT_META_DATA pair —
  // see tokenDetailOverlay's own doc comment), which has no such override
  // prop and hydrates itself. No host (web app or extension) ever actually
  // supplied this, confirmed by direct search.
  // 2026-09-16, same request, network list's own equivalent — but unlike
  // onAccountIconClick above, this does NOT fire from
  // Select Network's own list rows (2026-09-17, on live report: a list
  // row's icon commits that row, same as every other list in this file —
  // see the network row mapping's own doc comment below for why the
  // original "icon opens details" wiring there was wrong). It fires only
  // from the WALLET_NETWORK_HEADER trigger pill's own icon, once a network
  // is already active — same "preview the currently selected entity" role
  // that trigger pill's icon plays for accounts/tokens. Fires purely as a
  // notification either way — the row it targets already carries
  // everything NetworkDetailPanel shows (networkRows is fully in-memory, no
  // per-network fetch exists), so this component renders straight from
  // that row itself rather than waiting on a caller round-trip. Omit if the
  // caller has no use for the click.
  onNetworkIconClick?: (networkId: string) => void;
  // 2026-09-22, Phase B.2 Stage 4 follow-up ("build the extension-side
  // signer wrapper... do it" — real trade-execution UI) — the SEND tab's
  // amount field, same "controlled prop, caller owns the real state" shape
  // ConfigSlippagePanel.tsx's bps/onBpsChange already established: this
  // component has no ExchangeContext/signing access of its own, so it
  // can't own the value itself. `selections.sendToken`/`selections.
  // sendRecipient` (this file's own internal picker state, unchanged)
  // already resolve real addresses — passed as arguments to onSendSubmit
  // below rather than exposed as a separate prop, since nothing outside
  // this component needs them except at the moment of submit.
  sendAmount?: string;
  onSendAmountChange?: (value: string) => void;
  /** True while a real send is in flight — passed straight to SendTabPanel's submitLabel/disabled state. */
  sendBusy?: boolean;
  /**
   * Fires on the SEND tab's submit click. `tokenAddress` is present for an
   * ERC20 send (omitted for native); `decimals` is the picked token's real
   * decimals (resolved from the token-list row, Stage 32's follow-up), the
   * correct amount-to-wei source this component's own PickedEntry now carries
   * — a caller wiring ERC20 sends should pass both through to its wei parser.
   */
   /** May return the outcome (hash + receipt, or a failure message): the wallet then shows the same result card the web app shows. */
   onSendSubmit?: (params: { recipientAddress?: string; tokenAddress?: string; amount: string; decimals?: number; tokenSymbol?: string }) => void | Promise<HostTransactionResult | void>;
  /**
   * 2026-10-11 (docs/design/accountAuthDesign.txt section 15.7, item W1): the host's WALLET: every key backend behind one object (src/wallet/wallet.ts). When given, the lock screen, the lock button, the
   * authentication type and the Wallet Security section are derived from it, and the delete-wallet / change-password buttons are removed for a backend that cannot do them. A prop the host passes itself
   * still wins over the derived one, so a host can move over one prop at a time.
   */
  wallet?: Wallet;
  /**
   * 2026-10-15 (docs/design/spcoinPackagesDesign.txt 8.5.7): the PLATFORM this wallet runs on: copy to the clipboard, open a URL, save a file, remember a small preference, tell when the window came back to the front. A browser host (the web app, the extension,
   * a WebView) leaves it out and gets the DOM implementation; a host with another device injects its own. The component never calls window, document, navigator or localStorage for these.
   */
  platform?: MeritPlatform;
  /**
   * 2026-10-12 (docs/design/accountAuthDesign.txt section 17 items 6 / 7): with `wallet` AND this, the account list is the per-approver list derived from the wallet (one group per backend, badges ACTIVE / Install / Unlock / Connect /
   * INACTIVE), choosing a row connects it through the one connect operation, and a failed connect is shown in the list's banner. The host supplies what it owns: setting / clearing its active account, where an approver is
   * installed from, how an approver is unlocked. Passing it asks for the derived list: it replaces the host's own accountGroups / onAccountRowSelect once the list has loaded (they stay as the fallback until then).
   */
  approverHost?: ApproverHost;
  /** 2026-11-01: the wallets this one is paired with (the other Merit wallet, a phone wallet app), by authenticator id, each a PeerConnection the host built from its own transport (src/peer/peerConnection.ts). A peer's Connected is its `connected` (reachable and logged on); a wallet with no peer keeps the approverHost's rule. */
  peers?: Record<string, PeerConnection>;
  /** 2026-11-07 (owner request): one connection hook per REMOTE wallet, by authenticator id (web: useMeritExtension and useMetaMask; extension: useMeritWebApp and useMetaMask), each returning true while that wallet is connected. The component calls them every render in the object's key order, so the host passes ONE constant object (never built per render). A wallet's group in the account list reads Disconnected (red; Connect on hover) while its hook says false, and Add Account(s) while it says true. */
  walletLinkHooks?: Record<string, () => boolean>;
  /** The banner above the account list (a failed connect). Derived when `approverHost` is given; a host may also set it. */
  accountListNotice?: string;
  /** The wallet that signs for the active account (derived from `wallet` when the host does not pass it), shown as the account header's tooltip. */
  activeWalletName?: string;
  /** 2026-10-13 (owner request): the id of the wallet that signs for the active account (derived from `wallet` when the host does not pass it). The wallet pill under the tabs shows its icon and name, read from public/assets/wallets. */
  activeWalletId?: string;
  /** The wallet THIS app is (web app: its keystore, extension: its vault). The wallet pill on the add and wallet-list screens names it, and the add flow adds to it by default: the host's identity, not the active account's wallet (the active account may belong to another wallet). A host with an `approverHost` may leave it out: approverHost.nativeWalletId is used. */
  nativeWalletId?: string;
  /** Which wallets are connected to this app, by wallet asset folder (merit, meritExtension, metamask, ledger, trezor): the wallet list's Connected / Disconnected buttons. Derived from `approverHost` when the host does not pass it. */
  walletConnection?: Record<string, boolean>;
  /** Disconnect a wallet of the wallet list, by asset folder. Derived from `approverHost` when the host does not pass it. */
  onDisconnectWallet?: (slug: string) => void | Promise<unknown>;
  /** Where the wallet asset files (public/assets/wallets) are served from: this page's own origin by default; a host on another origin (the extension) passes the web app's address. */
  walletAssetBaseUrl?: string;
  /** 2026-11-03 (owner request: the same for every app that uses this component): the address of the account service, the one server the wallet calls to sign in and publish an account profile (any server that implements /api/spCoin/auth and /api/spCoin/accounts). Every host injects it the same way; none is assumed. Omitted or empty: no call is made and Publish Account says so. */
  accountServiceUrl?: string;
  /** What the component may derive from `wallet` (default: everything). A host that has its own lock gate (the web app) leaves out 'lock' and 'logoff'. */
  walletDerives?: readonly WalletDerivation[];
  /** The trade screens' host data and functions (the Swap tab and the Sponsor tab trade through one path): the trading provider, a trace sink, how a recipient's site opens and one hook for the confirm popup's state. The component draws the screens. */
  tradeHost?: TradeHost;
  // 2026-09-29, real bug fix (live report — "the tab stays on Rewards no
  // matter what I click", traced via a real trace log to
  // useEnforceRadioPanelGroups:MAIN_RADIO_OVERLAY_PANELS:closeOther firing
  // 15+ times in a row on the exact same panel — thrashing, not a single
  // clean resolution). Root cause: this component calls
  // useEnforceRadioPanelGroups itself (below) so the EXTENSION — which has
  // no separate host component — gets working radio-panel enforcement for
  // free (see this file's own 2026-09-21 doc comment on activeMainOverlay
  // for that original reasoning). The web app was never meant to hit this:
  // it already has its own components/views/RadioOverlayPanelHost.tsx
  // calling the exact same hook, globally, on the exact same shared
  // panel-tree state. Once the web app started rendering THIS component
  // too (single-source-of-truth convergence), that became TWO independent
  // instances of the same conflict-resolution logic racing on shared
  // state, each with its own private lastWinnerRef/previousVisibleKeysRef
  // unaware of the other — exactly what produces the thrashing above
  // instead of one clean resolution.
  // manageRadioPanels (default true, matching every existing caller's
  // actual behavior, including the extension) lets a host that ALREADY
  // owns this enforcement (the web app) opt out of the duplicate; the
  // extension's sidepanel.ts omits this prop entirely and keeps today's
  // self-sufficient behavior. Scoped to useEnforceRadioPanelGroups only —
  // the trace evidence points specifically at IT thrashing, not
  // useEnforcePanelAncestorVisibility (which takes no arguments and has no
  // equivalent disable hook of its own; leaving it called unconditionally
  // here, unchanged, rather than widening this fix into a second package).
  manageRadioPanels?: boolean;
  // 2026-10-03 — real token balances for EVERY row that shows one (Swap sell/buy/
  // Uniswap receive, Send, Sponsor pay). The package's rows hard-coded
  // "Balance: 0", so a host without wagmi (the extension) never showed a real
  // balance anywhere; the web app doesn't hit this only because its overlayHost
  // renders its own components with wagmi reads. Caller-supplied as a FETCHER
  // (not text) because the picked token and the active account both live inside
  // this component. Omit `tokenAddress` for the native token. Resolve undefined
  // when unavailable. An explicit sellBalanceText/buyBalanceText prop still wins.
  fetchBalance?: FetchBalance;
  // 2026-09-29, real bug fix — this component had ZERO rendering for
  // PASSWORD_PANEL: whenever the wallet is locked, panelTreeCallbacks.ts's
  // own centralized guard (see its own doc comment) silently redirects
  // EVERY openPanel(anyTab) call to PASSWORD_PANEL instead — real, working
  // gate behavior, confirmed live via trace log (isGateOpen: false,
  // willRedirectToPasswordPanel: true on every click). But since
  // PASSWORD_PANEL isn't a member of TAB_PANEL_IDS, derivedTab came back
  // undefined and activeTab fell back to whatever tab was active before
  // the lock, forever — the wallet correctly refused every action, but
  // silently, with no UI telling the user why or letting them unlock.
  // These props wire in @sponsorcoin/spcoin-panels' own portable
  // PasswordPanel (already used by the web app's real, non-portable
  // components/views/RadioOverlayPanels/PasswordPanel.tsx as a thin
  // wrapper around the exact same component) so THIS component can show
  // it directly when activeMainOverlay is PASSWORD_PANEL, instead of
  // falling through to stale tab content. All optional/omittable, same
  // "omit for inert behavior" convention as every other real-action prop
  // here — a caller that never wires these simply won't show anything
  // when locked (today's exact behavior), not a regression.
  passwordMode?: 'checking' | 'setup' | 'unlock';
  /** The artwork of the login page: an image URL (the data); the component draws it. */
  passwordIconSrc?: string;
  /** How the wallet answers a write's approval: the host checks the password (`unlock`) and may gate a debug step. The component draws the approval screen itself. */
  approvalHost?: ApprovalHost;
  /**
   * 2026-10-08 (table row 23): the wallet is locked (or has no wallet yet), so show the password screen in place of everything else, whatever the panel tree says.
   * The lock gate lives here, in the component; whether and where the wallet is shown at all stays with the host (a layout gate).
   */
  walletLocked?: boolean;
  /** Legacy phrase-only reset. This rebuilds the phrase-derived wallet and may omit imported keys/settings. */
  onResetWallet?: () => void;
  /** Recover the existing vault after two enrolled methods are verified. */
  onRecoverWallet?: (methods: RecoveryMethodInput[], newPassword: string) => Promise<void>;
  /** Methods enrolled for the locked vault; used to avoid offering unavailable paths. */
  recoveryMethods?: Array<{ id: string; type: string }>;
  /** 2026-12-04 (owner): the OPTIONAL recovery with two methods and no seed phrase: the two methods the wallet needs and the call that recovers with them. Omitted or not turned on: the recovery screen does not offer it. */
  phraseFreeRecovery?: { methods: Array<{ id: string; type: string }>; recover: (methods: RecoveryMethodInput[], newPassword: string) => Promise<void> };
  /** Legacy phrase-only rebuild; may discard imported accounts and settings. */
  onLegacyRecoverWallet?: (phrase: string, newPassword: string) => Promise<void>;
  passwordErrorText?: string;
  /** 2026-10-14: a neutral line above the login form (the extension: a site is waiting to connect). */
  passwordNoticeText?: string;
  // 2026-10-02, real bug fix — forwards the confirm field's value alongside
  // the password, matching PasswordPanel's own onSubmit (see its doc comment
  // for why). Without the second argument a host could not perform the
  // setup-mode confirmation check at all, which is what made the web app's
  // "Passwords do not match." fire on every setup attempt.
  onPasswordSubmit?: (password: string, confirmPassword: string) => void;
  /** 2026-12-05 (owner): checks the password WITHOUT unlocking. When given, the unlock screen asks the passkey / authenticator step only after this resolves true (a wrong password shows its error first). Omitted: the old order. */
  onPasswordVerify?: (password: string) => Promise<boolean>;
  passwordSubmitting?: boolean;
  /**
   * 2026-10-13 (first-run wallet creation): a NEW wallet's Secret Recovery Phrase, set by the host right after the password is created. While it is set, the login page shows the shared
   * RecoveryPhraseScreen (the words, a copy icon, "I have saved it") in place of the password form; the host keeps the wallet gated until onRecoveryPhraseSaved fires.
   */
  recoveryPhrase?: string;
  onRecoveryPhraseSaved?: () => void;
  /** 2026-11-13 (owner: optional MFA after the phrase): when set, the phrase screen's Continue opens the optional "Protect your wallet" screen (authenticator app / passkey) before onRecoveryPhraseSaved fires; Skip is always there. Omitted: no such step. */
  securitySetup?: SecuritySetupHost;
  /**
   * 2026-10-19 (docs/re-architect_WIP/meritMigration.txt rows 27 / 28: a host passes data and functions, it never draws a wallet screen): first-run setup. While this is set the component draws the
   * "Set up your wallet" screen (create a wallet, import by recovery phrase, restore a backup) INSTEAD of the wallet, and the host only supplies what the screen calls. The host clears it
   * (sets undefined) when onDone fires and the vault exists.
   */
  onboarding?: WalletOnboardingPanelProps;
  // 2026-09-30, real bug fix (live report — "balanceOf... not working" on
  // the SWAP tab). Real balance TEXT, caller-supplied — this can't just be
  // fetched inside this component (wagmi's usePublicClient, which a real
  // balance read needs, throws without a WagmiProvider ancestor — the
  // extension has none). Omit for today's "Balance: 0" default
  // (ExchangeTradingPair's own fallback), same "omit for inert behavior"
  // convention as every other real-data prop here.
  //
  // 2026-09-30 — onSellTokenChange/onBuyTokenChange REMOVED (see the panel-
  // tree-sync bug writeup near sellTokenContract's own declaration below).
  // sell/buy token selection now lives on the real, shared ExchangeContext
  // (useSellTokenContract/useBuyTokenContract) instead of this component's
  // own local `selections` state, so a caller that needs the picked address
  // (e.g. this wrapper's own balance fetch) can just read the SAME shared
  // context directly — it no longer needs this component to report it via
  // callback.
  sellBalanceText?: string;
  buyBalanceText?: string;
  // 2026-09-30, Stage B (real trade wiring, live report — "you have the
  // uniswap panel selected in the panel tree, why is it not in the GUI").
  // Both opaque — real content is wagmi/Merit-signer coupled (live quotes,
  // real swap execution), so it can't live inside this always-shared
  // component (same reasoning as sellBalanceText above). Each already
  // self-gates on its own real panel-tree node (ZERO_X_TRADE_BUTTON /
  // UNI_BUY_SELECT_PANEL) when built from the real web-app components, so this
  // component doesn't add a second visibility check on top — omit either
  // for no content (the extension today), not a regression.
  /** 2026-10-05, on request — the 0X engine's trade/submit
   *  button lives on its own dedicated ZERO_X_TRADE_BUTTON
   *  panel-tree node (the old CONNECT_TRADE_BUTTON, which
   *  carried the wallet-connection functionality too, was
   *  removed from the app on the same request). This is that
   *  button's opaque slot — same shape and same self-gating
   *  reasoning as the note above (the web app's ZeroXTradeButton
   *  self-gates on ZERO_X_TRADE_BUTTON when built from the real
   *  web-app components, and the shared ExchangeTradingPair
   *  additionally gates this slot on its own panel-tree node,
   *  so this component adds no visibility check of its own
   *  for it either). */

  // 2026-09-30, real bug fix (live report — "none of the radio buttons
  // checkboxes or other buttons in the config panel work"). This
  // component's own CONFIG tab renders WalletConfigPanel (below) but,
  // until now, only ever forwarded openTarget/onOpenTargetChange into it
  // — every other real setting rendered fully inert. These props mirror
  // WalletConfigPanelProps 1:1 (see that file), letting a real host (the
  // web app's components/views/MeritWallet.tsx, via its own
  // useMeritWalletConfig() hook — lib/spCoinWallet/useMeritWalletConfig.tsx
  // — the SAME real logic components/views/WalletConfig.tsx already used)
  // wire real values through. All optional/omittable — a caller that
  // never passes these (the extension today) keeps WalletConfigPanel's
  // own inert-decorative defaults, not a regression.
  // configPasswordMode/onConfigPasswordModeChange (not passwordMode/
  // onPasswordModeChange) — this component's own passwordMode prop
  // already means something else entirely (the password-GATE UI state:
  // 'checking'|'setup'|'unlock', see its own doc comment above) — reusing
  // that name for the Config tab's separate password-PROTECTION-MODE
  // setting would silently collide.
  configPasswordMode?: ConfigPasswordMode;
  onConfigPasswordModeChange?: (mode: ConfigPasswordMode) => void;
  /** The persisted-password time limit in hours (the data) and what a change does (the action): the component draws the Time Limit picker itself. Omit both and there is no picker. */
  configPersistedTimeoutHours?: number;
  onConfigPersistedTimeoutHoursChange?: (hours: number) => void;
  configPasswordDescription?: string;
  configMandatorySecurity?: boolean;
  onConfigMandatorySecurityChange?: (mandatory: boolean) => void;
  configMandatoryApproval?: boolean;
  onConfigMandatoryApprovalChange?: (mandatory: boolean) => void;
  configPasswordResetPanelContent?: React.ReactNode;
  /** 2026-11-28 (owner: Display Web is the web page's setting, not the wallet's): sections the HOST adds to the Config list (the web app's Display Web: where its page puts the wallet). A host with none passes nothing and the wallet shows none. */
  configHostSectionsContent?: React.ReactNode;
  configSecurityPanelContent?: React.ReactNode;
  /** 2026-12-04 (owner): the Recovery Settings page's content (reveal the phrase), opened from Manage Security Options. */
  configRecoverySettingsContent?: React.ReactNode;
  /** 2026-12-04 (owner): the One-Time Recovery Code page's content (set it up, or replace it), opened from Manage Security Options. */
  configRecoveryCodeContent?: React.ReactNode;
  /** 2026-12-04 (owner): the Recovery File or Paper Key page's content, and the Recovery Passkey page's content: each recovery method has its own page, opened from Manage Security Options. */
  configRecoveryFileContent?: React.ReactNode;
  configRecoveryPasskeyContent?: React.ReactNode;
  /** 2026-12-05 (owner): the Personal Questions page's content, opened from Manage Security Options. */
  configRecoveryQuestionsContent?: React.ReactNode;
  /** The Config tab's "Backup file" section (derived from `wallet` when its key-keeping backend can make a backup file). */
  configBackupPanelContent?: React.ReactNode;
  /** The Config tab's Test Accounts section (loads Hardhat's standard accounts into the host's store); the component draws it. Omit to hide it. */
  /** 2026-11-19: the Config tab's Test Accounts section, built by the HOST (the section lives in @meritWallets/meritDevSite, a package that never ships in a release). Absent: no section. */
  configTestAccountsContent?: React.ReactNode;
  /** 2026-11-24 (owner): the Config tab's Test Sites section (open a test site in its own window). Test code: only a test project passes it. */
  configTestSitesContent?: React.ReactNode;
  /** 2026-12-12 (data centralization, row S7): the Config tab's Data Source dropdown (Test, Prod, Local), from a host that chooses where its account data lives. */
  configDataSourceContent?: React.ReactNode;
  /** 2026-11-20: the Config tab's Display Size slider, built by a host that can scale its page (the browser host). Absent: no section. */
  configDisplaySizeContent?: React.ReactNode;
  /** 2026-10-08: how this wallet authenticates locally: KEYSTORE (web app, server keystore) or VAULT (extension). Set by the host. */
  authenticationType?: AuthenticationType;
  configUniSelectVisible?: boolean;
  onConfigUniswapEngineChange?: (checked: boolean) => void;
  /** The 0X engine checkbox's state (the host's own
   *  usePanelVisible(ZERO_X_BUY_SELECT_PANEL) read — the engine's
   *  primary panel-tree flag since CONNECT_TRADE_BUTTON was
   *  removed 2026-10-05). */
  configZeroXEngineVisible?: boolean;
  onConfig0xEngineChange?: (checked: boolean) => void;
  configResetPanelsContent?: React.ReactNode;
  /** A host-supplied section shown last on the Config tab (the web app's dev-only shared-libraries sync/build control); the extension supplies none. */
  configExtensionChannel?: MeritExtensionChannel;
  onConfigExtensionChannelChange?: (channel: MeritExtensionChannel) => void;
  configExtensionDownloadPath?: string;
  /** 2026-10-08: the Config tab's Logoff / Reset Password / Delete Account buttons (inert when omitted). */
  onConfigLogoff?: () => void;
  onConfigResetPassword?: () => void;
  onConfigDeleteAccount?: () => void;
  /** The Config tab's Delete Wallet button (below Reset Password); the host asks for the password and wipes. */
  onConfigDeleteWallet?: () => void;
  /** docs/re-architect_WIP/meritMigration.txt row 18: Reset Password and wallet deletion over host functions; the component draws the dialogs. */
  walletSession?: WalletSessionHost;
}

// 2026-10-03 — accountEntryToSpCoinAccount (the AccountListEntry ->
// spCoinAccount bridge for AccountListRewardsPanel, added 2026-09-24) removed:
// the header account list now renders AccountListCard directly, which takes
// AccountListEntry as-is. AccountListRewardsPanel remains exported by the
// package for hosts that want the reward-aware list.

function MeritWalletInner({
  docked = false,
  walletType,
  fullWidth = false,
  onClose,
  titleBadgeSrc,
  onRefresh,
  onNavigationChange,
  seedTabOnStack,
  refreshing,
  appType,
  wwwIconSrc,
  closeIconSrc,
  infoIconSrc,
  initialActiveTab,
  onActiveTabChange,
  initialMenuOpen,
  onMenuOpenChange,
  initialOpenTarget,
  onOpenTargetChange,
  networkRows,
  accountGroups,
  accountListNotice,
  activeWalletName,
  activeWalletId,
  nativeWalletId,
  walletConnection,
  onDisconnectWallet,
  walletAssetBaseUrl,
  accountServiceUrl,
  wallet,
  tokenRows,
  rewardsHost,
  rewardsExtras,
  stakingHost,
  accountDetailHost,
  addAccountHost,
  remoteSelection,
  approvalPage,
  activeAccountAddress,
  activeAccountName,
  activeAccountSymbol,
  activeAccountLogoURL,
  chainId,
  baseUrl,
  storage,
  refreshToken,
  onAccountRowSelect,
  onNetworkRowSelect,
  onAccountIconClick,
  onAddAccount,
  accountDetail,
  onNetworkIconClick,
  sendAmount,
  onSendAmountChange,
  sendBusy,
  onSendSubmit,
  tradeHost,
  manageRadioPanels: _manageRadioPanels = true,
  fetchBalance,
  passwordMode = 'unlock',
  passwordIconSrc,
  approvalHost,
  walletLocked,
  onRecoverWallet,
  recoveryMethods,
  phraseFreeRecovery,
  onLegacyRecoverWallet,
  passwordErrorText,
  passwordNoticeText,
  onPasswordSubmit,
  onPasswordVerify,
  passwordSubmitting,
  recoveryPhrase,
  onRecoveryPhraseSaved,
  securitySetup,
  sellBalanceText,
  buyBalanceText,
  configPasswordMode,
  onConfigPasswordModeChange,
  configPersistedTimeoutHours,
  onConfigPersistedTimeoutHoursChange,
  configPasswordDescription,
  configMandatorySecurity,
  onConfigMandatorySecurityChange,
  configMandatoryApproval,
  onConfigMandatoryApprovalChange,
  configPasswordResetPanelContent,
  configHostSectionsContent,
  configSecurityPanelContent,
  configRecoverySettingsContent,
  configRecoveryCodeContent,
  configRecoveryFileContent,
  configRecoveryPasskeyContent,
  configRecoveryQuestionsContent,
  configBackupPanelContent,
  configTestAccountsContent,
  configTestSitesContent,
  configDataSourceContent,
  configDisplaySizeContent,
  onConfigUniswapEngineChange,
  onConfig0xEngineChange,
  configResetPanelsContent,
  configExtensionChannel,
  onConfigExtensionChannelChange,
  configExtensionDownloadPath,
  onConfigLogoff,
  onConfigResetPassword,
  onConfigDeleteAccount,
  onConfigDeleteWallet,
  walletSession,
}: MeritWalletProps) {
  // 2026-11-14: the ladybug's hotkey, saved switch and error capture (debug/DebugBug.tsx)
  useDebugRuntime();
  // 2026-11-28 (owner): fills the active list panel's lists in the background while the app is idle (spcoin-exchange-engine feeds/feedPrefetch.ts)
  // 2026-12-26 (owner): the ONE start-up request is made as soon as the wallet mounts (the first ladybug dump showed it asked at 53 s, after the lists had already gone out one by one)
  // the picture bundle is asked for at the same moment (two of the browser's six connections, side by side), and again for a network's tokens when the network changes
  const [startupChainId] = useAppChainId();
  React.useEffect(() => { void loadStartupBundle(); }, []);
  React.useEffect(() => { void loadStartupPictures(Number(startupChainId) || undefined); }, [startupChainId]);
  useFeedPrefetch();
  // 2026-09-21, Path A — activeTab is now DERIVED from the real engine's
  // activeMainOverlay (the same computed value PanelBootstrap itself
  // reads), not owned local state. useEnforceRadioPanelGroups/
  // useEnforcePanelAncestorVisibility are the same two hooks the web
  // app's own RadioOverlayPanelHost.tsx wires — this component is the
  // one place that composes everything for the extension (see this
  // file's own top-of-file doc comment), so they're called here rather
  // than adding a second host component sidepanel.ts would need to
  // remember to mount.
  const {
    activeMainOverlay,
    openPanel,
    closePanel,

    setPanelVisible: setRealPanelVisible,
  } = usePanelTree();
  // 2026-10-29, on request ("it should at least open in message panel [...]
  // Yes, move it into Message Panel") — replaces <ApprovalResponder
  // host={approvalHost} /> (see this file's own git history): same
  // decision logic, but it publishes to every ConnectedMessagePanel
  // instance via pendingApprovalMessageStore instead of rendering its own
  // standalone backdrop over everything — see that hook's own doc comment
  // for why this call's return value (void) isn't what wires it up.
  useMeritApprovalMessagePanel(approvalHost);
  // 2026-10-23, owner investigation (docs/re-architect_WIP/meritFixes.txt) — the sell/buy/
  // send token pickers now open through the SAME mechanism Group 2's
  // pickers (Sell/BuySelectPanelLayoutContainer.tsx, AgentSelectDropDown.tsx,
  // RecipientSelectDropDown.tsx) already use successfully, instead of the
  // raw openPanel()+local activeListMode path every other mode still uses.
  // openActiveListPanel explicitly opens ASSET_SELECT_LIST_PANEL/
  // ACTIVE_LIST_PANEL/the mode flag together (no reliance on a reactive
  // ancestor-auto-reveal hook) and stashes the params sharedListHost's own
  // PanelListSelectWrapper reads — the thing a bare enum swap alone did not
  // supply, confirmed live (TOKEN_LIST alone opened nothing at all).
  const { openActiveListPanel, closeActiveListPanel } = useOpenActiveListPanel();
  // 2026-10-09: result cards for Send / Sponsor. The active account's profile is filled in once the account rows are resolved (further down), and read at
  // the moment a result arrives.
  const showReceipt = useTransactionReceipt();
  const activeProfileRef = useRef<{ address?: string; name?: string; symbol?: string; logoURL?: string } | undefined>(undefined);
  // the listed accounts' own details (name, symbol, image), kept for the Settings pane, which is built before the list is (the previous render's, which is all it needs)
  const settingsAccountsRef = useRef<Array<{ address: string; name?: string; symbol?: string; logoURL?: string }>>([]);
  // 2026-09-30, real bug fix (live report — "the panel tree has closed
  // panels but they did not close in the GUI... each gate should be
  // directly connected to its associated panel"). Confirmed by reading the
  // real web app's TradingStationPanel: SELL_SELECT_PANEL/ZERO_X_SELECT_
  // PANEL/ZERO_X_CONFIG_SLIPPAGE_PANEL/SWAP_ARROW_BUTTON are independent panel-
  // tree nodes gated via usePanelTree().isVisible(ID) there — none of them
  // touch wagmi, so they're safe to gate directly here too, the same way
  // STAKING_CONTROLLER_PANEL already is elsewhere in this file. Root cause
  // was NOT a duplicate/out-of-sync ExchangeContext (this component already
  // shares the one real instance via usePanelTree() above) — it was that
  // nothing downstream of TradingStationPanel's own sellVisible/buyVisible/
  // arrowVisible/buyPrefixContent props (all real, all already supported by
  // ExchangeTradingPair.tsx) was ever fed a value, so they sat on their
  // hardcoded-true/absent defaults regardless of tree state. See
  // docs/design/extensionPlan.txt section 6 section 2.1 for the full research.
  //
  // sell/buy token selection also moves here, off this component's own
  // local `selections` state (see commitSelection's own doc comment below)
  // and onto the real shared ExchangeContext via useSellTokenContract/
  // useBuyTokenContract — safe in both hosts (the extension's
  // LiteExchangeProvider and the web app's ExchangeProvider both populate
  // the same real ExchangeContextState these hooks read), and lets the web
  // app wrapper read the SAME picked token directly for its own balance
  // fetch instead of needing this component to report it via callback
  // (onSellTokenChange/onBuyTokenChange, now removed — see MeritWalletProps'
  // own doc comment).
  const [sellTokenContract, setSellTokenContract] = useSellTokenContract();
  const [buyTokenContract, setBuyTokenContract] = useBuyTokenContract();
  // 2026-12-06 (owner): the Send token is activeTokens.sendTokenContract in the exchange context, like the other tabs' tokens, not a pick kept only in this component
  const [sendTokenContract, setSendTokenContract] = useSendTokenContract();
  // the wallet's Swap tab quotes through Uniswap, whose buy token is its own (the 0x buy token above is a different context): it is the sell picker's peer
  const [uniBuyTokenContract, setUniBuyTokenContract] = useUniBuyTokenContract();
  const [oneInchBuyTokenContract, setOneInchBuyTokenContract] = useEngineBuyTokenContract('oneInch', 'MeritWallet:swapDirection');
  const activeListParams = useActiveListPanelParams();
  const { data: slippage, setBps: setSlippageBps } = useSlippage('zeroX');
  // 2026-10-05, ZERO_X_BUY_SELECT_PANEL parity (live report: the web
  // app's buy row reads "You Receive ± 2.00% [cog]", the
  // extension's read plain "You Receive" with no cog) — the web
  // app's own composition feeds the shared ExchangeTradingPair
  // buyLabel/onCogClick from useBuySelectPanelProps
  // (BuySelectPanelLayoutContainer.tsx: the label mirrors
  // SlippageComponent.tsx's !isSell/plain=false branch; the cog
  // is the buy row's only entry point into ZERO_X_CONFIG_SLIPPAGE_PANEL).
  // This component's SWAP-tab composition never supplied either,
  // so the shared pair fell back to its plain 'You Receive:'
  // default with no cog. Both are computed here now — same
  // engine hooks, same call shape — so both hosts render the
  // same row. useSlippage() always resolves (its own default is
  // { bps: 200, percentage: 2, percentageString: '2.00%' }), so
  // percentageString needs no fallback.
  const [tradeDirection, setTradeDirection] = useTradeDirection();
  const slippageCogVisible = usePanelVisible('ZERO_X_CONFIG_SLIPPAGE_PANEL');
  const handleSlippageCog = useCallback(() => {
    if (slippageCogVisible) {
      closePanel('ZERO_X_CONFIG_SLIPPAGE_PANEL', 'MeritWallet:slippageCog:close');
    } else {
      openPanel('ZERO_X_CONFIG_SLIPPAGE_PANEL', 'MeritWallet:slippageCog:open');
    }
  }, [slippageCogVisible, openPanel, closePanel]);
  const buyLabel =
    tradeDirection === TRADE_DIRECTION.SELL_EXACT_OUT
      ? `You Receive (Zero X) ± ${slippage.percentageString}`
      : 'You Receive:';
  // 2026-09-30, real bug fix (sweep after the same class of bug was
  // confirmed live in the web app's UniSelectPanel/index.tsx, in THIS
  // file's own sibling package). isVisible (from usePanelTree() above) is
  // a plain, non-reactive snapshot read — usePanelTree.ts has no
  // useSyncExternalStore subscription of its own, so calling it during
  // render only shows fresh data when something ELSE happens to also
  // re-render this component around the same time as a panelStore write.
  // usePanelVisible(id) is the correctly-reactive hook this same package
  // already exports for exactly this. Portable — reaches the extension
  // too, same as every other fix in this file (see MeritWallet's own
  // top-of-file doc comment on why this is the one shared component).
  // The hamburger and the tab bar share ONE state: the MENU_TAB_HEADER_BAR flag in the panel tree (no local copy). initialMenuOpen seeds the flag once; onMenuOpenChange hears every change, whoever made it (the hamburger, the panel-tree row).
  const menuTabHeaderVisible = usePanelVisible('MENU_TAB_HEADER_BAR');
  // 2026-11-22: a host with no scale control of its own (everything but the browser host) gets the wallet's own, which zooms this frame
  const frameScale = useWalletFrameScale();
  // 2026-11-26: the framed wallet (the web app's popup, the extension's panel) keeps its own fixed-size frame: the browser-zoom compensation and the width fit are NOT applied to it (they made the popup's contents several times larger than the popup, which pushed the password box out of view). They belong to the hosts that scale the whole page (meritWeb).
  const tableScale = useTableDataScale();
  const metaTableScale = useMetaTableScale();
  const panelSizeScale = usePanelSizeScale();
  const messagePanelsScale = useMessagePanelsScale();
  // 2026-11-29 (owner: the mouse wheel was too aggressive): the Mouse Scroll size slows the wheel in the wallet's own scrolling areas
  const mouseScroll = useMouseScrollScale();
  const wheelRef = useWheelScroll(mouseScroll.percent);
  const ownScale = !configDisplaySizeContent;
  const menuSeeded = useRef(false);
  useEffect(() => {
    if (menuSeeded.current) return;
    menuSeeded.current = true;
    if (initialMenuOpen === false) closePanel('MENU_TAB_HEADER_BAR', 'MeritWallet:initialMenuOpen');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed once
  }, []);
  const lastMenuReported = useRef<boolean | null>(null);
  useEffect(() => {
    if (lastMenuReported.current === menuTabHeaderVisible) return;
    const first = lastMenuReported.current === null;
    lastMenuReported.current = menuTabHeaderVisible;
    if (!first) onMenuOpenChange?.(menuTabHeaderVisible);
  }, [menuTabHeaderVisible, onMenuOpenChange]);
  const panelTreeVisible = usePanelVisible('PANEL_TREE_PANEL');
  // 2026-10-23 (owner report: MERIT_INFO_PANEL shows empty) — this flag and
  // meritInfoOverlay below were lost when WalletOverlayHost.tsx (which used
  // to render `slots.meritInfoPanel ?? <MeritInfoPanelReal />` for this
  // exact panel) was deleted 2026-10-18 ("the web runs on the component's
  // own body (overlay host and nine panels deleted)") — every OTHER
  // full-body overlay it hosted (panelTreeOverlay among them) was ported
  // into this component's own body at the same time; this one was missed.
  const meritInfoVisible = usePanelVisible('MERIT_INFO_PANEL');
  // 2026-11-13 (owner): the list opened by Rewards > Unstake has its own page title
  const stakingListVisible = usePanelVisible('SPONSOR_STAKING_LIST');
  const stakingListMode = useStakingListMode();
  const messageVisible = usePanelVisible('MESSAGE_PANEL');
  // The header pills' chevrons follow the real visibility of their list (2026-10-30, on request), so a list opened by any other means flips them too.
  // A step-through popup (Swap / Send / Sponsor) is drawn in MESSAGE_PANEL: its stage heading is the PANEL_TITLE, and the tab body stays mounted.
  // 2026-11-11 (owner): a confirmation that names its own heading (the Remove Account one) shows it in PANEL_TITLE while its message is up
  const confirmTitle = React.useSyncExternalStore(pendingApprovalMessageStore.subscribe, () => pendingApprovalMessageStore.getSnapshot()?.panelTitle, () => undefined);
  // 2026-11-11 (owner): a message that names its own heading (the Sponsor config info, "Sponsorcoin Distribution Reward") shows it in PANEL_TITLE too, in place of the screen's title
  const { errorMessage: shownMessage } = useExchangeContext();
  const messageOwnTitle = messageVisible ? shownMessage?.title : undefined;
  const stepContentUp = React.useSyncExternalStore(stepPanelContentStore.subscribe, () => stepPanelContentStore.getSnapshot() != null, () => false) && messageVisible;
  // 2026-12-31 (owner): a screen's popup drawn in the message panel
  const panelPopup = React.useSyncExternalStore(panelPopupStore.subscribe, panelPopupStore.getSnapshot, panelPopupStore.getServerSnapshot);
  const popupUp = !!panelPopup && messageVisible;
  const underPopupRef = React.useRef<React.ReactNode>(null);
  const stepTitle = React.useSyncExternalStore(stepPanelTitleStore.subscribe, stepPanelTitleStore.getSnapshot, stepPanelTitleStore.getServerSnapshot);
  // 2026-10-13: where the wallet asset files are served from, for the pill, the list and the panel alike (a host on another origin, the extension, passes the web app's address)
  if (accountServiceUrl !== undefined) setAccountStoreBaseUrl(accountServiceUrl); // the same kind of module setting, read by the account form's sign-in and save
  if (walletAssetBaseUrl !== undefined) setWalletAssetBaseUrl(walletAssetBaseUrl); // set while rendering (an idempotent module setting), so the children's first render already reads it
  // 2026-11-01 (owner rule: a panel is drawn only while the panel tree says its branch is open). The detail screens below (account, agent, sponsor, recipient, token, network, wallet) are members of ASSET_RADIO_PANELS: their own flag outlives the branch now (closing a panel closes
  // just that panel), so each is drawn only while ASSET_RADIO_PANELS itself is open. Live log: the Account Details screen kept covering a list the tree had switched to.
  const assetRadioOpen = usePanelVisible('ASSET_RADIO_PANELS');
  const walletPanelVisible = usePanelVisible('WALLET_PANEL') && assetRadioOpen;
  const sellVisible = usePanelVisible('SELL_SELECT_PANEL');
  const zeroXVisible = usePanelVisible('ZERO_X_BUY_SELECT_PANEL');
  const uniPanelVisible = usePanelVisible('UNI_BUY_SELECT_PANEL');
  const oneInchPanelVisible = usePanelVisible('ONE_INCH_BUY_SELECT_PANEL');
  const swapArrowPanelVisible = usePanelVisible('SWAP_ARROW_BUTTON');
  // 2026-12-07 (owner's swap rule, shared with the web app through planSwapDirection in spcoin-panels): the arrow exchanges the sell address with the visible buy panel(s); with both open and different addresses it is hidden.
  const swapArrowVisible = swapArrowPanelVisible && swapArrowAvailable(zeroXVisible, uniPanelVisible, buyTokenContract as any, uniBuyTokenContract as any, oneInchPanelVisible, oneInchBuyTokenContract as any);
  const swapDebug = useRef<Record<string, unknown>>({ clicks: 0 });
  const handleSwapDirection = useCallback(() => {
    const plan = planSwapDirection({ sell: sellTokenContract as any, zeroXBuy: buyTokenContract as any, uniBuy: uniBuyTokenContract as any, zeroXVisible, uniVisible: uniPanelVisible, oneInchBuy: oneInchBuyTokenContract as any, oneInchVisible: oneInchPanelVisible });
    // the ladybug dump's swapArrow section: what the last click saw and did
    swapDebug.current = { clicks: Number(swapDebug.current.clicks ?? 0) + 1, at: new Date().toISOString(), swapped: plan.swap, sellBefore: String((sellTokenContract as any)?.address ?? ''), zeroXBuyBefore: String((buyTokenContract as any)?.address ?? ''), uniBuyBefore: String((uniBuyTokenContract as any)?.address ?? ''), sellAfter: String((plan.nextSell as any)?.address ?? ''), zeroXTakesPart: plan.zeroXTakesPart, uniTakesPart: plan.uniTakesPart };
    if (!plan.swap) return;
    setSellTokenContract(plan.nextSell as any);
    if (plan.zeroXTakesPart) setBuyTokenContract(plan.nextZeroXBuy as any);
    if (plan.uniTakesPart) setUniBuyTokenContract(plan.nextUniBuy as any);
    if (plan.oneInchTakesPart) setOneInchBuyTokenContract(plan.nextOneInchBuy as any);
  }, [sellTokenContract, buyTokenContract, uniBuyTokenContract, oneInchBuyTokenContract, zeroXVisible, uniPanelVisible, oneInchPanelVisible, setSellTokenContract, setBuyTokenContract, setUniBuyTokenContract, setOneInchBuyTokenContract]);
  // 2026-12-13 (visibility re-architecture): the two panel systems side by side, and the transaction log of every visibility change. Every host that renders the wallet shows both.
  useEffect(() => {
    meritDebug.setSection('panelSystems', panelSystemsDump);
    meritDebug.setSection('visibilityLog', () => visibilityLogDump());
    meritDebug.setSection('displayStacks', displayStacksDump);
    return () => { meritDebug.setSection('panelSystems', undefined); meritDebug.setSection('visibilityLog', undefined); meritDebug.setSection('displayStacks', undefined); };
  }, []);
  useEffect(() => {
    meritDebug.setSection('swapArrow', () => ({ arrowPanelVisible: swapArrowPanelVisible, arrowShown: swapArrowVisible, zeroXBuyPanelVisible: zeroXVisible, uniBuyPanelVisible: uniPanelVisible, sell: String((sellTokenContract as any)?.address ?? ''), zeroXBuy: String((buyTokenContract as any)?.address ?? ''), uniBuy: String((uniBuyTokenContract as any)?.address ?? ''), lastClick: swapDebug.current }));
    return () => meritDebug.setSection('swapArrow', undefined);
  }, [swapArrowPanelVisible, swapArrowVisible, zeroXVisible, uniPanelVisible, sellTokenContract, buyTokenContract, uniBuyTokenContract]);
  // 2026-09-29 — manageRadioPanels' own doc comment (MeritWalletProps)
  // explains why this needs to be conditional: a host that already runs
  // this same hook (the web app's RadioOverlayPanelHost.tsx) must not get
  // a second, independent instance fighting it. Passing [] rather than
  // skipping the call keeps this Rules-of-Hooks-compliant (same hook
  // called every render, just with nothing to enforce when disabled).
  useEnforcePanelAncestorVisibility();
  // 2026-11-01 (owner rule): closing a panel closes just that panel. The container enforcement that used to run here (it force-closed a group's
  // members when their container closed) is removed. See docs/re-architect_WIP/meritFixes.txt, "PANEL CLOSE RULE".
  // 2026-09-25, on request ("migrate AGENT_HEADER_PANEL") — useAgentAccount
  // is genuinely portable (already in @sponsorcoin/spcoin-exchange-engine),
  // so agentAccount here is real, live, shared state — not a placeholder —
  // same read/write the web app's own AgentHeaderContainer.tsx uses. What's
  // still NOT wired: the AGENT_SELECT_DROP_DOWN picker itself
  // (node_source/spCoinPanels/AssetSelectDropDowns/AgentSelectDropDown.tsx)
  // depends on components/utility/AccountAvatar.tsx (icon rendering) and
  // its own further chain (useOpenAccountComponent, useWalletAccountsList,
  // assetHelpers) — none of which exist in this repo yet, a real, separate
  // gap found while checking, not attempted here (same bucket as
  // TokenLogo/usePriceAPI elsewhere in this migration). defaultAgentAddress/
  // onHydrateAgent are also omitted — hydrateAccountFromAddress is a real,
  // substantial web-app-only on-chain fetch/cache layer, not portable as a
  // quick move.
  const [agentAccount] = useAgentAccount();

  // 2026-09-29 — self-fetch (see chainId's own doc comment on
  // MeritWalletProps above). One real icon-cache set per component
  // instance (not per fetch), built from whatever `storage` this instance
  // was given — a ref, not useMemo, since the actual identity only needs
  // to be stable across renders, not recomputed on a dependency change
  // (storage isn't expected to change after mount).
  const iconCachesRef = useRef<ReturnType<typeof createMeritWalletIconCaches> | undefined>(undefined);
  if (!iconCachesRef.current) iconCachesRef.current = createMeritWalletIconCaches(storage);

  const [selfFetchedNetworkRows, setSelfFetchedNetworkRows] = useState<MeritWalletNetworkRow[] | undefined>(undefined);
  const [selfFetchedAccountGroups, setSelfFetchedAccountGroups] = useState<AccountListGroup[] | undefined>(undefined);
  const [selfFetchedTokenRows, setSelfFetchedTokenRows] = useState<AssetListEntry[] | undefined>(undefined);

  // Only fetches whichever of the 3 the caller did NOT already supply
  // explicitly (checked once, at effect-run time — an explicit prop always
  // wins, self-fetch never overwrites it). Re-runs if chainId/baseUrl
  // change (e.g. the host's own wallet switches networks) OR refreshToken
  // changes (the caller's own onRefresh handler bumping it — see that
  // prop's own doc comment). forceRefresh is false on the very first run
  // (respects each icon's normal cache TTL) and true on every subsequent
  // run (a refreshToken bump always means "the user explicitly asked for
  // fresh data now", so it bypasses the TTL rather than possibly serving a
  // still-fresh-by-the-clock but stale-by-intent cached icon). Each fetch
  // degrades independently: a failure logs and leaves that one row list on
  // its SAMPLE_* fallback (see the resolved* variables below), same
  // per-domain isolation meritWalletDataFetch.ts's own functions already
  // guarantee.
  const hasFetchedOnceRef = useRef(false);
  // 2026-11-04: an image put in (or dropped from) the cache changes this, so the rows are read again from the cache, not refetched
  const [imageVersion, setImageVersion] = useState(0);
  const [passwordRecoveryOpen, setPasswordRecoveryOpen] = useState(false);
  // 2026-11-13: first-run pages after the password: the phrase, then the optional second step, then the warning page (the phrase itself is already dropped by its screen)
  const [setupStage, setSetupStage] = useState<'phrase' | 'security' | 'warning'>('phrase');
  // 2026-11-13: the password typed on the unlock screen, held in memory only while the extra sign-in steps are asked for
  const [pendingUnlock, setPendingUnlock] = useState<{ password: string; confirm: string; steps: SignInOptions } | undefined>(undefined);
  const imageVersionSeenRef = useRef(0);
  const imagePlatform = usePlatform();
  // 2026-12-22 (owner): the symbol | name links in the recipient / agent lists tell the host the same way the Sponsor panel's recipient link does (the web app adds the Recipient Site tab, a stand-alone wallet opens the page)
  React.useEffect(() => {
    setRecipientSiteHandler((href) => {
      if (tradeHost?.onRecipientSiteClick) tradeHost.onRecipientSiteClick(href);
      else void imagePlatform.openUrl?.(href);
    });
    return () => setRecipientSiteHandler(undefined);
  }, [tradeHost, imagePlatform]);
  // 2026-12-14 (owner: "a quick reference to the display stack"): Ctrl+Alt+S opens the Config tab with the Exchange Context Layout section open, the displayStack branch open and in view. Nothing happens while the wallet is locked (there is no Config tab to show).
  React.useEffect(() => {
    if (walletLocked) return undefined;
    return imagePlatform.onHotkey?.('ctrl+alt+s', () => {
      requestDisplayStackReveal();
      openPanel(TAB_PANEL_IDS.CONFIG, 'MeritWallet:hotkey:ctrl+alt+s');
    });
  }, [imagePlatform, walletLocked, openPanel]);
  // 2026-12-24 (owner): Ctrl+Alt+L logs off, the same as the Config tab's Log off button. Nothing happens while the wallet is already locked.
  React.useEffect(() => {
    if (walletLocked || !onConfigLogoff) return undefined;
    return imagePlatform.onHotkey?.('ctrl+alt+l', () => onConfigLogoff());
  }, [imagePlatform, walletLocked, onConfigLogoff]);
  useEffect(() => imagePlatform.onImageCacheUpdated?.(() => setImageVersion((n) => n + 1)), [imagePlatform]);
  // 2026-11-20 (owner request, Import Network): a network added by hand joins the list at once
  useEffect(() => subscribeCustomNetworks(() => setImageVersion((n) => n + 1)), []);
  const tokenRowsChainRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (chainId == null) return;
    const caches = iconCachesRef.current!;
    const resolvedBaseUrl = baseUrl ?? '';
    const imageOnly = imageVersionSeenRef.current !== imageVersion;
    imageVersionSeenRef.current = imageVersion;
    const forceRefresh = hasFetchedOnceRef.current && !imageOnly;
    hasFetchedOnceRef.current = true;
    let cancelled = false;

    if (networkRows === undefined) {
      void selfFetchNetworkRows(chainId, resolvedBaseUrl, caches, forceRefresh)
        .then((rows) => { if (!cancelled) setSelfFetchedNetworkRows(rows); })
        .catch((error) => console.error('MeritWallet: failed to self-fetch network rows:', error));
    }
    if (accountGroups === undefined) {
      void selfFetchAccountGroups(chainId, resolvedBaseUrl, caches, forceRefresh, (partial) => { if (!cancelled) setSelfFetchedAccountGroups(partial); })
        .then((groups) => { if (!cancelled) setSelfFetchedAccountGroups(groups); })
        .catch((error) => console.error('MeritWallet: failed to self-fetch account groups:', error));
    }
    if (tokenRows === undefined) {
      // another chain's rows must not stay up while this chain's list loads
      if (tokenRowsChainRef.current !== undefined && tokenRowsChainRef.current !== chainId) setSelfFetchedTokenRows(undefined);
      tokenRowsChainRef.current = chainId;
      void selfFetchTokenRows(chainId, resolvedBaseUrl, caches, forceRefresh)
        .then((rows) => { if (!cancelled) setSelfFetchedTokenRows(rows); })
        .catch((error) => console.error('MeritWallet: failed to self-fetch token rows:', error));
    }
    return () => {
      cancelled = true;
    };
    // Deliberately NOT depending on networkRows/accountGroups/tokenRows
    // themselves — those are "did the caller supply this at
    // all" checks meant to run once per chainId/baseUrl/refreshToken
    // change, not on every render; including them would refetch every
    // time self-fetched state itself changes (an infinite loop for
    // whichever ones ARE self-fetched, since setting state neither of
    // these two deps includes is exactly what a targeted lint-disable
    // here is for).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chainId, baseUrl, refreshToken, imageVersion]);

  // Layering: explicit prop > self-fetched > (existing SAMPLE_* fallback,
  // applied further down at each of these 3's own point of use, unchanged).
  const resolvedNetworkRows = networkRows ?? selfFetchedNetworkRows;
  const fetchedAccountGroups = accountGroups ?? selfFetchedAccountGroups;
  // 2026-10-26 (owner report: MetaMask's and the extension's own rows
  // never showed "Connected", though their groups correctly showed
  // ACTIVE, and only the native Merit group's row worked) -- root cause,
  // confirmed via a captured trace: buildApproverGroups (approverAccounts.ts)
  // already computes isActive correctly, checking BOTH the active account
  // address AND which authenticator/group it belongs to
  // (isActiveSource && same(entry.address, activeAddress)). This memo used
  // to unconditionally RECOMPUTE isActive from scratch, by address alone,
  // with no idea which authenticator a row's own address belongs to --
  // a second, redundant source of truth for the exact same flag, the same
  // "two places decide one thing" shape behind several other bugs this
  // session. Now only fills isActive when the caller hasn't already
  // decided it (the self-fetched/SAMPLE fallback path, whose accounts
  // never carry the flag); the approver system's own already-correct
  // value is no longer overwritten.
  const resolvedAccountGroups = useMemo(() => {
    if (activeAccountAddress === undefined || !fetchedAccountGroups) return fetchedAccountGroups;
    const want = activeAccountAddress.trim().toLowerCase();
    return fetchedAccountGroups.map((group) => ({
      ...group,
      accounts: group.accounts.map((account) => ({
        ...account,
        isActive: typeof account.isActive === 'boolean' ? account.isActive : !!want && String(account.address ?? '').toLowerCase() === want,
      })),
    }));
  }, [fetchedAccountGroups, activeAccountAddress]);
  const resolvedTokenRows = tokenRows ?? selfFetchedTokenRows;

  const [openTarget, setOpenTarget] = useState<OpenTarget>(initialOpenTarget ?? 'prod');
  // 2026-09-21, Path A — REAL BUG caught and fixed before shipping, not
  // hypothetical: `ASSET_SELECT_LIST_PANEL` (the list overlay's real
  // parent) is a `MAIN_RADIO_OVERLAY_PANELS` sibling of every trade-tab
  // panel (confirmed by reading `panelTreeCallbacks.ts`'s own `openPanel`
  // directly — opening any `ACTIVE_LIST_PANEL` child walks `PARENT_OF` up
  // to find the nearest radio-group ancestor and applies the SAME atomic
  // "show this, close every other radio member" write a direct tab
  // switch would). So opening a list overlay genuinely closes whichever
  // trade tab was active — a bare `TAB_KEY_BY_PANEL_ID[activeMainOverlay]`
  // derivation would silently show Swap every time a list opened from
  // Send/Sponsor/Rewards/Config.
  //
  // Confirmed the real web app has this exact structural fact and solves
  // it — read `AccountPanelTabBar.tsx` directly: it snapshots the active
  // tab into a ref when its own overlay-visibility flag flips true,
  // restores it when the flag flips back false, via a REACTIVE useEffect.
  // A first draft here copied that shape directly, including an explicit
  // `openPanel` restore call — then a second read caught a real ordering
  // bug in it: if the user clicks a DIFFERENT tab while the list overlay
  // is still open, `handleTabClick`'s own `openPanel(newTab)` and the
  // overlay-closing write can land in the same commit, so a reactive
  // effect keyed off "did isOverlayOpen just flip" can't tell "overlay
  // closed on its own" apart from "overlay closed because the user chose
  // a different tab" — it would restore the STALE pre-overlay tab,
  // overriding the user's real click.
  //
  // Fixed with a simpler, race-free shape: `activeTab` is derived fresh
  // every render from `activeMainOverlay` when it's a real tab id, and
  // falls back to the last real value (remembered in a plain ref,
  // written during render — an accepted React pattern for exactly this
  // "remember the last non-null value" case) whenever it isn't (a list
  // overlay or detail panel covering the tabs). Pure per-render
  // computation, no effect, nothing to race. The tradeoff, accepted
  // deliberately: while a list overlay is open, the real engine's own
  // trade-tab panel is genuinely closed (not just visually covered) —
  // `useEnforceRadioPanelGroups`'s fallback will reopen the hardcoded
  // `TRADING_STATION_PANEL` default if the group hits zero visible
  // members, which only matters for what gets persisted if the user
  // closes the whole side panel without ever choosing a new tab
  // afterward — this component's own rendering stays correct regardless
  // (via the ref), which is what a user actually sees.
  const lastKnownTabRef = useRef<MenuTabKey>(initialActiveTab ?? 'SWAP');
  const derivedTab: MenuTabKey | undefined =
    activeMainOverlay != null ? TAB_KEY_BY_PANEL_ID[activeMainOverlay] : undefined;
  if (derivedTab) lastKnownTabRef.current = derivedTab;
  const activeTab: MenuTabKey = derivedTab ?? lastKnownTabRef.current;
  // 2026-10-24 (owner report, screenshots): the TAB STRIP's own highlight
  // must NOT use activeTab above — that intentionally keeps remembering the
  // last real tab for gatedTabBody (which tab's own content renders while a
  // list/detail covers it), which is right for THAT, but wrong for what the
  // tab strip visually shows: "if the associated Tab Panel is on top of the
  // [real navigation] stack, then it is highlighted. if not, it is not" —
  // the owner's own rule, confirmed across 7 screenshots (Swap stayed
  // highlighted with MERIT_INFO_PANEL covering the body and
  // TRADING_STATION_PANEL buried under WALLET_CONFIG_PANEL in the stack;
  // Config stayed highlighted with ASSET_SELECT_LIST_PANEL — the network
  // selector, opened from the header, not the Config tab itself — on top).
  // displayStackIds (useDisplayStack, real React state, re-renders on every
  // push/pop) is the actual navigation stack; its own last entry is "what
  // is really on top" -- TAB_KEY_BY_PANEL_ID[that] is the tab to highlight,
  // or null for none, with NO lastKnownTabRef-style fallback (that fallback
  // is exactly the bug: it remembers a tab that is no longer on top).
  const { displayStackIds } = useDisplayStack();
  // 2026-12-14 (owner): every tab owns a stack that starts with the tab itself, so the highlighted tab is the ROOT of the active stack, however many pages deep the user is. (It used to be the top of the one shared stack.)
  // 2026-12-16 (owner): Config is an entry that goes ON the current tab's stack, so the highlighted tab is the topmost tab panel on the stack: Config while it is on the stack, else the tab at [0].
  const tabOnStack = [...displayStackIds].reverse().find((id) => TAB_KEY_BY_PANEL_ID[id as PanelName] != null);
  const highlightedTab: MenuTabKey | null = tabOnStack != null ? TAB_KEY_BY_PANEL_ID[tabOnStack as PanelName] ?? null : null;
  // 2026-11-22 (owner report: closing the Send receipt landed on the Swap tab): a receipt opens in MESSAGE_PANEL, which replaces the tab's own panel in its radio group,
  // and when it closes the group falls back to its default (Swap, TRADING_STATION_PANEL). Remember the tab that was up when the message opened and, if the message closes
  // and the fallback is what is left, put that tab back. Not done when the user clicked a tab while it was open, or when something else (an account list, a detail) took over.
  const tabBeforeMessageRef = useRef<MenuTabKey | null>(null);
  const restoreTabAfterMessageRef = useRef<MenuTabKey | null>(null);
  const messageWasVisibleRef = useRef(false);
  React.useEffect(() => {
    if (messageVisible && !messageWasVisibleRef.current) {
      tabBeforeMessageRef.current = lastKnownTabRef.current;
      restoreTabAfterMessageRef.current = null;
    } else if (!messageVisible && messageWasVisibleRef.current) {
      const tab = tabBeforeMessageRef.current;
      restoreTabAfterMessageRef.current = tab && tab !== 'SWAP' ? tab : null;
      tabBeforeMessageRef.current = null;
    }
    messageWasVisibleRef.current = messageVisible;
    const pending = restoreTabAfterMessageRef.current;
    if (!pending || messageVisible) return;
    if (activeMainOverlay === TAB_PANEL_IDS.SWAP) {
      restoreTabAfterMessageRef.current = null;
      openPanel(TAB_PANEL_IDS[pending], 'MeritWallet:restoreTabAfterMessage');
    } else if (activeMainOverlay != null) {
      restoreTabAfterMessageRef.current = null; // something else is on top: leave it
    }
  }, [messageVisible, activeMainOverlay, openPanel]);
  // The list owns its picker destination in the engine's parameter store;
  // this component keeps no duplicate slot state. The panel tree still owns visibility.
  const activeListModeLocal = React.useSyncExternalStore(
    activeListPanelStore.subscribe,
    activeListPanelStore.getWalletListSelectionSlot,
    () => null,
  );
  const listPanelIdFor = (mode: Exclude<ActiveListMode, null>): PanelName =>
    LIST_PANEL_ID_FOR_MODE[mode];
  // 2026-10-23 (docs/re-architect_WIP/meritFixes.txt §15-16) — the single source of truth for
  // "which ACTIVE_LIST_PANEL_MODES member is really active right now,"
  // already ANDed against ASSET_SELECT_LIST_PANEL's own visibility (see
  // useActiveListPanelChild's own doc comment for why that AND-gate, not an
  // effect-based reset, is what actually closes this bug). Used both here
  // (replacing the old accountListTreeOpen/networkListTreeOpen fallback,
  // which read the two leaky child flags directly) and below, for
  // sharedListHost — one read, two consumers, so they can never disagree.
  const activeChild = useActiveListPanelChild();
  // 2026-11-29 (owner): the callers a list returns its pick to are registered here, once, so an open list still has its caller after a page refresh (listReceivers.ts in the engine)
  useRegisterListReceivers();
  // 2026-12-06 (owner): keeps each tab's token pair in activeTokens (swapSell / swapBuy / sponsorSell). It ran only in the web app's own wrapper, so the framed wallet (:3101) and the extension never filled those fields.
  useTradeTokenTabSync();
  useRepairMissingTradeTokens();
  // The wallet's own list overlays are not radio members: the tab stays the main overlay while one is open, and the list the person just opened must show.
  // 2026-11-01 (owner rule: a panel is drawn only while the panel tree says it is open): the selection slot is not state about what is on screen, it is the picker destination. It counts only while the list's own panel,
  // ASSET_SELECT_LIST_PANEL, is visible. Without this, a tab switch (which no longer clears the slot) left the account list drawn over the Swap tab.
  const listPanelOpen = usePanelVisible('ASSET_SELECT_LIST_PANEL');
  // 2026-11-02 (owner: closing ACCOUNT_WALLET_LIST in the tree left the account list drawn): the slot counts only while ITS OWN panel is the open child too, so closing that one panel removes the list from the screen.
  const slotShowing = activeListModeLocal != null && activeChild === listPanelIdFor(activeListModeLocal);
  const activeListMode: ActiveListMode = !listPanelOpen
    ? null
    : slotShowing
    ? activeListModeLocal
    : (activeChild === 'ACCOUNT_WALLET_LIST'
      ? 'account'
      : activeChild === 'NETWORK_LIST'
        ? 'network'
        : null);
  // 2026-10-23 — all six modes now open through openActiveListPanel (see
  // paramsForMode below), not a bare openPanel(): openPanel(childId) alone
  // never actually opens ASSET_SELECT_LIST_PANEL (a MAIN_RADIO_OVERLAY_PANELS
  // member — useEnforcePanelAncestorVisibility.ts deliberately stops its
  // ancestor-reveal walk before those), so sharedListHost's own
  // PanelListSelectWrapper / host-rendered branches never actually showed.
  // paramsForMode is defined further down (after the state/handlers it
  // closes over), but that's fine — this function isn't CALLED until some
  // later click, well after this render (and paramsForMode's own
  // definition) has completed.
  const setActiveList = (mode: ActiveListMode) => {
    if (mode) {
      activeListPanelStore.setWalletListSelectionSlot(mode);
      openActiveListPanel(paramsForMode(mode), 'MeritWallet:setActiveList', listPanelIdFor(mode));
    } else {
      activeListPanelStore.setWalletListSelectionSlot(null);
      // 2026-10-23 — was a hand-rolled partial close (just
      // activeListPanelStore.clear() + closing ASSET_SELECT_LIST_PANEL
      // itself), which never closed the specific ACTIVE_LIST_PANEL_MODES
      // child that was actually open (e.g. NETWORK_LIST) — the exact root
      // cause of the "pop the stack, content stays visible" bug (docs/
      // meritFixes.txt §15-16). closeActiveListPanel already does this
      // correctly (closes whichever mode is open, then ACTIVE_LIST_PANEL,
      // then this panel, then clears the store) — same call Group 2's own
      // pickers already use to close. The AND-gated useActiveListPanelChild
      // hook makes every reader of activeChild immune to a stale child flag
      // regardless, but other direct readers of these six flags (e.g.
      // TokenPanel.tsx) are not — this is the real fix, not a belt-and-
      // suspenders extra.
      closeActiveListPanel('NAV_POP:MeritWallet:setActiveList:close');
    }
  };
  // 2026-11-29 (owner: "after login the wallet opens with nothing in it ... if ACTIVE_LIST_PANEL is open then at least one child must be opened, default ACCOUNT_WALLET_LIST"):
  // THE LIST CONTAINER IS NEVER LEFT EMPTY. Reproduced: a list left open when the tab is closed is saved as display stack [Trading Station, ASSET_SELECT_LIST_PANEL] plus its slot, but the flag of the list itself (NETWORK_LIST ...) is not saved, so after a login the container comes back with no child, draws nothing, and hides the tab under it.
  // While the list container shows and no list is the active child, the wallet opens the list it was opened for (the saved slot), else the account list. It waits a moment first and then checks again: a list being CLOSED normally closes its child, its panel and its container one after another, and must not be mistaken for an empty one and reopened.
  // 2026-12-23 (owner: after unlock the Send list came back as the recipient list; dump: the guard never fired): after a login activeTab is only a guess (lastKnownTabRef restarts on its default while a list covers the tabs), so "this is the Send picker" is also read from what the list was opened for: the saved owner / slot 'sendRecipient'
  const listWasOpenedForSend = () => activeListPanelStore.getPersisted()?.ownerId === 'sendRecipient' || activeListPanelStore.get()?.ownerId === 'sendRecipient' || activeListPanelStore.getWalletListSelectionSlot() === 'sendRecipient';
  const emptyListState = useRef({ listPanelOpen, activeChild, slot: activeListModeLocal, setActiveList, openPanel, tab: activeTab });
  emptyListState.current = { listPanelOpen, activeChild, slot: activeListModeLocal, setActiveList, openPanel, tab: activeTab };
  useEffect(() => {
    if (!listPanelOpen || activeChild) return;
    const timer = setTimeout(() => {
      const now = emptyListState.current;
      if (!now.listPanelOpen || now.activeChild) return;
      // 1) the wallet's own slot (it also restores that list's parameters), 2) the nested list that was saved as open (a list a panel opened, such as a token list), 3) the account list
      const child = activeListPanelStore.getPersistedChild();
      const savedChild = child != null && (ACTIVE_LIST_PANEL_MODES as readonly string[]).includes(child as string) ? (child as PanelName) : null;
      if (now.slot) {
        engineTrace('MeritWallet:listChildRestored', { from: 'slot', slot: now.slot });
        now.setActiveList(now.slot);
      } else if (savedChild != null && (now.tab === 'SEND' || listWasOpenedForSend()) && (savedChild === 'ACCOUNT_RECIPIENT_LIST' || savedChild === 'ACCOUNT_LIST')) {
        // 2026-12-23 (owner: after a login the Send tab showed the Sponsor tab's recipient list): under the Send tab a saved recipient list is the Send picker, opened its normal way so its title, address panel and parameters come with it
        engineTrace('MeritWallet:listChildRestored', { from: 'savedChild->sendRecipient', child: savedChild, tab: now.tab });
        now.setActiveList('sendRecipient');
      } else if (savedChild != null) {
        engineTrace('MeritWallet:listChildRestored', { from: 'savedChild', child: savedChild, tab: now.tab });
        now.openPanel(savedChild, 'MeritWallet:listChildRestored');
      } else {
        engineTrace('MeritWallet:listChildRestored', { from: 'default', opened: 'account' });
        now.setActiveList('account');
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [listPanelOpen, activeChild]);
  // 2026-12-23 (owner: the Send tab showed "Select Active Recipient Account" after a login; dump: ACCOUNT_RECIPIENT_LIST open under SEND, no restore trace): the display stack saves the panel (RECIPIENT_SELECT_LIST_PANEL) but not which list was inside it, and the panel comes back with its FIRST child, the Sponsor tab's recipient list. Under the Send tab that list is never right: the Send picker is the one to show.
  useEffect(() => {
    if (activeChild !== 'ACCOUNT_RECIPIENT_LIST') return;
    const forSend = activeTab === 'SEND' || listWasOpenedForSend();
    engineTrace('MeritWallet:sendTabWrongList', { tab: activeTab, child: activeChild, forSend, owner: activeListPanelStore.getPersisted()?.ownerId ?? null, slot: activeListPanelStore.getWalletListSelectionSlot() ?? null, fix: forSend ? 'setActiveList(sendRecipient)' : 'none (not the Send picker)' });
    if (!forSend) return;
    setActiveList('sendRecipient');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activeChild]);
  // A header chevron TOGGLES its list: down opens it (pushes the display stack), up closes it (pops it). Open = the local mode OR the tree flag of the list id (a host may have opened it through the tree).
  const toggleList = (mode: Exclude<ActiveListMode, null>) => {
    // open means the list is SHOWING (its panel open AND this mode active), not that the mode's own flag is set: the flag outlives a tab switch now (closing a panel closes just that panel)
    if (activeListMode === mode || activeChild === listPanelIdFor(mode)) setActiveList(null);
    else setActiveList(mode);
  };
  // 2026-09-16, on live report ("selecting a token from the logo.png,
  // nothing is returned to [the Swap tab]... same case for all tab
  // selectdropdowns") — the actual "commit this pick" step every list
  // row's onSelect was still missing (see closeListOverlay's own doc
  // comment below — true when written, now finally closed): picking a
  // token/recipient closed the overlay but never told the tab panel WHAT
  // was picked, because TradingStationPanel/SendTabPanel/SponsorshipPanel
  // never received anything beyond their own onXxxClick openers. Those
  // panels' own sellSymbol/buySymbol/sendTokenSymbol/recipientSymbol (etc.)
  // props already exist and are already real, controlled display fields
  // (see ExchangeTradingPair.tsx/SendTabPanel.tsx/SponsorshipPanel.tsx) —
  // this was purely a missing "remember the pick, feed it back down" step,
  // not new UI. Keyed by ActiveListMode so each of the six pickable slots
  // (sell/buy/send token, send/sponsor recipient, sponsor pay-token) keeps
  // its own independent selection — picking a sell token must never
  // overwrite what's shown in the buy slot.
  type PickableSlot = 'sellToken' | 'buyToken' | 'sendToken' | 'sendRecipient';
  interface PickedEntry {
    symbol?: string;
    name?: string;
    address?: string;
    iconSrc?: string;
    /** 2026-09-23, Stage 39 — token decimals, threaded from the token-list
     *  row so an ERC20 send has a correct amount-to-wei source at submit
     *  time (Stage 32 previously had no correct source and rejected
     *  `tokenAddress` outright). Undefined for non-token picks (accounts have
     *  no decimals concept) — harmless passthrough for those slots. */
    decimals?: number;
  }
  const [pickedSelections, setSelections] = useState<Partial<Record<PickableSlot, PickedEntry>>>({});
  // 2026-12-27 (owner: the Send recipient was not kept on reload): the recipient picked on the Send tab is saved in the exchange context (sendRecipientAddress, the same write the web Send tab makes), so a reload reads it back here when nothing was picked in this session
  const savedSendRecipient = useExchangeContext().exchangeContext?.apiCoreSyncedMembers?.accounts?.sendRecipientAddress;
  const selections: Partial<Record<PickableSlot, PickedEntry>> = pickedSelections.sendRecipient || !savedSendRecipient?.address
    ? pickedSelections
    : { ...pickedSelections, sendRecipient: { symbol: savedSendRecipient.symbol, name: savedSendRecipient.name, address: savedSendRecipient.address, iconSrc: savedSendRecipient.logoURL } };
  // 2026-10-09 -- the Send tab starts on the network's native token (the web app's Send tab shows ETH until another token is picked): the native row of the token list
  // when it has one, otherwise a plain entry built from the active network's symbol.
  const NATIVE_SEND_ADDRESS = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';
  // 2026-10-11 -- the chain's native token record (bundled in the extension) names the token when the list has no native row, ahead of the network's own symbol (HH_BASE on the fork).
  const nativeMeta = useNativeToken();
  // 2026-11-29 (owner: the Settings section): the wallet's default values, kept on this device, filled from the network when the page loads
  const [appChainId] = useAppChainId();
  const walletDefaults = useWalletDefaults();
  const { exchangeContext: defaultsContext } = useExchangeContext();
  // the Settings section shows the saved defaults; the network's name, symbol and image are read from the network list as it is now (the image is large and is not saved with the defaults)
  const settingsView = (() => {
    const v = defaultsViewFor(walletDefaults.defaults, appChainId);
    const row = v.network ? (resolvedNetworkRows ?? []).find((r) => Number(r.id) === v.network!.chainId) : undefined;
    // an image is not saved with a default (it can be large): a token's is read from the token list as it is now, the active account's from the wallet's own profile
    const tokenLogo = (e: typeof v.swapSellTokenContract) => {
      if (!e || e.logoURL) return e;
      const r = (resolvedTokenRows ?? []).find((t) => String(t.address ?? '').toLowerCase() === e.address.toLowerCase());
      return r ? { ...e, logoURL: r.iconSrc, symbol: e.symbol ?? r.symbol, name: e.name ?? r.name } : e;
    };
    // an account default shows the account's own name, symbol and image, read from the list of accounts as it is now (they are not saved with the default)
    const accountFrom = (e: typeof v.activeAccount) => {
      if (!e) return e;
      const same = (a: string | undefined) => !!a && a.toLowerCase() === e.address.toLowerCase();
      const profile = activeProfileRef.current;
      const found = settingsAccountsRef.current.find((a) => same(a.address)) ?? (same(profile?.address) ? { address: e.address, name: profile?.name, symbol: profile?.symbol, logoURL: profile?.logoURL } : undefined);
      // the account's own details as they are now win over what was saved when it was picked (a profile can be read, or renamed, after that); a saved "N/A" is no detail
      const real = (v: string | undefined) => (v && v.trim() && v.trim().toUpperCase() !== 'N/A' ? v : undefined);
      return found ? { ...e, name: real(found.name) ?? e.name, symbol: real(found.symbol) ?? e.symbol, logoURL: e.logoURL ?? found.logoURL } : e;
    };
    const withNetwork = v.network && row ? { ...v.network, name: v.network.name ?? row.name, symbol: v.network.symbol ?? row.symbol, logoURL: v.network.logoURL ?? row.iconSrc } : v.network;
    return { ...v, network: withNetwork, activeSpCoinAddress: tokenLogo(v.activeSpCoinAddress), swapSellTokenContract: tokenLogo(v.swapSellTokenContract), swapBuyTokenContract: tokenLogo(v.swapBuyTokenContract), activeAccount: accountFrom(v.activeAccount), recipientAccount: accountFrom(v.recipientAccount), agentAccount: accountFrom(v.agentAccount) };
  })();
  const nativeSendEntry = useMemo<PickedEntry>(() => {
    const row = (resolvedTokenRows ?? []).find((r) => String(r.address ?? '').toLowerCase() === NATIVE_SEND_ADDRESS.toLowerCase());
    const network = (resolvedNetworkRows ?? []).find((r) => r.isActive);
    return {
      symbol: row?.symbol ?? nativeMeta?.symbol ?? network?.symbol ?? 'ETH',
      name: row?.name ?? nativeMeta?.name,
      address: NATIVE_SEND_ADDRESS,
      iconSrc: row?.iconSrc,
      decimals: 18,
    };
  }, [resolvedTokenRows, resolvedNetworkRows, nativeMeta]);
  const sendTokenEntry: PickedEntry = sendTokenContract
    ? { symbol: sendTokenContract.symbol, name: sendTokenContract.name, address: sendTokenContract.address as string, iconSrc: sendTokenContract.logoURL, decimals: sendTokenContract.decimals }
    : nativeSendEntry;
  // until one is picked the Send token is the network's native token; it is stored, so the context shows it (a chain change clears it and this writes the new chain's)
  useEffect(() => {
    if (!sendTokenContract && nativeMeta) setSendTokenContract(nativeMeta as TokenContract);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendTokenContract, nativeMeta?.address, nativeMeta?.chainId]);
  // 2026-10-30, on request ("animate the Send tab like you animated the Swap tab with the step tab on") - with the Steps checkbox checked the
  // Send click opens the step popup (Confirm Send -> Send Complete, with the receipt behind a scroll) instead of sending at once. A plain
  // transfer has no approve stage. The popup's state lives in plainSendStepStore (reading the receipt opens MESSAGE_PANEL).
  const plainSend = React.useSyncExternalStore(plainSendStepStore.subscribe, plainSendStepStore.getSnapshot, plainSendStepStore.getServerSnapshot);
  const sendRecipientProfile = {
    address: selections.sendRecipient?.address,
    name: selections.sendRecipient?.name,
    symbol: selections.sendRecipient?.symbol,
    logoURL: selections.sendRecipient?.iconSrc,
  };
  // The real send. deferReceipt: keep the success receipt for the popup's scroll instead of opening MESSAGE_PANEL; a failure always opens it.
  const performSend = async (deferReceipt: boolean): Promise<boolean> => {
    if (!onSendSubmit) return false;
    const params = {
      recipientAddress: selections.sendRecipient?.address,
      tokenAddress: sendTokenEntry.address,
      decimals: sendTokenEntry.decimals,
      tokenSymbol: sendTokenEntry.symbol,
      amount: sendAmount ?? '',
    };
    const result = await Promise.resolve(onSendSubmit(params));
    if (!result) return false;
    const receipt = buildSendReceipt({
      result,
      amount: params.amount,
      tokenSymbol: params.tokenSymbol ?? '',
      tokenAddress: isNativePlaceholder(params.tokenAddress) ? undefined : params.tokenAddress,
      from: activeProfileRef.current,
      to: sendRecipientProfile,
    });
    // A confirmed send clears the amount; a failed one leaves everything as it was.
    if (result.ok) onSendAmountChange?.('');
    if (deferReceipt && result.ok) {
      plainSendStepStore.set({ receipt, phase: 'done' });
      return true;
    }
    showReceipt(receipt, 'MeritWallet:send');
    return result.ok;
  };
  const startSend = () => {
    if (stepThroughApprovalStore.get()) {
      plainSendStepStore.set({ open: true, phase: 'confirm', viewing: false, viewingSeen: false, receipt: null, scrollRead: false });
      return;
    }
    void performSend(false);
  };
  const confirmSendStep = async () => {
    if (plainSendStepStore.get().phase === 'confirm') {
      const ok = await performSend(true);
      if (!ok) plainSendStepStore.close(); // a failure has already opened its error receipt
      return;
    }
    plainSendStepStore.close(); // done: the "Send Complete" button
  };
  const showSendStepReceipt = () => {
    const saved = plainSendStepStore.get().receipt as Parameters<typeof showReceipt>[0] | null;
    if (saved) showReceipt(saved, 'MeritWallet:send');
    plainSendStepStore.set({ scrollRead: true, viewing: true, viewingSeen: false });
  };
  // Reading the receipt hides the popup until MESSAGE_PANEL closes again, then it comes back exactly as it was.
  useEffect(() => {
    if (!plainSend.viewing) return;
    if (messageVisible) {
      if (!plainSend.viewingSeen) plainSendStepStore.set({ viewingSeen: true });
      return;
    }
    if (plainSend.viewingSeen) plainSendStepStore.set({ viewing: false, viewingSeen: false });
  }, [plainSend.viewing, plainSend.viewingSeen, messageVisible]);
  const sendStepElement = (
    <StakeConfirmPopup
        isOpen
        inline
        mode="SPONSOR"
        isSpCoin={false}
        sendOnly
        payTokenContract={{ address: sendTokenEntry.address ?? '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE', chainId, symbol: sendTokenEntry.symbol, name: sendTokenEntry.name, decimals: sendTokenEntry.decimals, logoURL: sendTokenEntry.iconSrc } as unknown as TokenContract}
        activeAccount={toMessageAccount(activeProfileRef.current)}
        recipientAccount={toMessageAccount(sendRecipientProfile)}
        hasAgent={false}
        swapReceiptReady={plainSend.phase === 'done'}
        swapReceiptKept={plainSend.phase === 'done'}
        swapScrollRead={plainSend.scrollRead}
        onShowSwapReceipt={showSendStepReceipt}
        onCancel={() => plainSendStepStore.close()}
        onConfirm={() => {
          void confirmSendStep();
        }}
        chainId={chainId}
    />
  );
  useStepPanel({
    element: sendStepElement,
    showing: plainSend.open && !plainSend.viewing,
    over: !plainSend.open,
    onPanelClosed: () => plainSendStepStore.close(),
    invoker: 'MeritWallet:sendStep',
  });
  // 2026-10-11 (row 13): a list the shared panels opened through the panel tree (pay token, recipient, agent); the host's listHost renders it.
  useApprovalMessagePanel();
  const panelTreeListOpen = usePanelVisible('ASSET_SELECT_LIST_PANEL');
  // sharedListHost itself (it needs renderNetworkList/renderAccountManagement,
  // defined further down near where they used to live as listOverlay's own
  // 'account'/'network' branches) is declared below, after those two
  // functions — see its own doc comment there.
  // 2026-10-13 (owner request): the wallet pill belongs to the Add a Wallet/Account menu (ADD_WALLET_ACCOUNT: Create Account, Import, Connect), where it picks the wallet the account is added to, and to the wallet list
  // it opens (WALLET_LIST_SELECT_PANEL). It is NOT on the account list itself or on the tab pages.
  const addMenuVisible = usePanelVisible('ADD_WALLET_ACCOUNT');
  // 2026-10-13 (owner report): the back arrow on the Add / Manage Wallets and Accounts pages must pop the display stack one screen at a time (leaf -> menu -> account list). It used to close the list host first
  // (activeListMode), leaving the menu title over an empty body, and only the second press left.
  const importWalletLeafVisible = usePanelVisible('IMPORT_A_WALLET');
  const importWalletPanelLeafVisible = usePanelVisible('IMPORT_WALLET');
  // 2026-11-20 (owner request): the Import Network page, a leaf of NETWORK_LIST opened by the Import Network button under the network list
  const importNetworkVisible = usePanelVisible('IMPORT_NETWORK');
  // 2026-12-04 (owner): the passkey and authenticator setup pages, pushed on the display stack from Wallet Security's sign-in options
  const securityPasskeyVisible = usePanelVisible('SECURITY_PASSKEY_PANEL');
  const securityAuthenticatorVisible = usePanelVisible('SECURITY_AUTHENTICATOR_PANEL');
  const passwordSettingsVisible = usePanelVisible('PASSWORD_SETTINGS');
  const recoverySettingsVisible = usePanelVisible('RECOVERY_SETTINGS');
  const recoveryCodeVisible = usePanelVisible('RECOVERY_CODE_SETTINGS');
  const recoveryFileVisible = usePanelVisible('RECOVERY_FILE_SETTINGS');
  const recoveryPasskeyVisible = usePanelVisible('RECOVERY_PASSKEY_SETTINGS');
  const recoveryQuestionsVisible = usePanelVisible('RECOVERY_QUESTIONS_SETTINGS');
  const securitySetupVisible = securityPasskeyVisible || securityAuthenticatorVisible || passwordSettingsVisible || recoverySettingsVisible || recoveryCodeVisible || recoveryFileVisible || recoveryPasskeyVisible || recoveryQuestionsVisible;
  const openSecuritySetup = (which: SecuritySetupKind) => openPanel(which === 'totp' ? 'SECURITY_AUTHENTICATOR_PANEL' : which === 'password' ? 'PASSWORD_SETTINGS' : which === 'recovery' ? 'RECOVERY_SETTINGS' : which === 'code' ? 'RECOVERY_CODE_SETTINGS' : which === 'file' ? 'RECOVERY_FILE_SETTINGS' : which === 'passkeyRecovery' ? 'RECOVERY_PASSKEY_SETTINGS' : which === 'questions' ? 'RECOVERY_QUESTIONS_SETTINGS' : 'SECURITY_PASSKEY_PANEL', 'MeritWallet:securitySetup:open');
  useEffect(() => registerRecoveryFileOpener(() => openSecuritySetup('file')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);
  useEffect(() => registerRecoveryPasskeyOpener(() => openSecuritySetup('passkeyRecovery')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);
  useEffect(() => registerRecoveryQuestionsOpener(() => openSecuritySetup('questions')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);
  useEffect(() => registerPhraseFreeOpener(() => openSecuritySetup('recovery')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);
  // the recovery check boxes in Wallet Security open the Recovery Settings page
  useEffect(() => registerRecoveryOpener(() => openSecuritySetup('code')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);
  // the chain id being edited from a row's menu (Edit); null: the page adds a new network
  const [editingChainId, setEditingChainId] = useState<number | null>(null);
  const importAccountLeafVisible = usePanelVisible('IMPORT_AN_ACCOUNT');
  const createAccountLeafVisible = usePanelVisible('CREATE_ACCOUNT');
  const walletListLeafVisible = usePanelVisible('WALLET_LIST_SELECT_PANEL');
  const addFlowTop: PanelName | undefined = importWalletPanelLeafVisible
    ? 'IMPORT_WALLET'
    : walletListLeafVisible
    ? 'WALLET_LIST_SELECT_PANEL'
    : importWalletLeafVisible
    ? 'IMPORT_A_WALLET'
    : importAccountLeafVisible
      ? 'IMPORT_AN_ACCOUNT'
      : createAccountLeafVisible
        ? 'CREATE_ACCOUNT'
        : addMenuVisible
          ? 'ADD_WALLET_ACCOUNT'
          : undefined;

  // 2026-10-03 — token balances (see fetchBalance's doc comment). The active
  // account is read straight off the resolved groups here because the tab bodies
  // below are built before activeAccountEntry is derived.
  const activeBalanceAccount = (resolvedAccountGroups ?? SAMPLE_ACCOUNT_GROUPS)
    .flatMap((group) => group.accounts)
    .find((account) => account.isActive)?.address;
  // 2026-10-05 — every row (this component's own AND any a host renders inside overlayHost) reads the same
  // fetcher + account through this context; see walletBalance.tsx.
  const walletBalanceValue = useMemo(
    () => ({ fetchBalance, accountAddress: activeBalanceAccount, refreshToken }),
    [fetchBalance, activeBalanceAccount, refreshToken],
  );
  const { balance: sendBalance, loading: sendBalanceLoading } = useFetchedBalanceResult(fetchBalance, sendTokenEntry.address, activeBalanceAccount, refreshToken);
  // The recipient's balance of the token being sent (the Recipient row's line, as in the web Send tab).
  const { balance: recipientSendBalance, loading: recipientBalanceLoading } = useFetchedBalanceResult(fetchBalance, sendTokenEntry.address, selections.sendRecipient?.address, refreshToken);
  const { balance: sellBalance, loading: sellBalanceLoading } = useFetchedBalanceResult(fetchBalance, sellTokenContract?.address, activeBalanceAccount, refreshToken);
  const { balance: buyBalance, loading: buyBalanceLoading } = useFetchedBalanceResult(fetchBalance, buyTokenContract?.address, activeBalanceAccount, refreshToken);
  // While a read is unresolved the text is just "Balance: " and the row shows a spinner (2026-10-30), instead of a bare "—".
  const fetchedSellBalanceText = sellBalanceLoading ? 'Balance: ' : fetchedBalanceText(fetchBalance, sellBalance, sellTokenContract?.decimals ?? 18);
  const fetchedBuyBalanceText = buyBalanceLoading ? 'Balance: ' : fetchedBalanceText(fetchBalance, buyBalance, buyTokenContract?.decimals ?? 18);
  // 2026-10-27 (owner report) — on-screen balance text stays plain
  // "Balance: X"; the richer "${symbol} Balance: X" still shows on hover,
  // via these separate *Title* variables (TradeAmountRow's own doc comment
  // has the full reasoning).
  const fetchedSellBalanceTitle = sellTokenContract?.symbol && fetchedSellBalanceText ? `${sellTokenContract.symbol} ${fetchedSellBalanceText}` : undefined;
  const fetchedBuyBalanceTitle = buyTokenContract?.symbol && fetchedBuyBalanceText ? `${buyTokenContract.symbol} ${fetchedBuyBalanceText}` : undefined;
  // The Send button's text and readiness are the shared computeSendButton (spcoin-panels), the same rules and the same button the web app's Send tab uses.
  const sendDecimals = sendTokenEntry.decimals ?? 18;
  const sendHasRecipient = Boolean(selections.sendRecipient?.address);
  const sendBalanceText = sendBalanceLoading ? 'Balance: ' : fetchedBalanceText(fetchBalance, sendBalance, sendDecimals);
  const sendBalanceTitle = sendTokenEntry.symbol && sendBalanceText ? `${sendTokenEntry.symbol} ${sendBalanceText}` : undefined;
  const recipientBalanceText = recipientBalanceLoading ? 'Balance: ' : fetchedBalanceText(fetchBalance, recipientSendBalance, sendDecimals);
  const recipientBalanceTitle = sendTokenEntry.symbol && recipientBalanceText ? `${sendTokenEntry.symbol} ${recipientBalanceText}` : undefined;

  // 2026-09-30, real bug fix (live report — "balanceOf... not working" /
  // "cannot type input in the Amount field" on the SWAP tab). Root cause:
  // unlike SEND/SPONSOR (real amount state + real onSubmit wired in
  // stage 5), the SWAP tab's TradingStationPanel was only ever given
  // token symbol/address/icon — ExchangeTradingPair already supports
  // sellAmount/onSellAmountChange/sellBalanceText (and the buy-side
  // equivalents), nothing had ever wired them.
  //
  // 2026-09-30, Stage B (real 0x/Uniswap trade buttons) — kept as LOCAL
  // TEXT state (not a MeritWalletProps prop) so the input can hold exactly
  // what the user typed, including transient states a bigint round-trip
  // can't represent ("12.", ".5") — but every valid keystroke ALSO parses
  // to a bigint and pushes into the real, shared ExchangeContext via
  // useSellAmount()/useBuyAmount() (same real hooks ExchangeButton.tsx's
  // real trade execution reads sellAmount/buyAmount FROM). Required for
  // correctness now that this component renders the real ConnectTradeButton
  // (below): without this, a real trade would execute against whatever
  // stale amount happened to already be in the shared context (possibly
  // 0, possibly left over from the main page's own Swap tab), not what the
  // user actually typed in Merit Wallet. parseDecimalAmount returns
  // undefined (skips the context push, keeps the local text as typed) for
  // any not-yet-a-full-number input — never throws, never blocks typing.
  const [sellAmountText, setSellAmountText] = useState('');
  const [buyAmountText, setBuyAmountText] = useState('');
  const [sellAmountContext, setSellAmountContext] = useSellAmount();
  const [buyAmountContextValue, setBuyAmountContext] = useBuyAmount();
  const sellDecimals = sellTokenContract?.decimals ?? 18;
  const buyDecimals = buyTokenContract?.decimals ?? 18;
  const sellTypingUntilRef = useRef(0);
  const buyTypingUntilRef = useRef(0);

  // one typed target at a time: another engine's typed amount sizes the pay side now
  useYieldDirectionToOtherTarget();
  const setSellAmount = (text: string) => {
    sellTypingUntilRef.current = Date.now() + TYPING_GRACE_MS;
    announceTargetEngine('sell', undefined, text);
    setSellAmountText(text);
    const parsed = parseDecimalAmount(text, sellDecimals);
    if (parsed !== undefined) {
      // 2026-12-08 (owner: typing a Zero X receive amount changed nothing): a typed pay amount sizes the receive side (exact in), a typed receive amount sizes the pay side (0x exact out); the shared rows (BuySelectPanelLayoutContainer) always set this, the wallet's own handlers did not
      if (tradeDirection !== TRADE_DIRECTION.SELL_EXACT_OUT) setTradeDirection(TRADE_DIRECTION.SELL_EXACT_OUT);
      setSellAmountContext(parsed);
    }
  };
  const setBuyAmount = (text: string) => {
    buyTypingUntilRef.current = Date.now() + TYPING_GRACE_MS;
    announceTargetEngine('zeroX', sellAmountContext, text);
    setBuyAmountText(text);
    const parsed = parseDecimalAmount(text, buyDecimals);
    if (parsed !== undefined) {
      if (tradeDirection !== TRADE_DIRECTION.BUY_EXACT_IN) setTradeDirection(TRADE_DIRECTION.BUY_EXACT_IN);
      setBuyAmountContext(parsed);
    }
  };

  // 2026-10-27 (owner report, live screenshot — Trace Log showed
  // sellTokenContract.amount already back at 0 after a Uniswap swap
  // succeeded, but the "You Exactly Pay" box kept showing the pre-swap
  // amount) — root cause: both hooks above used to discard the live
  // context value (`const [, setSellAmountContext] = useSellAmount()`),
  // so an external reset (UniSelectPanelLayoutContainer's setSwapState,
  // on swap success) updated the real ExchangeContext but this panel's own
  // local sellAmountText/buyAmountText strings — the only thing the input
  // actually renders — had no path back to it; they only ever got written
  // by the user's own typing (setSellAmount/setBuyAmount above). Same
  // resync-with-retry pattern as spcoin-panels' SellSelectPanelLayoutContainer.tsx
  // (that file's own 2026-10-27 fix for the identical bug one layer down):
  // a grace window protects an in-flight keystroke from being overwritten
  // by a stale/concurrent context read, and a retryTick forces one more
  // pass once that window closes instead of silently skipping forever.
  const [sellRetryTick, setSellRetryTick] = useState(0);
  const [buyRetryTick, setBuyRetryTick] = useState(0);

  useEffect(() => {
    if (isIntermediateDecimal(sellAmountText)) return undefined;
    const remaining = sellTypingUntilRef.current - Date.now();
    if (remaining > 0) {
      const timer = setTimeout(() => setSellRetryTick((t) => t + 1), remaining);
      return () => clearTimeout(timer);
    }
    const formatted = clampDisplay(formatUnits(sellAmountContext ?? 0n, sellDecimals), maxInputSz);
    if (sellAmountText !== formatted) setSellAmountText(formatted);
    return undefined;
  }, [sellAmountContext, sellDecimals, sellAmountText, sellRetryTick]);

  useEffect(() => {
    if (isIntermediateDecimal(buyAmountText)) return undefined;
    const remaining = buyTypingUntilRef.current - Date.now();
    if (remaining > 0) {
      const timer = setTimeout(() => setBuyRetryTick((t) => t + 1), remaining);
      return () => clearTimeout(timer);
    }
    const formatted = clampDisplay(formatUnits(buyAmountContextValue ?? 0n, buyDecimals), maxInputSz);
    if (buyAmountText !== formatted) setBuyAmountText(formatted);
    return undefined;
  }, [buyAmountContextValue, buyDecimals, buyAmountText, buyRetryTick]);

  // Real balance TEXT is a caller-supplied prop (sellBalanceText/
  // buyBalanceText on MeritWalletProps), NOT fetched here directly.
  // @sponsorcoin/spcoin-exchange-engine's useGetBalance internally calls
  // wagmi's usePublicClient(), which THROWS without a real WagmiProvider
  // ancestor — real risk caught before shipping: the extension's
  // sidepanel.ts has no wagmi wiring at all, so calling that hook
  // unconditionally in THIS always-shared component would crash the
  // extension's entire Merit Wallet the moment it mounted, regardless of
  // any `enabled:false` guard (Rules of Hooks means the hook itself still
  // runs). The web app's own wrapper IS wagmi-wrapped and calls
  // useGetBalance safely there instead, feeding the formatted result back
  // down as a plain string — same shape as onSendSubmit/sendAmount: real,
  // wagmi/web-app-only logic stays in the wrapper. The wrapper reads WHICH
  // token to fetch a balance for directly off the same shared
  // ExchangeContext (useSellTokenContract/useBuyTokenContract, sourced once
  // near usePanelTree() above) instead of a callback prop — see that
  // declaration's own doc comment.
  // Separate from activeListMode — this is a DETAIL view (one account,
  // read-only), not a list to pick from, and can be reached from a
  // different trigger (the avatar icon, not the row/chevron). Null when
  // closed; a real address string while showing that account's details.
  // 2026-11-11 (owner): the account whose details show is the SELECTED account of ExchangeContext (persisted, cleared when the account is removed or the details are left), no longer a local state that was forgotten whenever the details panel hid.
  const [selectedAccount, setSelectedAccount] = useSelectedAccount();
  // 2026-12-15 (owner: each stack entry carries its own data): the account of the detail entry on the active tab's stack; the selected account (one shared value) is only the fallback for an open that carried no data.
  const accountEntryAddress = useTopPanelEntryData<{ address?: string }>(['ACCOUNT_PANEL', 'AGENT_PANEL', 'SPONSOR_PANEL', 'RECIPIENT_PANEL', 'STAKED_RECIPIENT_PANEL'])?.address;
  const openedFromHeader = !!useTopPanelEntryData<{ walletAccount?: boolean }>(['SPONSOR_PANEL'])?.walletAccount;
  const accountDetailAddress: string | null = accountEntryAddress ? String(accountEntryAddress) : selectedAccount?.address ? String(selectedAccount.address) : null;
  const latestSelectedRef = useRef<string | null>(null);
  const setAccountDetailAddress = (address: string | null) => {
    latestSelectedRef.current = address ? address.toLowerCase() : null;
    if (!address) {
      setSelectedAccount(undefined);
      return;
    }
    setSelectedAccount(buildSpCoinAccount({ address }));
    // the full record (name, symbol, logo) a moment later, unless another account was selected meanwhile
    void hydrateAccountFromAddress(address as `0x${string}`, { fallbackStatus: STATUS.INFO }).then((hydrated) => {
      if (latestSelectedRef.current === address.toLowerCase()) setSelectedAccount(hydrated);
    }).catch(() => undefined);
  };
  // 2026-11-08 (owner): the group of the row the details were opened from (the same address can be in two groups)
  const [accountDetailGroup, setAccountDetailGroup] = useState<string | null>(null);
  // 2026-12-31 (owner): the panel title is the account type shown and nothing else ("Sponsor Account Details"): no wallet name, no Local/Remote
  const shownAccountType = React.useSyncExternalStore(subscribeShownAccountType, getShownAccountType, getShownAccountType);
  const accountDetailVisible = usePanelVisible('ACCOUNT_PANEL') && assetRadioOpen;
  // The role detail panels (an agent, a sponsor, a recipient) show the same account detail screen for the account the exchange context holds in that role.
  const agentPanelVisible = usePanelVisible('AGENT_PANEL') && assetRadioOpen;
  const sponsorPanelVisible = usePanelVisible('SPONSOR_PANEL') && assetRadioOpen;
  // 2026-12-16 (owner: a right click on a list image, then back, left a blank page): both hooks are called on every render; `a() || b()` skipped the second one whenever the first was open, so React saw a different hook count and the whole wallet unmounted.
  const recipientPanelOpen = usePanelVisible('RECIPIENT_PANEL');
  const stakedRecipientPanelOpen = usePanelVisible('STAKED_RECIPIENT_PANEL');
  const recipientPanelVisible = (recipientPanelOpen || stakedRecipientPanelOpen) && assetRadioOpen;
  const { exchangeContext: roleContext } = useExchangeContext();
  const [activeAccountForDetail] = useActiveAccount();
  // 2026-12-21 (owner: show the parms of a stack entry): the account detail entry on top of the stack shows which account it holds (the Test page's displayStacks and the ladybug dump print it). The entry can carry no data of its own (the avatar opens SPONSOR_PANEL bare), so the address is registered here under the panel actually on top.
  // the panel shows the picked account, else the active one (the header's avatar opens SPONSOR_PANEL bare)
  const shownAddress = accountDetailAddress ?? String((activeAccountForDetail as { address?: string } | undefined)?.address ?? '').trim();
  useEffect(() => {
    const top = String(displayStackIds[displayStackIds.length - 1] ?? '');
    if (!shownAddress || !['ACCOUNT_PANEL', 'AGENT_PANEL', 'SPONSOR_PANEL', 'RECIPIENT_PANEL', 'STAKED_RECIPIENT_PANEL'].includes(top)) return undefined;
    const parms = { address: shownAddress };
    setPanelParms(top, parms);
    return () => clearPanelParms(top, parms);
  }, [displayStackIds, shownAddress]);
  // Same idea, for the token-list's own info icon (Select a Token).
  // 2026-10-26 (owner decision, after a live report: right-clicking a token
  // row opened TOKEN_PANEL -- the title bar updated, correctly pushed onto
  // the displayStack -- but the content area stayed blank) --
  // tokenDetailAddress/setTokenDetailAddress removed: nothing has set it to
  // a real address since 2026-10-20 (openTokenDetail, the only caller that
  // ever did, was removed in favor of the shared package's generic row
  // click, TokenListItem.tsx's openPreview(), which sets previewToken
  // instead). Rather than resurrect a second, parallel "what token is
  // open" field -- the exact class of bug (two sources of truth drifting
  // apart) chased everywhere else in the panel tree this session -- this
  // now reads the one real source directly: the same previewToken
  // TokenPanel.tsx (the package's own, separately-mounted copy) already
  // correctly uses.
  const { previewToken, globalPreviewToken, setPreviewTokenContract } = useEntryPreviewToken();
  // 2026-11-23 (owner: the image of any token dropdown opens its asset panel on a right click / touch-and-hold): the token detail screen is drawn for TOKEN_PANEL and for each slot's own panel (the Swap tab's sell and buy token, the Sponsor tab's, the Send tab's)
  const tokenPanelOpen = usePanelVisible('TOKEN_PANEL');
  const tokenSlotPanelOpen: Array<[boolean, React.ComponentType]> = [
    [usePanelVisible('TOKEN_SELL_SWAP_PANEL'), TokenSellSwapPanel],
    [usePanelVisible('TOKEN_BUY_SWAP_PANEL'), TokenBuySwapPanel],
    [usePanelVisible('TOKEN_SELL_PANEL'), TokenSellPanel],
    [usePanelVisible('TOKEN_BUY_PANEL'), TokenBuyPanel],
    [usePanelVisible('TOKEN_SEND_PANEL'), TokenSendPanel],
  ];
  const TokenSlotScreen = tokenSlotPanelOpen.find(([open]) => open)?.[1];
  const tokenDetailVisible = (tokenPanelOpen || !!TokenSlotScreen) && assetRadioOpen;
  const previewTokenAddress = previewToken?.address ?? null;
  // Same idea, for the network-list's own icon (Select Network) — see
  // onNetworkIconClick's own doc comment for why this one needs no
  // separate "detail" data prop from the caller.
  const [, setNetworkDetailId] = useState<string | null>(null);
  const networkDetailVisible = usePanelVisible('NETWORK_PANEL') && assetRadioOpen;
  // 2026-09-21, Path A — ACCOUNT_PANEL/TOKEN_PANEL/NETWORK_PANEL are ALL
  // `MAIN_RADIO_OVERLAY_PANELS` members too (verified the same way as
  // the tab/list-overlay pieces — read `panelGroups.ts` directly), so
  // opening one radio-atomically closes whatever else was showing there
  // (a trade tab, or a list overlay's real ids) in the real engine, same
  // interaction as the list-overlay slice already found and fixed for.
  // These addresses/ids identify the selected detail record. The panel
  // tree flags below own whether their detail screens are visible.
  const openAccountDetail = (address: string, groupId?: string) => {
    setAccountDetailAddress(address);
    setAccountDetailGroup(groupId ?? null);
    setEntryData('ACCOUNT_PANEL', { address }); // this entry's own account (2026-12-15)
    openPanel('ACCOUNT_PANEL', 'MeritWallet:openAccountDetail');
  };
  // 2026-10-23 — openTokenDetail (the token-row equivalent of
  // openAccountDetail/openNetworkDetail below) removed: its only caller was
  // Merit's own "Select a Token" list rendering, replaced by the shared
  // package's generic PanelListSelectWrapper (docs/re-architect_WIP/meritFixes.txt §11),
  // which sets previewToken (usePreviewTokenContract) instead of calling
  // anything here. TOKEN_PANEL/tokenDetailVisible stay; the
  // tokenDetailAddress local state this comment used to also point to, and
  // the self-fetch hydration chain (selfTokenDetail/effectiveTokenDetail)
  // that fed the old flat TokenDetailPanel overlay, were removed 2026-10-26
  // alongside tokenDetailOverlay's own switch to TokenPanel.tsx (see that
  // variable's own doc comment) — TokenPanel hydrates itself.
  // 2026-11-11 (owner): the account dropdowns anywhere in the wallet (a right click on an avatar) open ACCOUNT_PANEL for their account through this, without making it the active one
  const openAccountDetailRef = useRef(openAccountDetail);
  openAccountDetailRef.current = openAccountDetail;
  React.useEffect(() => registerAccountDetailOpener((address) => openAccountDetailRef.current(address)), []);
  const [showTestNets, setShowTestNets] = useState(false);
  // 2026-11-20 (owner): networks that are listed but not wired into the wallet yet are hidden until this is ticked
  const [showUnconnected, setShowUnconnected] = useState(false);
  // 2026-11-20 (owner request): "Hide ToDo Networks" (the Config tab's ToDo section) removes the check box and shows none of those networks
  const hideTodoNetworks = useHideTodoNetworks();
  // 2026-11-20 (owner): in Test mode the Hardhat test network 31337 is loaded into the network list by itself (no endpoint is added when it already has one, or when the person turned it off by choosing Prod)
  const walletModeChoice = useWalletMode();
  const testMode = resolveWalletMode(walletModeChoice, !!configTestAccountsContent) === 'test';
  useEffect(() => {
    if (!testMode) return;
    const current = getNetworkConfiguration(31337);
    if (current?.rpcUrl === TEST_CHAIN_RPC) return;
    // one fixed address on every device (2026-11-21, owner: the apps must not differ); a different saved address is replaced. The server maps it to the chain.
    const run = current?.rpcUrl
      ? editNetwork(31337, { name: current.name, symbol: current.symbol, rpcUrl: TEST_CHAIN_RPC, explorerUrl: current.explorerUrl ?? '' }, { verify: false })
      : addCustomNetwork({ name: 'HardHat', symbol: 'HH_BASE', chainId: 31337, rpcUrl: TEST_CHAIN_RPC, explorerUrl: '' }, { verify: false });
    run.catch(() => undefined);
  }, [testMode]);
  // Reset Password and wallet deletion: the component draws the dialogs, the host (walletSession) supplies the calls.
  const [sessionDialog, setSessionDialog] = useState<WalletSessionDialog>(null);
  const sessionHandlers = sessionConfigHandlers(walletSession, setSessionDialog, { onResetPassword: onConfigResetPassword, onDeleteAccount: onConfigDeleteAccount, onDeleteWallet: onConfigDeleteWallet });
  const configResetPassword = sessionHandlers.onResetPassword;
  const configDeleteAccount = sessionHandlers.onDeleteAccount;
  const configDeleteWallet = sessionHandlers.onDeleteWallet;

  const handleTabClick = (tab: MenuTabKey) => {
    // Owner rule (2026-10-26): a tab click is ONLY the plain displayStack
    // push/pop rule, unconditionally, every time -- "if tab selected and is
    // on the displayStack, pop until it is on top; otherwise push it on
    // top." No "selecting the tab you're already on does nothing"
    // exception anymore (owner report: clicking Swap from "Select Network",
    // with Swap already the derived activeTab, did nothing -- the old
    // willNoOp check treated that as a no-op click, but the real rule is
    // unconditional: Swap IS on the stack, so it must pop up to it, same as
    // any other click). This also removes the onGlobalOverlay special case
    // (MERIT_INFO_PANEL/PANEL_TREE_PANEL) that existed only to patch one
    // hole in willNoOp -- with no no-op branch left, there is nothing left
    // for it to patch.
    //
    // This used to also remember and restore whatever list/detail was open
    // over each tab (docs 8.5.10, 2026-10-16, via listByTabRef/
    // detailByTabRef) -- removed after three straight bugs traced back to
    // behavior layered on TOP of the plain pop/push rule, never the rule
    // itself (confirmed correct by hand-trace every time): the old "tab
    // section" stack design, then closeActiveListPanel's own stale
    // restore, then that remember-and-reopen feature itself re-pushing a
    // list moments after validateTab had already popped it off correctly.
    panelTreeTrace('MeritWallet:handleTabClick', {
      tab,
      activeTab,
      activeMainOverlay: activeMainOverlay != null ? activeMainOverlay : null,
    });
    restoreTabAfterMessageRef.current = null; // the user chose a tab: no automatic restore of the one before a message
    tabBeforeMessageRef.current = null;
    openPanel(TAB_PANEL_IDS[tab], 'MeritWallet:handleTabClick');
    // 2026-11-01 (owner rule: "closing a radio panel, or any other panel, closes just that panel, nothing else") -- a tab switch only
    // closes the panels the plain pop/push rule above closes (ASSET_SELECT_LIST_PANEL goes off the stack). The list's own ACTIVE_LIST_PANEL,
    // its open mode (NETWORK_LIST, ...) and the selection slot are left exactly as they were, so going back shows the list as it was left.
    // This used to call closeActiveListPanel(..., { keepContainer: true }) here, which wiped them.
  };
  // The selected detail record is data tied to its panel: it goes when the panel closes, not when the tab changes.
  // 2026-11-11 (owner report: Remove opened its confirmation in MESSAGE_PANEL, backing out showed the ACTIVE account's details instead of the account that was open): the confirmation hides the details panel while it is up, and this used to forget
  // which account was open at that moment. While the message is up the record is kept; it goes only when neither the details nor a message are showing, and a beat later, so that going back (the message closes and the details open in the same breath)
  // finds it still there.
  const accountDetailVisibleRef = useRef(accountDetailVisible);
  accountDetailVisibleRef.current = accountDetailVisible;
  useEffect(() => {
    if (accountDetailVisible || messageVisible) return undefined;
    const timer = setTimeout(() => {
      if (accountDetailVisibleRef.current) return;
      setAccountDetailGroup(null);
    }, 60);
    return () => clearTimeout(timer);
  }, [accountDetailVisible, messageVisible]);
  // 2026-10-26 (owner report, trace-confirmed: right-clicking a token row
  // still showed a blank body even after tokenDetailOverlay was switched to
  // read previewToken) -- a plain `!tokenDetailVisible` check (this
  // effect's own first version) fires on the VERY FIRST render after
  // openPreview() sets previewToken, before TOKEN_PANEL's own visibility
  // write has landed (that's a SEPARATE, later-scheduled write --
  // schedule(), panelTreeDebug.ts, never batches). At that instant
  // tokenDetailVisible still reads false, so this effect saw "not open,
  // but there's a preview token -- must be stale" and cleared it
  // immediately, before tokenDetailVisible ever got the chance to become
  // true. By the time it did, previewToken was already gone again -- the
  // two conditions tokenDetailOverlay needs were never true at the same
  // moment. Same fix TokenPanel.tsx's own version of this effect already
  // uses: a wasVisible ref, so this only clears on a genuine
  // was-open-now-closed transition, never on "hasn't opened yet."
  const tokenDetailWasVisibleRef = useRef(false);
  useEffect(() => {
    const wasVisible = tokenDetailWasVisibleRef.current;
    tokenDetailWasVisibleRef.current = tokenDetailVisible;
    if (!wasVisible || tokenDetailVisible) return;
    if (globalPreviewToken) setPreviewTokenContract(undefined);
  }, [tokenDetailVisible, globalPreviewToken, setPreviewTokenContract]);
  useEffect(() => { if (!networkDetailVisible && !Object.values(getStacksByName()).some((names) => names.includes('NETWORK_PANEL'))) setNetworkDetailId(null); }, [networkDetailVisible]);

  // 2026-09-21, Path A — initialActiveTab/onActiveTabChange used to be a
  // plain "seed local state, notify on every setActiveTab" pair; now that
  // activeTab is derived from the real engine, this becomes "seed the
  // engine once on first mount if the caller asked for something other
  // than the cold-boot default (PanelBootstrap already opens
  // TRADING_STATION_PANEL/SWAP on a genuinely fresh boot, so only a
  // non-SWAP initialActiveTab needs an explicit open here)" plus "notify
  // whenever the engine's own activeTab actually changes." Guarded by a
  // ref so this fires once, not on every render.
  const didSeedInitialTab = useRef(false);
  useEffect(() => {
    if (didSeedInitialTab.current) return;
    didSeedInitialTab.current = true;
    if (initialActiveTab && initialActiveTab !== 'SWAP') {
      openPanel(TAB_PANEL_IDS[initialActiveTab], 'MeritWallet:initialActiveTab');
    }
  }, [initialActiveTab, openPanel]);
  const previousNotifiedTabRef = useRef<MenuTabKey | undefined>(undefined);
  useEffect(() => {
    if (previousNotifiedTabRef.current === activeTab) return;
    previousNotifiedTabRef.current = activeTab;
    onActiveTabChange?.(activeTab);
  }, [activeTab, onActiveTabChange]);

  const handleOpenTargetChange = (target: OpenTarget) => {
    setOpenTarget(target);
    onOpenTargetChange?.(target);
  };

  const handleMenuClick = () => {
    if (menuTabHeaderVisible) closePanel('MENU_TAB_HEADER_BAR', 'MeritWallet:hamburger:close');
    else openPanel('MENU_TAB_HEADER_BAR', 'MeritWallet:hamburger:open');
  };

  // WALLET_NETWORK_HEADER seed — this engine starts every panel at `false`
  // until something calls setVisible (see extensionPlan.txt's "Third
  // slice" entry); since this component now owns that gate internally
  // (the PanelGate below), it has to seed it itself on mount rather than
  // relying on the caller to remember to, the way sidepanel.ts used to
  // before this component became self-contained.
  //
  // 2026-09-21, Path A — moved onto the real engine's setPanelVisible
  // (writes through ExchangeContext, same real panelStore the web app
  // uses, via the single usePanelTree() call above). MANAGE_PENDING_REWARDS
  // seeded true right alongside it, same reasoning as always: with no
  // real click-driven "open" call site yet (onTogglePending isn't wired
  // to anything in this component's own composition — see
  // ManageSponsorshipsPanelProps' own doc comment), an unseeded panel
  // renders permanently hidden, not open, and the Rewards tab's table
  // shape should show fully expanded by default, matching every other
  // placeholder's own representative-state-by-default treatment.
  // MERIT_REWARDS_SUMMARY needed no such seed and no replacement — see
  // ManageSponsorshipsPanel.tsx's own header comment for why removing it
  // outright (not migrating it to a real id) was the correct fix.
  //
  // 2026-09-22 — WALLET_RADIO_PANELS seeded true right alongside them,
  // same reasoning: `defaultVisible: true` in the shared registry
  // (panelRegistry.ts/defaultPanelTree.ts) does NOT self-apply in this
  // Lite runtime the way it presumably does under the web app's own full
  // ExchangeProvider — this engine starts every panel at `false` until
  // something calls setVisible, per this effect's own header comment
  // above. Added the moment `body` started rendering through the new
  // shared `<WalletRadioPanels>` gate (see the render below) — without
  // this, the entire tab body would render permanently hidden here,
  // exactly the class of bug this same effect already exists to prevent
  // for the other two ids.
  // 2026-09-30, real bug fix (live report — "WALLET_RADIO_PANELS... does
  // not toggle to [+]"). Root cause, confirmed by tracing useSetPanelVisible
  // (spcoin-exchange-engine): setPanelVisible's useCallback depends on
  // exchangeContext directly, so its identity changes on EVERY context
  // write app-wide, not just panel-tree ones. This effect's own dependency
  // array was just [setRealPanelVisible] — meaning it re-fired on almost
  // any unrelated write while Merit Wallet stayed mounted, re-forcing all
  // four of these panels back to visible:true each time — including
  // immediately after the debug tree's own setPanelVisible(...,false)
  // close-click, so WALLET_RADIO_PANELS could never actually show closed.
  // The comments below were always describing a ONE-TIME bootstrap concern
  // ("seed the moment body starts rendering") — this was never meant to be
  // an ongoing enforcement effect, just written with an unintentionally
  // unstable dependency. hasSeededVisibilityRef makes the seed genuinely
  // one-time per mount, matching the original intent, while still
  // satisfying exhaustive-deps (setRealPanelVisible stays listed; the ref
  // guard just makes a re-invocation with a "new" identity a no-op).
  const hasSeededVisibilityRef = useRef(false);
  useEffect(() => {
    if (hasSeededVisibilityRef.current) return;
    hasSeededVisibilityRef.current = true;
    setRealPanelVisible('WALLET_NETWORK_HEADER', true);
    // 2026-10-03 — MANAGE_PENDING_REWARDS and STAKING_CONTROLLER_PANEL are NO
    // LONGER seeded true here. Both are children of a tab panel (Rewards /
    // Sponsor), and a visible child makes the ancestor rule open its parent tab,
    // so a fresh profile landed on whichever tab the last seed belonged to
    // instead of Swap — and opening that tab closed the Swap tab's whole
    // subtree, persisting its children (the sell token pill, the token logos)
    // as hidden. The extension now hydrates the registry defaults (see
    // spCoinExtension/src/panelVisibilityStorage.ts), which is also what the web
    // app starts from, so these deviations only made the two apps differ.
    setRealPanelVisible('WALLET_RADIO_PANELS', true);
  }, [setRealPanelVisible]);

  // 2026-09-15 — when a list overlay is open (see ActiveListMode's own doc
  // comment above), it replaces the active tab's own body entirely rather
  // than stacking on top of it, matching the real app's ActiveListPanel
  // (an overlay that fully owns the panel body while open, not a layered
  // popover). onSelect closes it the same way a real row pick would.
  const closeListOverlay = () => setActiveList(null);
  // 2026-11-15 (owner): the account the Rewards tab analyses; empty = follow the active account, and a switch of the active account clears the pick
  const [rewardsAccountAddress, setRewardsAccountAddress] = useState('');
  useEffect(() => setRewardsAccountAddress(''), [activeAccountAddress]);
  // the remote's account picker opens the account list by itself and closes it when the request is over
  const remoteSelectionOpen = !!remoteSelection;
  // 2026-11-06 (owner design): the selector is host state, not a panel on the stack, so it closes itself through openPanel's pre-open action: opening a tab panel ends it, like Back does (the add flow it opens from its own list does not)
  const remoteCancel = remoteSelection?.onCancel;
  useEffect(() => {
    if (!remoteCancel) return;
    return registerPreOpenAction((panelNumber) => {
      const panel = panelNumber as PanelName;
      engineTrace('remoteSelection:preOpen', { panel: panel, closesSelector: !!TAB_KEY_BY_PANEL_ID[panel] });
      if (TAB_KEY_BY_PANEL_ID[panel]) remoteCancel();
    });
  }, [remoteCancel]);
  useEffect(() => {
    // 2026-10-31 (owner report: the Connect request left the wallet on "Select Software Wallet" and no connect page opened): the selector is pushed ON TOP of whatever screen is open (remoteOverlay below wins the body); nothing is closed, so the screens underneath come back when it ends
    if (remoteSelectionOpen) setActiveList('account');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteSelectionOpen]);

  // 2026-10-23 — commitSelection (the "commit this pick" step PickableSlot's
  // own doc comment above describes) removed: its only callers were
  // buildAddressBar's own typed-address-entry preview rows, already removed
  // alongside it (docs/re-architect_WIP/meritFixes.txt §15-16) — paramsForMode below already
  // inlines the equivalent commit logic per mode, keyed on `mode` itself
  // rather than this function's activeListMode-read (see that function's
  // own doc comment for why that distinction mattered, a real stale-closure
  // bug once).

  // 2026-10-23, owner investigation (docs/re-architect_WIP/meritFixes.txt §11-12) — what
  // setActiveList hands to openActiveListPanel for each mode. sellToken/
  // buyToken/sendToken went first (see the stale-closure bug writeup this
  // function's own history carried, now folded in below): onCommit is
  // built HERE, in the same render as the click that opens the list, and
  // a pick fires much later against whichever closure was captured at
  // that moment — so it must not read anything that only becomes correct
  // after a re-render (activeListMode, read via the external
  // activeListPanelStore, is exactly that kind of value; `mode`, this
  // function's own parameter, is not — it's fixed for the whole call).
  // That's why every branch below reads `mode` directly instead of
  // routing through commitSelection's activeListMode inference.
  // account/network return null: they're host-rendered
  // (renderAccountManagement/renderNetworkList below, via
  // AssetSelectListPanel's own host-callback props) and read no feed
  // params at all — the params object exists only for modes that render
  // through the package's generic PanelListSelectWrapper.
  const paramsForMode = (mode: Exclude<ActiveListMode, null>) => {
    if (mode === 'sellToken' || mode === 'buyToken' || mode === 'sendToken') {
      return {
        feedType: FEED_TYPE.TOKEN_LIST,
        onCommit: (asset: TokenContract | spCoinAccount) => {
          const token = asset as TokenContract;
          const address = toChecksumAddress(token.address as unknown as string);
          if (mode === 'sellToken' || mode === 'buyToken') {
            // 2026-11-29 (owner: one source of truth up to the trading engine): the same receiver the engine's own Sell / Buy / Uniswap pills use, so no pick has a path of its own
            engineTrace('activeList:slotCommit', { mode, address: String(address ?? '') });
            if (address) commitViaReceiver(mode === 'sellToken' ? 'sell' : 'buy|Zero X', (a) => (mode === 'sellToken' ? setSellTokenContract : setBuyTokenContract)(a as TokenContract))(asset);
            else (mode === 'sellToken' ? setSellTokenContract : setBuyTokenContract)(undefined);
          } else {
            // the Send field's pick goes through the same receiver the engine's own Send pill uses, into activeTokens.sendTokenContract
            engineTrace('activeList:slotCommit', { mode, address: String(address ?? '') });
            if (address) commitViaReceiver('send', (a) => setSendTokenContract(a as TokenContract))(asset);
            else setSendTokenContract(undefined);
          }
          closeListOverlay();
        },
        selectOnLogoClick: true,
        // the field's own token: the picker's address box opens pre-filled with it (2026-10-30, on request)
        currentTokenAddress: mode === 'sellToken' ? sellTokenContract?.address : mode === 'buyToken' ? buyTokenContract?.address : sendTokenEntry.address, // the Send field shows the native token until one is picked, so that is its token
        ownerId: mode === 'sellToken' ? 'sell' : mode === 'buyToken' ? 'buy' : 'send',
        // the other side's token: the same token on both sides is a duplicate the picker refuses (provider commit guard + FSM DUPLICATE_INPUT_ERROR)
        peerAddress: mode === 'buyToken' ? sellTokenContract?.address : undefined,
        // the sell token must differ from the buy token of each engine that has one (named in the message)
        peerAddresses: mode === 'sellToken'
          ? ([
              uniPanelVisible && uniBuyTokenContract?.address ? { address: String(uniBuyTokenContract.address), source: 'Uniswap' as const } : undefined,
              zeroXVisible && buyTokenContract?.address ? { address: String(buyTokenContract.address), source: 'Zero X' as const } : undefined,
            ].filter(Boolean) as Array<{ address: string; source: 'Uniswap' | 'Zero X' }>)
          : undefined,
        // buyToken is the 0X engine's buy token (onCommit above sets setBuyTokenContract); the sell token is checked against the Uniswap buy token (peer above)
        duplicateSource: mode === 'sendToken' ? undefined : mode === 'buyToken' ? ('Zero X' as const) : ('Uniswap' as const),
        // the picker's screen title names the engine and the side it is choosing for
        // the shared sell picker names an engine only when just that engine's panel is showing
        title: mode === 'sendToken' ? undefined : mode === 'buyToken' ? 'Zero X Buy Token Select'
          : (uniPanelVisible && !zeroXVisible) ? 'Uniswap Sell Token Select'
          : (zeroXVisible && !uniPanelVisible) ? 'Zero X Sell Token Select'
          : 'Sell Token Select',
      };
    }
    if (mode === 'rewardsAccount') {
      return {
        feedType: FEED_TYPE.REMOTE_RECIPIENT_ACCOUNTS,
        onCommit: (asset: TokenContract | spCoinAccount) => {
          setRewardsAccountAddress(toChecksumAddress((asset as spCoinAccount).address as unknown as string) ?? '');
          closeListOverlay();
        },
        selectOnLogoClick: true,
        currentTokenAddress: rewardsAccountAddress || activeAccountAddress,
        ownerId: 'rewardsAccount',
        title: 'Select Rewards Account',
      };
    }
    if (mode === 'sendRecipient') {
      return {
        // 2026-12-22: the recipient list, opened with ownerId 'sendRecipient' (the source dropdown picker)
        feedType: FEED_TYPE.REMOTE_RECIPIENT_ACCOUNTS,
        onCommit: (asset: TokenContract | spCoinAccount) => {
          const account = asset as spCoinAccount;
          const address = toChecksumAddress(account.address as unknown as string);
          setSelections((prev) => ({
            ...prev,
            sendRecipient: { symbol: account.symbol, name: account.name, address, iconSrc: account.logoURL },
          }));
          // saved in the exchange context too, so the pick survives a reload
          commitViaReceiver('sendRecipient', () => undefined)(asset);
          closeListOverlay();
        },
        // 2026-10-27 (owner report) — missing here, unlike the sellToken/
        // buyToken/sendToken block above: clicking a row's own logo/icon
        // fell through to the list's default row-click (open the account's
        // TOKEN_PANEL preview, "Select Preview Image") instead of committing
        // the recipient and returning to the Send tab. Same affordance as
        // every other picker in this function.
        selectOnLogoClick: true,
        currentTokenAddress: selections.sendRecipient?.address,
        ownerId: 'sendRecipient',
      };
    }
    // 2026-11-29 (owner: the Settings section): a pick of a default is SAVED as the default; it never changes the live trading pair, account or network
    const tokenDefaultField = mode === 'defaultsSpCoin' ? 'activeSpCoinAddress' : mode === 'defaultsSellToken' ? 'swapSellTokenContract' : mode === 'defaultsBuyToken' ? 'swapBuyTokenContract' : undefined;
    if (tokenDefaultField) {
      return {
        feedType: FEED_TYPE.TOKEN_LIST,
        onCommit: (asset: TokenContract | spCoinAccount) => {
          const token = asset as TokenContract;
          const address = toChecksumAddress(token.address as unknown as string);
          if (address) walletDefaults.setField(appChainId, tokenDefaultField, { address, symbol: token.symbol, name: token.name, logoURL: token.logoURL, decimals: typeof token.decimals === 'number' ? token.decimals : undefined });
          closeListOverlay();
        },
        selectOnLogoClick: true,
        currentTokenAddress: defaultsViewFor(walletDefaults.defaults, appChainId)[tokenDefaultField]?.address,
        ownerId: `defaults:${tokenDefaultField}`,
        title: DEFAULTS_LIST_TITLES[mode as DefaultSlot],
      };
    }
    if (mode === 'defaultsRecipient' || mode === 'defaultsAgent') {
      const accountField = mode === 'defaultsRecipient' ? 'recipientAccount' : 'agentAccount';
      return {
        feedType: mode === 'defaultsRecipient' ? FEED_TYPE.REMOTE_RECIPIENT_ACCOUNTS : FEED_TYPE.REMOTE_AGENT_ACCOUNTS,
        onCommit: (asset: TokenContract | spCoinAccount) => {
          const account = asset as spCoinAccount;
          const address = toChecksumAddress(account.address as unknown as string);
          if (address) walletDefaults.setField(appChainId, accountField, { address, symbol: account.symbol, name: account.name, logoURL: account.logoURL });
          closeListOverlay();
        },
        selectOnLogoClick: true,
        currentTokenAddress: defaultsViewFor(walletDefaults.defaults, appChainId)[accountField]?.address,
        ownerId: `defaults:${accountField}`,
        title: DEFAULTS_LIST_TITLES[mode as DefaultSlot],
      };
    }
    // account | network (and the defaults' own account and network lists, which the wallet draws and commits itself)
    return null;
  };

  // 2026-11-29 (owner: after a refresh the open list did not return its pick to the field that opened it): the slot and the panel tree come back after a refresh, the list's parameters (its commit action above) do not. A slot list that is showing with no parameters is given the same ones its field would have opened it with.
  // The restored list is made once, at boot, but a pick comes much later: its commit must act on the NEWEST state (the same stale-closure rule the comment above describes), so it calls whatever paramsForMode is on the latest render.
  const paramsForModeRef = useRef(paramsForMode);
  paramsForModeRef.current = paramsForMode;
  useEffect(() => {
    if (!slotShowing || !activeListModeLocal || activeListPanelStore.get() !== null) return;
    const mode = activeListModeLocal;
    const restored = paramsForMode(mode);
    engineTrace('activeList:slotRestore', { slot: mode, built: !!restored });
    if (restored) {
      activeListPanelStore.set({
        ...restored,
        onCommit: (asset: TokenContract | spCoinAccount) => paramsForModeRef.current(mode)?.onCommit(asset),
      } as Parameters<typeof activeListPanelStore.set>[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotShowing, activeListModeLocal]);

  // 2026-09-29 — StakingControllerPanel's own opaque-slot inputs
  // (configCog/recipientContent) removed along with its render below
  // (see that render site's own doc comment for why: pure duplicate
  // content, disabled until Phase B.2 gives it something unique to show).
  // Restore both from git history alongside the render if re-enabling.

  const sellGate = amountGate({ side: 'sell', hasToken: !!sellTokenContract?.address });
  const buyGate = amountGate({ side: 'buy', hasToken: !!buyTokenContract?.address });

  const tabBody =
    activeTab === 'SWAP'
      ? React.createElement(TradingStationPanel, {
          onSellTokenClick: () => setActiveList('sellToken'),
          onBuyTokenClick: () => setActiveList('buyToken'),
          sellSymbol: sellTokenContract?.symbol,
          sellAddress: sellTokenContract?.address,
          // 2026-10-22 (owner report): iconFromSrc returned undefined with no token picked, leaving the pill's icon slot empty — TokenLogo renders unconditionally and falls back to STATIC_ASSET_ICON_URL on its own, matching the Uniswap row's own pill (UniSelectPanelWithSwap, fed by BuySelectPanelLayoutContainer's identical fix).
          sellIcon: React.createElement(TokenLogo, { tokenContract: sellTokenContract, style: fitImageStyle }),
          buySymbol: buyTokenContract?.symbol,
          buyAddress: buyTokenContract?.address,
          buyIcon: React.createElement(TokenLogo, { tokenContract: buyTokenContract, style: fitImageStyle }),
          // 2026-09-30 — real amount input + real balance reads, see their
          // own doc comment above (near sellAmountText's declaration).
          sellAmount: sellAmountText,
          onSellAmountChange: setSellAmount,
          // 2026-11-13 (owner): no token in the row, no input; the hover says which token (amountGate, the one rule every amount row uses)
          sellAmountDisabled: sellGate.disabled,
          sellAmountTitle: sellGate.title,
          sellBalanceText: sellBalanceText ?? fetchedSellBalanceText,
          sellBalanceTitle: fetchedSellBalanceTitle,
          sellBalanceLoading,
          buyAmount: buyAmountText,
          onBuyAmountChange: setBuyAmount,
          buyAmountDisabled: buyGate.disabled,
          buyAmountTitle: buyGate.title,
          buyBalanceText: buyBalanceText ?? fetchedBuyBalanceText,
          buyBalanceTitle: fetchedBuyBalanceTitle,
          buyBalanceLoading,
          // 2026-10-05 — the live, trade-direction-dependent buy
          // label ("You Receive ± 2.00%") and the slippage cog
          // toggle, see buyLabel/handleSlippageCog's own doc
          // comment near useSlippage() above.
          buyLabel,
          onCogClick: handleSlippageCog,
          // 2026-09-30 — real panel-tree gates, see usePanelTree()'s own
          // doc comment above for the full root-cause writeup. All three
          // are real, independent panel-tree nodes; ExchangeTradingPair.tsx
          // already supports gating on them, it just never received a
          // value before now.
          sellVisible,
          buyVisible: zeroXVisible,
          arrowVisible: swapArrowVisible,
          onSwapDirection: handleSwapDirection,
          // ConfigSlippagePanel is already fully self-gating (checks its
          // own usePanelVisible(ZERO_X_CONFIG_SLIPPAGE_PANEL) internally, renders
          // null when hidden) — no extra visibility check needed here.
          buyPrefixContent: React.createElement(ConfigSlippagePanel, {
            bps: slippage.bps,
            onBpsChange: setSlippageBps,
          }),
          // 2026-09-30, Stage B — the real 0x trade button
          // (ZeroXTradeButton/ExchangeButton) and the real
          // Uniswap section (UniSelectPanel) are both
          // wagmi-dependent (live quotes, signer, real swap
          // execution), so they're opaque ReactNode slots a
          // wagmi-wrapped caller fills — same "real logic stays
          // in the wrapper" shape as sellBalanceText/
          // buyBalanceText above. Both self-gate on their own
          // real panel-tree node already, so this component
          // doesn't need its own visibility check for either —
          // undefined (the extension today) renders nothing,
          // not a regression. (The old CONNECT_TRADE_BUTTON
          // connection-button slot was removed 2026-10-05
          // together with its panel-tree node.)
          // The trade button and the Uniswap section are the shared engine-path screens, the same in every app (docs/design/spcoinPackagesDesign.txt 8.5.12).
          zeroXTradeButtonContent: React.createElement(ConnectedTradeButton, { host: tradeHost }),
          uniContent: React.createElement(UniSelectPanelWithSwap), buySuffixContent: React.createElement(OneInchSelectPanel),
        })
      : activeTab === 'SEND'
        ? React.createElement(SendTabPanel, {
            onSendTokenClick: () => setActiveList('sendToken'),
            onRecipientClick: () => setActiveList('sendRecipient'),
            sendTokenSymbol: sendTokenEntry.symbol,
            sendTokenAddress: sendTokenEntry.address,
            // 2026-11-13 (owner): like the Swap pills, TokenLogo always renders; it looks the logo up by the token and falls back to the missing-token image when there is no token or no logo (no blank square after the token is cleared)
            sendTokenIcon: React.createElement(TokenLogo, { tokenContract: sendTokenEntry.address ? ({ address: sendTokenEntry.address, symbol: sendTokenEntry.symbol, name: sendTokenEntry.name, decimals: sendTokenEntry.decimals, logoURL: sendTokenEntry.iconSrc, chainId, balance: BigInt(0) } as unknown as TokenContract) : undefined, style: fitImageStyle }),
            recipientSymbol: selections.sendRecipient?.symbol,
            recipientAddress: selections.sendRecipient?.address,
            // 2026-10-22 (owner report): iconFromSrc returned undefined with no recipient picked, leaving the pill's icon slot empty — AccountAvatar renders unconditionally and falls back to ANONYMOUS_ACCOUNT_AVATAR_URL on its own, matching every other account-style pill.
            // 2026-12-13 (owner: the hover said ACCOUNT): this is the RECIPIENT row, so its avatar names that role, and with nobody picked yet it says what a click does
            recipientPickedRole: roleOfPicture(selections.sendRecipient?.iconSrc),
            recipientIcon: React.createElement(RoleRecipientAvatar, {
              ...(selections.sendRecipient?.address ? {} : { title: 'Select a Recipient Account' }),
              logoURL: selections.sendRecipient?.iconSrc,
              symbol: selections.sendRecipient?.symbol,
              name: selections.sendRecipient?.name,
              address: selections.sendRecipient?.address,
              style: fitImageStyle,
            }),
            // 2026-09-22, Phase B.2 Stage 4 follow-up — real amount input +
            // submit wiring (see MeritWalletProps.onSendSubmit's own doc
            // comment for why tokenAddress/decimals aren't fully resolved
            // here yet — a caller should treat a present sendToken pick as
            // not-yet-supported for a real send).
             sendAmount,
             onSendAmountChange,
             sendDecimals,
             sendBalanceRaw: sendBalance ?? undefined,
             sendHasRecipient,
             sendSymbol: sendTokenEntry.symbol ?? '',
             submitBusy: sendBusy,
             balanceText: sendBalanceText,
             balanceTitle: sendBalanceTitle,
             recipientBalanceText,
             recipientBalanceTitle,
             balanceLoading: sendBalanceLoading,
             recipientBalanceLoading,
             // 2026-09-23, Stage 39 — resolve the real sendToken address +
             // decimals picked via the token list picker (see PickedEntry's
             // own decimals doc comment) and pass them, plus the amount, to
             // onSendSubmit. NOTE: SendTabPanel.onSubmit is `() => void`
             // (no args) — the amount is read from this component's own
             // `sendAmount` prop (the same controlled source SendTabPanel
             // renders), NOT from a submit event's params. Earlier wiring
             // destructured `params.amount` from that no-arg callback,
             // which would throw at runtime on a real Send click — only
             // `tsc`/`vite` verified in 2026-09-22 (no browser-automation
             // available), not live-driven. Native send omits tokenAddress;
             // an ERC20 send passes both.
             onSubmit: onSendSubmit ? startSend : undefined,
          })
        : activeTab === 'SPONSOR'
          ? React.createElement(ConnectedSponsorPanel, { host: tradeHost })
          : activeTab === 'REWARDS' && rewardsHost
            ? React.createElement(ConnectedRewardsPanel, { host: rewardsHost, extras: { ...rewardsExtras, stakingHost, accountPicker: { address: rewardsAccountAddress, onPick: () => setActiveList('rewardsAccount') } } })
            : activeTab === 'REWARDS'
            ? React.createElement(ManageSponsorshipsPanel, {
                // 2026-09-24, SPONSOR_STAKING_LIST EXT wiring (minimal bar) —
                // mirrors the real web app's own ManageSponsorshipsPanel.tsx
                // unstakeAllSponsorships callback exactly: opens
                // SPONSOR_STAKING_LIST via the real, shared engine's openPanel.
                // SponsorStakingListPanel itself self-gates on that same id
                // (see its own `panelId` default) and is mounted unconditionally
                // below, so no separate usePanelVisible check is needed here.
                onUnstake: () => { setStakingListMode({ kind: 'unstake' }); openPanel('SPONSOR_STAKING_LIST', 'MeritWallet:unstakeAllSponsorships'); },
              })
            : React.createElement(WalletConfigPanel, {
                openTarget,
                onOpenTargetChange: handleOpenTargetChange,
                // 2026-09-30 — see configPasswordMode's own doc comment on
                // MeritWalletProps for why every prop below is forwarded
                // as-is (real logic lives in the caller, via
                // useMeritWalletConfig() — this component only renders it).
                passwordMode: configPasswordMode,
                onPasswordModeChange: onConfigPasswordModeChange,
                persistedTimeoutContent: configPersistedTimeoutHours !== undefined && onConfigPersistedTimeoutHoursChange ? React.createElement(PersistedTimeoutPicker, { hours: configPersistedTimeoutHours, onChange: onConfigPersistedTimeoutHoursChange }) : undefined,
                passwordDescription: configPasswordDescription,
                mandatorySecurity: configMandatorySecurity,
                onMandatorySecurityChange: onConfigMandatorySecurityChange,
                mandatoryApproval: configMandatoryApproval,
                onMandatoryApprovalChange: onConfigMandatoryApprovalChange,
                passwordResetPanelContent: configPasswordResetPanelContent,
                hostSectionsContent: configHostSectionsContent,
                // 2026-11-13 (owner): the second-step rows (authenticator app / passkey) sit under the wallet's own security rows, from the host's securitySetup
                securityPanelContent: securitySetup ? (parts: SecurityParts) => React.createElement(React.Fragment, null, React.createElement(PasswordRows, { onOpenSetup: openSecuritySetup }), React.createElement(SecuritySetupScreen, { ...securitySetup, onOpenSetup: openSecuritySetup }), configSecurityPanelContent, React.createElement(ManageSecurityOptions, { host: securitySetup, onOpenSetup: openSecuritySetup, showRecovery: !!configRecoverySettingsContent, showRecoveryCode: !!configRecoveryCodeContent, showRecoveryFile: !!configRecoveryFileContent, showRecoveryPasskey: !!configRecoveryPasskeyContent, showRecoveryQuestions: !!configRecoveryQuestionsContent }), React.createElement('div', { id: 'WALLET_ACCOUNT_BUTTONS', style: configSectionStyle.securityColumn }, parts.accountButtons)) : configSecurityPanelContent,
                onBeforeSecurityOpen: requestSecurityOpen,
                securityStartsOpen: securityResumeActive,
                backupPanelContent: configBackupPanelContent,
                testAccountsContent: configTestAccountsContent,
                testSitesContent: configTestSitesContent,
                dataSourceContent: configDataSourceContent,
                testChoice: TEST_CHOICE_AVAILABLE,
                displaySizeContent: configDisplaySizeContent ?? frameScaleControl(frameScale),
                tableDataSizeContent: tableScaleControl(tableScale),
                metaTableSizeContent: metaTableScaleControl(metaTableScale),
                panelSizeContent: panelSizeScaleControl(panelSizeScale),
                messagePanelsSizeContent: messagePanelsScaleControl(messagePanelsScale),
                mouseScrollContent: mouseScrollScaleControl(mouseScroll),
                settingsContent: React.createElement(WalletSettingsSection, { view: settingsView, onOpen: (field) => setActiveList(SLOT_FOR_DEFAULT_FIELD[field]) }),
                // 2026-11-23 (owner): the Trading Engines boxes show what the Swap tab really draws (the engine's panels in the panel tree), not a host's copy that can fall behind; a host's handler still runs, and without one the box turns the engine's panels on/off itself
                uniSelectVisible: uniPanelVisible,
                onUniswapEngineChange: (checked: boolean) => {
                  setRealPanelVisible('UNI_BUY_SELECT_PANEL', checked, 'WalletConfig:uniswapEngine');
                  // 2026-12-10 (owner: the engine boxes must survive a reload): the engine's own token drop-down is a child too; left on, the boot's ancestor rule opens the engine again from it (the 0x box already did this)
                  setRealPanelVisible('UNI_TOKEN_SELECT_DROP_DOWN', checked, 'WalletConfig:uniswapEngine');
                  setRealPanelVisible('UNI_TRADE_BUTTON', checked, 'WalletConfig:uniswapEngine');
                  setRealPanelVisible('UNI_RECIPIENT_SELECT_PANEL', checked, 'WalletConfig:uniswapEngine');
                  setRealPanelVisible('UNI_SPONSOR_CONNECT_TRADE_BUTTON', checked, 'WalletConfig:uniswapEngine');
                  onConfigUniswapEngineChange?.(checked);
                },
                oneInchEngineVisible: oneInchPanelVisible,
                onOneInchEngineChange: (checked: boolean) => {
                  for (const panel of ['ONE_INCH_BUY_SELECT_PANEL', 'ONE_INCH_TOKEN_SELECT_DROP_DOWN', 'ONE_INCH_TRADE_BUTTON', 'ONE_INCH_RECIPIENT_SELECT_PANEL', 'ONE_INCH_SPONSOR_CONNECT_TRADE_BUTTON'] as const) setRealPanelVisible(panel, checked, 'WalletConfig:oneInchEngine');
                },
                zeroXEngineVisible: zeroXVisible,
                on0xEngineChange: (checked: boolean) => {
                  setRealPanelVisible('ZERO_X_BUY_SELECT_PANEL', checked, 'WalletConfig:zeroXEngine');
                  setRealPanelVisible('ZERO_X_TOKEN_SELECT_DROP_DOWN', checked, 'WalletConfig:zeroXEngine');
                  setRealPanelVisible('ZERO_X_TRADE_BUTTON', checked, 'WalletConfig:zeroXEngine');
                  setRealPanelVisible('ZERO_X_RECIPIENT_SELECT_PANEL', checked, 'WalletConfig:zeroXEngine');
                  setRealPanelVisible('ZERO_X_SPONSOR_CONNECT_TRADE_BUTTON', checked, 'WalletConfig:zeroXEngine');
                  onConfig0xEngineChange?.(checked);
                },
                resetPanelsContent: configResetPanelsContent,
                // 2026-11-27 (owner): the Debug card sits at the bottom of the Exchange Context Layout section
                debugPanelContent: React.createElement(DebugConfigSection),
                extensionChannel: configExtensionChannel,
                onExtensionChannelChange: onConfigExtensionChannelChange,
                extensionDownloadPath: configExtensionDownloadPath,
                onLogoff: onConfigLogoff,
                onResetPassword: configResetPassword,
                onDeleteAccount: configDeleteAccount,
                // 2026-11-27 (owner): when this button deletes the whole wallet (the web app, the browser wallet) it says so
                removeLabel: walletSession?.deleteButton === 'removeAccount' ? 'Remove Wallet' : undefined,
                onDeleteWallet: configDeleteWallet,
              });

  // Real data (networkRows/accountGroups) vs. this component's own
  // placeholder samples — see MeritWalletProps' own doc comment on why this
  // component never fetches either itself.
  //
  // 2026-09-16, on request ("check the NetworkList in the NPM lib as that
  // works") — resolves each account's iconSrc (a real, cached avatar data
  // URL a consumer like spCoinExtension fetches via
  // @sponsorcoin/spcoin-feeds/accounts' avatarURL) into an actual <img>
  // exactly once here, same conversion the network list overlay below
  // already does for row.iconSrc — so both the account-list overlay's own
  // rows AND activeAccountEntry (which WalletAccountHeader's `icon` prop
  // reads below) get a real avatar without duplicating this conversion in
  // two places. `icon` wins if a caller already supplied one directly.
  const effectiveAccountGroups: AccountListGroup[] = (resolvedAccountGroups ?? SAMPLE_ACCOUNT_GROUPS).map((group) => ({
    ...group,
    accounts: group.accounts.map((account) => ({
      ...account,
      icon:
        account.icon ??
        (account.iconSrc
          ? React.createElement(AccountPicture, {
              src: account.iconSrc,
              alt: '',
              style: fitImageStyle,
            })
          : undefined),
    })),
  }));
  // 2026-12-24 (owner: the header flashed "ETH | Ethereum eth-mainnet" with a red ? before the real chain): a host that gave a chainId is loading the real list, so no SAMPLE row stands in for it (an empty pill, not a wrong network); a host with no chainId still gets the samples.
  const networksLoading = resolvedNetworkRows === undefined && chainId != null;
  const networkRowsSource: MeritWalletNetworkRow[] = resolvedNetworkRows ?? (networksLoading ? [] : SAMPLE_NETWORK_ROWS);
  // The sample fallback's own testnet marker was always just the 'hardhat'
  // id (never a real isTestnet field) — preserved exactly for that path;
  // real (explicit or self-fetched) networkRows use the real isTestnet flag
  // instead.
  const isRowTestnet = (row: MeritWalletNetworkRow) =>
    resolvedNetworkRows ? Boolean(row.isTestnet) : row.id === 'hardhat';
  const visibleNetworkRows = (showTestNets
    ? networkRowsSource
    : networkRowsSource.filter((row) => !isRowTestnet(row))
  ).filter((row) => (showUnconnected && !hideTodoNetworks) || !row.unconnected || row.isActive);
  // Drives the header's compact network pill and account row — same
  // isActive flag the list overlays already use, just read once more here
  // rather than duplicated as separate props.
  const activeNetworkRow = networkRowsSource.find((row) => row.isActive);
  // the pill's "$symbol | $name" is the chain's own meta (assets/blockchains/<id>/info.json); the row's symbol and name stand in until it is read
  // 2026-12-17: only a numeric chain id has an info.json; the placeholder row shown before the real list loads is 'eth-mainnet', which asked for assets/blockchains/eth-mainnet/info.json (always a 404 in the console)
  const activeChainInfo = useChainInfo(Number.isInteger(Number(activeNetworkRow?.id)) ? activeNetworkRow?.id : undefined, walletAssetBaseUrl ?? '');
  const flatAccountRows = effectiveAccountGroups.flatMap((group) => group.accounts);
  settingsAccountsRef.current = flatAccountRows.map((a) => ({ address: String(a.address ?? ''), name: a.name, symbol: a.symbol, logoURL: a.iconSrc }));
  // 2026-10-13 (owner request): the wallet pill names the wallet whose group is ACTIVE in the list below it (the web's list keys its groups 'hardhat' = the dev keystore, 'metamask'), whenever the host has no
  // active account address to derive it from.
  const activeGroupId = effectiveAccountGroups.find((group) => group.isActiveSource)?.id;
  const pillWalletId = nativeWalletId ?? activeWalletId ?? (activeGroupId === 'hardhat' ? 'serverKeystore' : activeGroupId === 'metamask' ? 'injected:io.metamask' : activeGroupId);
  // 2026-10-13 (owner report): the header's account pill read "Select Account" while a MetaMask account was active, because only the listed (keystore) rows were searched. The host's own active account fills in.
  const hostActiveAddress = String(activeAccountAddress ?? '').trim();
  // The header's avatar, name and symbol fill from the listed row for that address when the host passes none (the list already resolved its avatar), so the header never shows the anonymous placeholder for an account the list shows.
  const listedActiveRow = hostActiveAddress ? flatAccountRows.find((account) => String(account.address ?? '').toLowerCase() === hostActiveAddress.toLowerCase()) : undefined;
  const hostActiveEntry = hostActiveAddress
    ? ({
        id: hostActiveAddress,
        address: hostActiveAddress,
        name: activeAccountName || listedActiveRow?.name || undefined,
        symbol: activeAccountSymbol || listedActiveRow?.symbol || undefined,
        iconSrc: activeAccountLogoURL || listedActiveRow?.iconSrc || undefined,
        icon: activeAccountLogoURL ? React.createElement(AccountPicture, { src: activeAccountLogoURL, alt: '', style: fitImageStyle }) : listedActiveRow?.icon,
        isActive: true,
      } as (typeof flatAccountRows)[number])
    : undefined;
  // The listed active row may know less than the host does (a per-wallet list has an address, not a profile): for the same address the host's active-account profile (name, symbol, avatar) fills what the row lacks, so the header never shows the anonymous placeholder.
  const listedActive = flatAccountRows.find((account) => account.isActive);
  const activeAccountEntry =
    listedActive && hostActiveEntry && String(listedActive.address ?? '').toLowerCase() === hostActiveAddress.toLowerCase()
      ? ({ ...listedActive, name: activeAccountName || listedActive.name, symbol: activeAccountSymbol || listedActive.symbol, iconSrc: activeAccountLogoURL || listedActive.iconSrc, icon: listedActive.icon ?? hostActiveEntry.icon } as typeof listedActive)
      : listedActive ?? hostActiveEntry;
  const rolesContract = rewardsHost?.contractAddress() ?? '';
  const accountRoleSource = React.useMemo(() => ({ chainId: appChainId, contract: rolesContract, live: rewardsHost ? { rpcUrl: rewardsHost.rpcUrl, accessSource: rewardsHost.accessSource, readMode: rewardsHost.readMode } : undefined }), [appChainId, rolesContract, rewardsHost]);
  const accountRoles = useAccountRoles(activeAccountEntry?.address, appChainId, rewardsHost?.contractAddress(), rewardsHost ? { rpcUrl: rewardsHost.rpcUrl, accessSource: rewardsHost.accessSource, readMode: rewardsHost.readMode } : undefined);
  activeProfileRef.current = activeAccountEntry ? { address: activeAccountEntry.address, name: activeAccountEntry.name, symbol: activeAccountEntry.symbol, logoURL: activeAccountEntry.iconSrc } : undefined;
  // 2026-11-29 (owner: the Settings section): with no saved setting, two defaults are filled from the network the page is on: the sell token is the native token, the buy token is the active spCoin. Everything else stays empty until it is set in Settings. A saved default is never overwritten, so this does nothing once they are there.
  const knownSpCoin = defaultsContext?.apiCoreSyncedMembers?.activeTokens?.activeSpCoinAddress as TokenContract | string | undefined;
  const knownSpCoinAddress = toChecksumAddress(typeof knownSpCoin === 'string' ? knownSpCoin : (knownSpCoin?.address as unknown as string | undefined));
  const knownSpCoinSymbol = typeof knownSpCoin === 'object' ? knownSpCoin?.symbol : undefined;
  const knownSpCoinName = typeof knownSpCoin === 'object' ? knownSpCoin?.name : undefined;
  const knownSpCoinLogo = typeof knownSpCoin === 'object' ? knownSpCoin?.logoURL : undefined;
  const knownSpCoinDecimals = typeof knownSpCoin === 'object' && typeof knownSpCoin?.decimals === 'number' ? knownSpCoin.decimals : undefined;
  useEffect(() => {
    if (!appChainId) return;
    const found: FoundDefaults = {
      native: nativeMeta && nativeMeta.chainId === appChainId ? { address: DEFAULT_NATIVE_TOKEN_ADDRESS, symbol: nativeMeta.symbol, name: nativeMeta.name, decimals: nativeMeta.decimals } : undefined,
      spCoin: knownSpCoinAddress ? { address: knownSpCoinAddress, symbol: knownSpCoinSymbol, name: knownSpCoinName, logoURL: knownSpCoinLogo, decimals: knownSpCoinDecimals } : undefined,
      // the wallet's own active account (name and symbol; its image is looked up live)
      activeAccount: activeAccountEntry?.address ? { address: String(activeAccountEntry.address), name: activeAccountEntry.name, symbol: activeAccountEntry.symbol } : undefined,
      // the network the wallet is on (its name and symbol; the image is looked up live, it is not saved)
      network: Number.isInteger(Number(activeNetworkRow?.id)) && Number(activeNetworkRow?.id) > 0 ? { chainId: Number(activeNetworkRow?.id), name: activeChainInfo?.name ?? activeNetworkRow?.name, symbol: activeChainInfo?.symbol ?? activeNetworkRow?.symbol } : undefined,
    };
    walletDefaults.populate(appChainId, found);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appChainId, nativeMeta?.chainId, nativeMeta?.symbol, nativeMeta?.decimals, knownSpCoinAddress, knownSpCoinSymbol, knownSpCoinDecimals, activeNetworkRow?.id, activeAccountEntry?.address]);
  // 2026-11-29 (owner: "yes", apply the defaults): the saved sell and buy defaults become the Swap tab's trading pair when the page loads, ONLY into an empty field and ONCE per network per page load (a field the person clears afterwards stays cleared, and a pair restored from before is never replaced).
  // The sell token goes to the sell field and the buy token to each engine's buy field (Zero X, Uniswap and 1inch). A default without decimals is not applied: a token without them cannot be used in an amount.
  const appliedDefaults = useRef<{ sell?: number; buy?: number; uniBuy?: number; oneInchBuy?: number }>({});
  useEffect(() => {
    if (!appChainId || activeTab !== 'SWAP') return;
    const v = defaultsViewFor(walletDefaults.defaults, appChainId);
    const sell = tradeTokenFrom(v.swapSellTokenContract, appChainId) as unknown as TokenContract | undefined;
    const buy = tradeTokenFrom(v.swapBuyTokenContract, appChainId) as unknown as TokenContract | undefined;
    const applied = appliedDefaults.current;
    if (sell && applied.sell !== appChainId) {
      applied.sell = appChainId;
      if (!sellTokenContract) {
        setSellTokenContract(sell);
      }
    }
    if (buy && applied.buy !== appChainId) {
      applied.buy = appChainId;
      if (!buyTokenContract) {
        setBuyTokenContract(buy);
      }
    }
    if (buy && applied.uniBuy !== appChainId) {
      applied.uniBuy = appChainId;
      if (!uniBuyTokenContract) {
        setUniBuyTokenContract(buy);
      }
    }
    // 2026-12-10 (owner: the 1inch buy token was empty after a reload on :3101): the third engine gets the same default as the other two
    if (buy && applied.oneInchBuy !== appChainId) {
      applied.oneInchBuy = appChainId;
      if (!oneInchBuyTokenContract) {
        setOneInchBuyTokenContract(buy);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appChainId, activeTab, walletDefaults.defaults, sellTokenContract?.address, buyTokenContract?.address, uniBuyTokenContract?.address, oneInchBuyTokenContract?.address]);
  // 2026-09-24, ASSET_SELECT_LIST_PANEL real container (on request, after
  // discussion) — this whole block used to jump straight from
  // `activeListMode` to AssetListTable/AccountListRewardsPanel/
  // NetworkListTable with no intermediate container representing the real,
  // distinct ASSET_SELECT_LIST_PANEL (38) panel id that sits between
  // ACTIVE_LIST_PANEL and its content children in panelRegistry.ts — a
  // flattened structure that didn't match the real panel-tree hierarchy.
  // Every branch below now routes its existing, unchanged content through
  // the package's own real AssetListSelectPanel shell as `listContent`
  // instead of rendering it directly. Deliberately NOT a cosmetic-only
  // change even though none of these feed types trigger the shell's
  // address-bar/manage-view behavior today (same as the ASSET_SELECT_LIST_PANEL
  // investigation earlier this session found) — the point is giving the
  // extension a REAL, shared container matching the actual architecture, so
  // a future platform (iPhone/Android, per appSplitDevelopmentTime.md) reuses
  // this one real component instead of every platform rebuilding its own
  // flattened list-overlay structure from scratch. `addressBar`/
  // `manageContent` stay omitted (no ADDRESS_PANEL/manage-view concept exists
  // in the extension yet) — safe, since the shell's own render guard
  // requires both `showAddressBar` AND a supplied `addressBar` node.
  // 2026-10-23 — buildAddressBar (the ADDRESS_PANEL typed-address-entry
  // mechanism this comment used to describe, for sellToken/buyToken/
  // sendToken/sendRecipient's own rows) removed along with
  // resolveAssetAddress/entryResolution/addressRowsRef/addressInput: its
  // only callers were those same four modes' old Merit-local list
  // rendering, already replaced by the shared package's own
  // PanelListSelectWrapper (docs/re-architect_WIP/meritFixes.txt §11-12), which has its own
  // equivalent typed-entry handling — nothing in this file needs this
  // apparatus anymore. account/network never used it (no addressBar prop
  // on their own AssetListSelectPanel calls below).

  // 2026-10-23 — sellToken/buyToken/sendToken/sendRecipient used to render
  // here too (Merit's own AssetListSelectPanel+AssetListTable, fed by
  // effectiveTokenRows/recipientListRows). Now that those four modes open
  // the real TOKEN_LIST/ACCOUNT_RECIPIENT_LIST ids via
  // openActiveListPanel (see paramsForMode above), ASSET_SELECT_LIST_PANEL
  // is already visible by the time this component would pick a branch, so
  // the body chain's own `activeChild != null ? sharedListHost : null` wins
  // before `listOverlay` is even consulted — those branches could never
  // render again, so they're removed rather than left as dead code.
  //
  // account/network keep a listOverlay fallback (reusing these same two
  // render functions, so there is only ever one copy of this JSX), but its
  // trigger narrowed with §15-16's redesign: `activeListMode`'s own
  // 'account'/'network' derivation now comes from activeChild (AND-gated
  // against ASSET_SELECT_LIST_PANEL's own visibility, see
  // useActiveListPanelChild's doc comment), not from reading
  // ACCOUNT_WALLET_LIST/NETWORK_LIST's raw flags directly the way it
  // used to. That means a host that set only the child flag without also
  // opening ASSET_SELECT_LIST_PANEL itself (the literal "opened it through
  // the tree" edge case this fallback was first built for) no longer
  // surfaces here either — activeListMode stays null, same as
  // sharedListHost staying closed. Acceptable: §12's own investigation
  // already established nothing in this codebase actually sets these flags
  // that way today: a `grep` for every direct setPanelVisible/openPanel
  // call against these two ids turned up only setActiveList/toggleList/
  // openAccountList, so this edge case was defensive, not real. What this
  // fallback still legitimately covers: a parent-tree state restore (e.g.
  // a persisted panel-tree snapshot opening ASSET_SELECT_LIST_PANEL +
  // NETWORK_LIST together on reload) racing ahead of this component's own
  // render on first mount.
  const renderAccountManagement = () =>
    // 2026-09-24, ACCOUNT_LIST_REWARDS_PANEL EXT wiring (minimal
    // bar, matching AGENT_HEADER_PANEL's own precedent) — swaps
    // the plain AccountListCard for the reward-aware shell so the
    // component is actually reachable in the extension. See
    // accountEntryToSpCoinAccount's own doc comment for the type
    // bridge; onPickAccount/onClaimRewards stay unwired (no real
    // on-chain reward-discovery feed exists in the extension yet
    // — see docs/npmMigrationDesign.md's own dated entry on that
    // real, separately-scoped gap).
    // 2026-10-03, on request ("the web app has the correct list") —
    // this branch rendered AccountListRewardsPanel (the reward-aware
    // card list), while the web app's own header account pill opens
    // ACCOUNT_WALLET_LIST ("Active Account Selection": Merit
    // Wallet/MetaMask groups, ACTIVE badge, Add a Wallet/Account).
    // AccountListCard is this package's pixel-copied portable version
    // of exactly that screen (see its header comment), so both apps
    // now show the same list from the same account groups.
    React.createElement(AssetListSelectPanel, {
      containerType: 'ASSET_SELECT_LIST_PANEL',
      // WALLET_ACCOUNTS is the closest real match — its own doc
      // comment in enums.ts: "Local wallet account list (all known
      // accounts)... Used by the Send flow's recipient picker."
      feedType: FEED_TYPE.WALLET_ACCOUNTS,
      listContent: React.createElement(AccountListCard, {
        remoteSelection,
        // 2026-11-06 (owner report: the selector offered the extension's own accounts and MetaMask's to the extension): another wallet is asking for THIS wallet's accounts, so only this wallet's own group is offered
        groups: (remoteSelection ? effectiveAccountGroups.filter((group) => group.id === pillWalletId || group.id === nativeWalletId || (nativeWalletId === 'serverKeystore' && group.id === 'hardhat')) : effectiveAccountGroups).map((group) => ({
          ...group,
          accounts: group.accounts.map((account) => ({
            ...account,
            // 2026-10-26 (owner report: "the ADDRESS_PANEL should not close
            // when I select another active Account for approval on this
            // page") -- this is the Active Account Selection list
            // (WALLET_ACCOUNTS feed, no address bar of its own), so "it"
            // means this list itself: it used to close on any successful
            // connect, same as every other list's pick-and-close row. That
            // was wrong here specifically -- connecting a different account
            // can kick off an approval flow (the wallet's own popup, a
            // pending-signature state) the owner needs to keep watching
            // this list to see settle, not have it yanked away the instant
            // the connect call returns. A failed connect already stayed
            // open (so its banner is seen); now a successful one does too.
            // The back arrow/X still close it explicitly.
            //
            // 2026-10-29 (owner report, live: "it should also close this
            // page to return to Add Sponsorship... the Recipient [list] can
            // be used as an example how Active Account should close its
            // panel") -- narrowed rather than reverting 2026-10-26 above: a
            // FAILED connect (result === false; ApproverController.connect's
            // own contract, see approverAccounts.ts) still leaves the list
            // open so its banner is seen, unchanged. A SUCCESSFUL connect
            // (no pending approval state to keep watching once it resolves
            // true) now closes again, matching every other pick-and-close
            // row in this app -- the Recipient list included, which already
            // worked this way and is what the owner pointed to as correct.
            onSelect: () => {
              // 2026-11-29 (owner: the Settings section): picking in the list opened for the default active account saves that default; it does not make the account active
              if (activeListModeLocal === 'defaultsActiveAccount') {
                const picked = toChecksumAddress(account.address);
                if (picked) walletDefaults.setField(appChainId, 'activeAccount', { address: picked, symbol: account.symbol, name: account.name, logoURL: account.iconSrc });
                setActiveList(null);
                return;
              }
              if (remoteSelection) {
                if (account.address) remoteSelection.onToggle(account.address);
                return;
              }
              // 2026-11-06 (owner rule): a row the person has DISCONNECTED (kept in the list) is not an account to use until it is connected again
              if (account.connection && !account.connection.connected) return;
              // 2026-11-02 (owner request, Active Account Selection): picking an account makes it the active account and LEAVES the list open; the person closes it with Back. This reverses 2026-10-29 above (a successful pick closed the list).
              // 2026-11-12 (owner: "after I select a new activeAccount with leftClick, I should close this panel the same way back would do it by popping the stack"): this reverses 2026-11-02 above.
              // A pick that WORKED (the host answers true, or nothing) closes the list exactly as Back does (setActiveList(null) pops it); a pick the host refused (false: a failed connect) leaves it open so its banner is seen.
              void Promise.resolve(onAccountRowSelect?.(account.id, group.id)).then((picked) => {
                if (picked !== false) setActiveList(null);
              });
            },
            onInfoClick: account.address
              ? () => {
                  openAccountDetail(account.address!, group.id);
                  onAccountIconClick?.(account.address!);
                }
              : undefined,
          })),
        })),
        infoIconSrc,
        errorMessage: accountListNotice,
        // 2026-11-02 (owner: Back from Add Wallet Account must step back to the list): the list is NOT closed here. Opening the add flow closes nothing; the flow is drawn over the list, and Back closes just the flow, so the list is what is left.
        onAddWalletAccount: addAccountHost ? () => {
          // 2026-11-03 (owner request): "Manage Wallets and Accounts" opens the wallet list (Select Software Wallet). 2026-11-05 (owner): the wallet list is a child of ACCOUNT_WALLET_LIST, not of the Add menu, so the Add menu is not
          // opened under it and Back lands on the account list.
          openPanel('WALLET_LIST_SELECT_PANEL', 'MeritWallet:openAddWalletAccount');
        } : onAddAccount ? () => { closeListOverlay(); onAddAccount(); } : undefined,
      }),
    });
  const networkRowMenu = (row: MeritWalletNetworkRow): NetworkRowMenuItem[] => {
    const chainId = Number(row.id);
    if (!Number.isInteger(chainId)) return [];
    const explorer = getNetworkConfiguration(chainId)?.explorerUrl;
    const items: NetworkRowMenuItem[] = [];
    if (explorer) items.push({ label: 'Discover', icon: React.createElement(Eye, { size: 14 }), onClick: () => imagePlatform.openUrl(explorer) });
    items.push({ label: 'Edit', icon: React.createElement(Pencil, { size: 14 }), onClick: () => { setEditingChainId(chainId); openPanel('IMPORT_NETWORK', 'MeritWallet:networkRowMenu:edit'); } });
    if (row.disabled) items.push({ label: 'Enable', icon: React.createElement(Ban, { size: 14 }), onClick: () => setNetworkDisabled(chainId, false) });
    else if (!row.isActive) items.push({ label: 'Disable', icon: React.createElement(Ban, { size: 14 }), onClick: () => setNetworkDisabled(chainId, true) });
    return items;
  };
  const renderNetworkList = () =>
    React.createElement(AssetListSelectPanel, {
      containerType: 'ASSET_SELECT_LIST_PANEL',
      // No real FEED_TYPE concept exists for a network list — this
      // enum has no NETWORK_LIST member. WALLET_ACCOUNTS reused as
      // a safe inert placeholder: it's not a MANAGE_* value, so
      // isManageView stays false regardless (same as every other
      // branch here), the only thing feedType actually gates.
      feedType: FEED_TYPE.WALLET_ACCOUNTS,
      listContent: React.createElement(NetworkListTable, {
        rows: visibleNetworkRows.map((row) => ({
          ...row,
          // NetworkListRow's own AssetSelectDropDown gates its whole
          // symbol/name display on `hasEntity={!!address}` (a
          // TokenListRow/AccountListRow-ism this row shape
          // inherited). Corrected 2026-09-16: this used to fabricate
          // a fake native-currency placeholder address to satisfy
          // that gate — wrong, per the real app's own
          // NetworkSelectDropDown.tsx (`address={isRow ?
          // \`NetworkId : ${numericCurrentId}\` : triggerLabel}`),
          // which feeds a literal "NetworkId : $id" label into this
          // exact slot instead of a real/fake address. Matches that
          // exactly now — real per-chain data, not a fabricated
          // stand-in.
          address: `NetworkId : ${row.id}`,
          // 2026-11-20 (owner request): MetaMask's three options in a chevron menu: Discover (the network's block explorer), Edit (the Add Custom Network page with this network's values), Disable / Enable (the active network cannot be disabled)
          menu: networkRowMenu(row),
          icon: row.iconSrc
            ? React.createElement(AccountPicture, {
                fallbackSrc: STATIC_ASSET_ICON_URL,
                src: row.iconSrc,
                alt: '',
                style: fitImageStyle,
              })
            : undefined,
          onSelect: () => {
            // 2026-11-29 (owner: the Settings section): picking in the list opened for the default network saves that default; it does not switch the network
            if (activeListModeLocal === 'defaultsNetwork') {
              const picked = Number(row.id);
              if (Number.isInteger(picked) && picked > 0) walletDefaults.setField(appChainId, 'network', { chainId: picked, name: row.name, symbol: row.symbol, logoURL: row.iconSrc });
              closeListOverlay();
              return;
            }
            closeListOverlay();
            onNetworkRowSelect?.(row.id);
          },
          // 2026-11-24 (owner: press and hold any image to open its panel): a right click or a hold on a network's image opens NETWORK_PANEL for that network; a plain click still only selects the row
          // 2026-12-10 (owner: no per-tab code for a dropdown's image): the shared default opens NETWORK_PANEL for this id; the host only gets told
          networkId: row.id,
          onIconOpened: () => { onNetworkIconClick?.(row.id); },
          // 2026-09-17, on live report ("selecting the network.png in
          // any row is supposed to return the network... but instead
          // opens NETWORK_PANEL for every row") — was wired to
          // setNetworkDetailId (open the detail panel), on the belief
          // this row's own right-side auth-toggle slot leaves no room
          // for a separate info button, so the icon should fill that
          // role instead (see NetworkListRow.tsx's own doc comment).
          // That reasoning didn't match how every OTHER list row in
          // this file actually behaves: Token/Recipient/Account rows
          // never wire onIconClick as a detail-opener at the list
          // level at all (only their TRIGGER pill's own icon does,
          // once something is already active — see
          // activeNetworkRow's onIconClick below) — a list row's
          // icon commits, same as clicking the rest of the row, with
          // no onIconClick override needed since AssetSelectDropDown
          // already falls the click through to onRowClick when
          // onIconClick is omitted. Simply not overriding it here
          // makes network rows consistent with every other list.
        })),
        showTestNets,
        onToggleShowTestNets: () => setShowTestNets((prev) => !prev),
        showUnconnected,
        onToggleShowUnconnected: hideTodoNetworks ? undefined : () => setShowUnconnected((prev) => !prev),
        onImportNetwork: () => { setEditingChainId(null); openPanel('IMPORT_NETWORK', 'MeritWallet:importNetworkButton'); },
      }),
    });
  // Declared here, not near activeChild above, because it needs
  // renderNetworkList/renderAccountManagement (just defined) in scope —
  // see that earlier declaration site's own doc comment. activeChild itself
  // was already computed early (so activeListMode could derive from the
  // same single read) — passed straight through as AssetSelectListPanel's
  // one parameter, not re-read here.
  const sharedListHost = React.createElement(AssetSelectListPanelHost, {
    activeChild,
    walletChrome: true,
    renderNetworkList,
    renderAccountManagement,
  });
  const listOverlay =
    activeListMode === 'account'
      ? renderAccountManagement()
      : activeListMode === 'network'
        ? renderNetworkList()
        : null;

      // PanelGate's props type requires `children` as a prop, so createElement's children argument does not type-check here
      // eslint-disable-next-line react/no-children-prop
      // While a step popup is drawn in MESSAGE_PANEL the tab body stays mounted (hidden): the popup's flow (the Sponsor tab's confirm hook) lives in it.
      // 2026-12-02 (owner: on the Rewards page everything down to the SpCoins / Amount / Options row must not scroll): the gate's wrapper is a plain block, which left the Rewards table's own scrolling box no height to fill, so the whole page scrolled. On that tab the wrapper is a flex column that takes the room, so only the table's rows scroll.
      const gatedTabBody = React.createElement(PanelGate, { panel: TAB_PANEL_IDS[activeTab], lazyLoad: !stepContentUp && !panelPopup, style: activeTab === 'REWARDS' ? { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } : undefined, children: tabBody });

  // 2026-10-10: the shared Add a Wallet/Account flow (the host's addAccountHost), shown over the wallet like the profile editor.
  // docs/re-architect_WIP/meritMigration.txt row 19 (found by the deep walk, 2026-10-20, in BOTH apps): backing out of the Add a Wallet/Account screens left the tab's title over a BLANK body. "Add a Wallet" closes the account-list overlay and then opens the add flow, so when the flow is
  // popped there is no invoker for the panel tree to restore and no radio panel is visible; clicking the tab you are already on does nothing by rule (handleTabClick), so the blank stayed until another tab was chosen.
  // When the add flow has CLOSED (checked after the pop is applied: calling openPanel in the same tick as the pop raced with it and made the first tap on Go back do nothing), the active tab's own panel is shown again.
  const prevAddFlowTopRef = useRef(addFlowTop);
  useEffect(() => {
    const wasOpen = prevAddFlowTopRef.current != null;
    prevAddFlowTopRef.current = addFlowTop;
    // 2026-11-02: only when no list is open underneath: a list left open is what Back returns to, and a tab opened over it would hide it
    if (wasOpen && addFlowTop == null && activeChild == null) openPanel(TAB_PANEL_IDS[activeTab], 'MeritWallet:addFlowRestoreTab');
  }, [addFlowTop]);
  // 2026-11-20 (owner request): the Import Network page (importNetwork.tsx) over the network list; Save checks the RPC URL serves the chain id, adds the network to the registry, and closes the page (Back / Cancel close it too)
  const editingNetwork = editingChainId != null ? getNetworkConfiguration(editingChainId) : undefined;
  const importNetworkOverlay = importNetworkVisible
    ? React.createElement(ImportNetwork, {
        key: editingChainId ?? 'new',
        initial: editingNetwork ? { name: editingNetwork.name, rpcUrl: editingNetwork.rpcUrl ?? '', chainId: editingNetwork.chainId, symbol: editingNetwork.symbol, explorerUrl: editingNetwork.explorerUrl ?? '' } : undefined,
        onAdd: async (network) => {
          if (editingChainId != null) await editNetwork(editingChainId, network);
          else await addCustomNetwork(network);
          setEditingChainId(null);
          closePanel('IMPORT_NETWORK', 'MeritWallet:importNetwork:saved');
        },
        onCancel: () => { setEditingChainId(null); closePanel('IMPORT_NETWORK', 'NAV_POP:MeritWallet:importNetworkCancel'); },
      })
    : null;
  // Back, and the setup's own Cancel, arm Config's resume first so Wallet Security is open again when Config is rebuilt
  const closeSecuritySetup = (reason: string) => {
    armSecurityResume();
    closePanel(securityAuthenticatorVisible ? 'SECURITY_AUTHENTICATOR_PANEL' : passwordSettingsVisible ? 'PASSWORD_SETTINGS' : recoverySettingsVisible ? 'RECOVERY_SETTINGS' : recoveryCodeVisible ? 'RECOVERY_CODE_SETTINGS' : recoveryFileVisible ? 'RECOVERY_FILE_SETTINGS' : recoveryPasskeyVisible ? 'RECOVERY_PASSKEY_SETTINGS' : recoveryQuestionsVisible ? 'RECOVERY_QUESTIONS_SETTINGS' : 'SECURITY_PASSKEY_PANEL', reason);
  };
  const securitySetupOverlay = securitySetupVisible && securitySetup
    ? React.createElement(SecuritySetupPage, {
        kind: securityAuthenticatorVisible ? 'totp' : passwordSettingsVisible ? 'password' : recoverySettingsVisible ? 'recovery' : recoveryCodeVisible ? 'code' : recoveryFileVisible ? 'file' : recoveryPasskeyVisible ? 'passkeyRecovery' : recoveryQuestionsVisible ? 'questions' : 'passkey',
        codeContent: configRecoveryCodeContent,
        questionsContent: React.isValidElement(configRecoveryQuestionsContent) ? React.cloneElement(configRecoveryQuestionsContent as React.ReactElement<Record<string, unknown>>, { host: securitySetup }) : configRecoveryQuestionsContent,
        fileContent: React.isValidElement(configRecoveryFileContent) ? React.cloneElement(configRecoveryFileContent as React.ReactElement<Record<string, unknown>>, { host: securitySetup }) : configRecoveryFileContent,
        passkeyRecoveryContent: React.isValidElement(configRecoveryPasskeyContent) ? React.cloneElement(configRecoveryPasskeyContent as React.ReactElement<Record<string, unknown>>, { host: securitySetup }) : configRecoveryPasskeyContent,
        recoveryContent: React.isValidElement(configRecoverySettingsContent) ? React.cloneElement(configRecoverySettingsContent as React.ReactElement<Record<string, unknown>>, { host: securitySetup }) : configRecoverySettingsContent,
        host: securitySetup,
        onClose: () => closeSecuritySetup('NAV_POP:MeritWallet:securitySetupCancel'),
        passwordContent: React.createElement(WalletPasswordSettings, {
          passwordMode: configPasswordMode,
          onPasswordModeChange: onConfigPasswordModeChange,
          persistedTimeoutContent: configPersistedTimeoutHours !== undefined && onConfigPersistedTimeoutHoursChange ? React.createElement(PersistedTimeoutPicker, { hours: configPersistedTimeoutHours, onChange: onConfigPersistedTimeoutHoursChange }) : undefined,
          passwordDescription: configPasswordDescription,
          mandatorySecurity: configMandatorySecurity,
          onMandatorySecurityChange: onConfigMandatorySecurityChange,
          mandatoryApproval: configMandatoryApproval,
          onMandatoryApprovalChange: onConfigMandatoryApprovalChange,
        }),
      })
    : null;
  // a reload never lands on a setup page: whatever the saved stack says, both start closed (they sit past the Wallet Security password)
  useEffect(() => {
    if (securityPasskeyVisible) closePanel('SECURITY_PASSKEY_PANEL', 'MeritWallet:securitySetup:bootClose');
    if (securityAuthenticatorVisible) closePanel('SECURITY_AUTHENTICATOR_PANEL', 'MeritWallet:securitySetup:bootClose');
    if (passwordSettingsVisible) closePanel('PASSWORD_SETTINGS', 'MeritWallet:securitySetup:bootClose');
    if (recoverySettingsVisible) closePanel('RECOVERY_SETTINGS', 'MeritWallet:securitySetup:bootClose');
    if (recoveryCodeVisible) closePanel('RECOVERY_CODE_SETTINGS', 'MeritWallet:securitySetup:bootClose');
    if (recoveryFileVisible) closePanel('RECOVERY_FILE_SETTINGS', 'MeritWallet:securitySetup:bootClose');
    if (recoveryPasskeyVisible) closePanel('RECOVERY_PASSKEY_SETTINGS', 'MeritWallet:securitySetup:bootClose');
    if (recoveryQuestionsVisible) closePanel('RECOVERY_QUESTIONS_SETTINGS', 'MeritWallet:securitySetup:bootClose');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const addAccountOverlay = addFlowTop != null && addAccountHost
    ? React.createElement(AddAccountFlow, { host: addAccountHost, wallet, activeAddress: activeAccountAddress, nativeWalletId, walletConnection, onDisconnectWallet, onDone: () => closePanel(addFlowTop, 'MeritWallet:addAccountFlow:done') })
    : null;
  // docs/re-architect_WIP/meritMigration.txt row 14: the one account detail screen (avatar, profile table, Private Key row); the host's accountDetailHost says how a save is signed and how a key is revealed.
  const roleAccounts = roleContext?.apiCoreSyncedMembers?.accounts;
  const roleDetail = agentPanelVisible
    ? { role: 'AGENT_ACCOUNT' as const, account: roleAccounts?.agentAccount, empty: 'No agent selected.' }
    : sponsorPanelVisible
    ? { role: 'SPONSOR_ACCOUNT' as const, account: roleAccounts?.selectedAccount ?? (activeAccountForDetail as NonNullable<typeof roleAccounts>['selectedAccount']), empty: 'No sponsor selected.' }
    : recipientPanelVisible
    ? { role: 'RECIPIENT_ACCOUNT' as const, account: roleAccounts?.recipientAccount, empty: 'No recipient selected.' }
    : undefined;
  // The active account's detail: the address picked from a list, else the active account (the panel opened from the header).
  const detailAddress = accountDetailAddress ?? String((activeAccountForDetail as { address?: string } | undefined)?.address ?? '').trim() ?? undefined;
  // 2026-11-08 (docs/design/meritWalletDesign.txt appendix A rows 3 and 5): the screen asks who holds the account (the wallet answers) and leaves when the account was removed
  // 2026-11-23 (owner: the account image's right click showed an empty Account Details in the browser wallet): a wallet whose host injects no account detail host still shows the account, read-only (no editing, no key reveal)
  const hostForDetail: AccountDetailHost = accountDetailHost ?? READ_ONLY_ACCOUNT_DETAIL_HOST;
  const detailHost: AccountDetailHost | undefined = hostForDetail && wallet
    ? {
        ...hostForDetail,
        accountSource: hostForDetail.accountSource ?? (async (address: string, symbol?: string) => {
          const value = await resolveAccountSource(wallet, address, activeAccountAddress, accountDetailGroup ?? undefined, symbol);
          return value;
        }),
        accountBalance: hostForDetail.accountBalance ?? (fetchBalance
          ? async (address: string) => {
              const value = await fetchBalance({ accountAddress: address }).catch(() => undefined);
              // 2026-11-11: the amount only; the confirmation words it where it shows it (RemoveAccountPanel)
              return value && value > 0n ? formatUnits(value, 18) : undefined;
            }
          : undefined),
        onAccountRemoved: (address: string, message?: string) => {
          // 2026-11-10 (docs/design/meritWalletDesign.txt appendix A row 9): the removal is traced and confirmed in MESSAGE_PANEL; the lists re-read when the wallet announces the change
          engineTrace('account:removed', { address, message });
          if (message) accountNoticeStore.publish(message, [address]);
          setAccountDetailAddress(null);
          // 2026-11-11 (owner): by name, never a pop of whatever is on top: the stack held MESSAGE_PANEL and ACCOUNT_PANEL, and a single pop left ACCOUNT_PANEL listed under the list we landed on
          closePanel('MESSAGE_PANEL', 'NAV_CLOSE:MeritWallet:accountRemoved');
          closePanel('ACCOUNT_PANEL', 'NAV_CLOSE:MeritWallet:accountRemoved');
        },
      }
    : hostForDetail;
  // 2027-01-01: the account type the details show is kept with the account's stack entry; opening an account again replaces the entry, and with it the type
  const detailEntry = useTopPanelEntryData<{ shownType?: 'sponsor' | 'recipient' | 'agent'; shownFor?: string }>(['ACCOUNT_PANEL', 'AGENT_PANEL', 'SPONSOR_PANEL', 'RECIPIENT_PANEL', 'STAKED_RECIPIENT_PANEL']);
  const keptTypeProps = (address: string | undefined) => {
    const shownFor = String(address ?? '').toLowerCase();
    return {
      keptType: detailEntry?.shownFor === shownFor ? detailEntry?.shownType : undefined,
      onKeepType: (shownType: 'sponsor' | 'recipient' | 'agent') => {
        const top = String(displayStackIds[displayStackIds.length - 1] ?? '');
        // a panel opened from the header carries no data of its own, so it is given some here
        if (!['ACCOUNT_PANEL', 'AGENT_PANEL', 'SPONSOR_PANEL', 'RECIPIENT_PANEL', 'STAKED_RECIPIENT_PANEL'].includes(top)) return;
        setEntryData(top, { ...getEntryData<object>(top), shownFor, shownType });
      },
    };
  };
  const accountDetailOverlay = !detailHost
    ? null
    : roleDetail
    ? roleDetail.account
      ? React.createElement(AccountDetailScreen, { account: roleDetail.account as spCoinAccount, role: roleDetail.role, host: detailHost, ...keptTypeProps(roleDetail.account.address) })
      : React.createElement('div', { style: walletFrameStyle.roleEmpty }, roleDetail.empty)
    : accountDetailVisible && detailAddress
    ? React.createElement(AccountDetailScreen, {
        account: { address: detailAddress, ...(accountDetail?.address === detailAddress ? { name: accountDetail.name, symbol: accountDetail.symbol, logoURL: accountDetail.avatarSrc } : {}) } as spCoinAccount,
        role: 'ACTIVE_ACCOUNT',
        host: detailHost,
        ...keptTypeProps(detailAddress),
      })
    // 2026-11-09 (owner: a panel open in the tree must not be blank): ACCOUNT_PANEL with no address to show (nothing picked, no active account) says so, as the role panels do
    : accountDetailVisible
    ? React.createElement('div', { style: walletFrameStyle.roleEmpty }, 'No account selected.')
    : null;

  // 2026-10-26 (owner report: TOKEN_PANEL's own TOKEN_LOGO/TOKEN_META_DATA
  // children never actually opened or closed anything — unlike
  // ACCOUNT_PANEL's AccountDetailScreen, which reads usePanelVisible on its
  // own ACCOUNT_LOGO/ACCOUNT_META_DATA pair). Root cause: this overlay used
  // to build the flat, static TokenDetailPanel (address/name/symbol rows,
  // no panel-tree awareness at all) instead of TokenPanel.tsx — the
  // package's own panel-tree-aware token screen, which already reads
  // TOKEN_META_DATA/TOKEN_LOGO visibility exactly the way AccountDetailScreen
  // reads its own pair (see this file's own 2026-10-20 doc comment above
  // previewToken: "TokenPanel.tsx ... already correctly uses" it) but was
  // never actually wired in here. TokenPanel is self-contained (reads
  // previewToken/chain/baseUrl via the engine's own hooks, same as
  // AccountDetailScreen reads its host), so no props are needed.
  // 2026-11-09 (owner: TOKEN_PANEL open in the panel tree but empty on screen; the trace showed tokenDetailVisible true, tokenDetailOverlay false, previewTokenAddress null): it is drawn whenever it is visible, not only when a token is
  // being previewed. TokenPanel decides what to show: the previewed token, else the buy or sell token, else its own "No token contract selected" notice (it closes itself when it was not opened from the panel tree).
  const tokenDetailOverlay = tokenDetailVisible ? React.createElement(tokenPanelOpen || !TokenSlotScreen ? TokenPanel : TokenSlotScreen, {}) : null;

  // No loading branch needed — unlike accounts/tokens, this row's own data
  // (networkRowsSource) is already fully in memory the moment the icon is
  // clicked; see onNetworkIconClick's own doc comment on MeritWalletProps.
  // 2026-11-09 (owner: opened from the panel tree, NETWORK_PANEL showed an empty body): the screen is the shared ConnectedNetworkPanel (the live network, or the previewed chain), drawn by the same base layout as the Account screen, and it shows whenever NETWORK_PANEL is visible, not only after a row click.
  const networkDetailOverlay = networkDetailVisible ? React.createElement(ConnectedNetworkPanel, {}) : null;

  // 2026-09-29, real bug fix — see passwordMode's own doc comment on
  // MeritWalletProps for the full root-cause. Highest priority in this
  // chain, deliberately: a locked wallet should block every other overlay
  // (detail panels, list pickers, the tab body itself), matching
  // panelTreeCallbacks.ts's own "every other radio-member open redirects
  // to PASSWORD_PANEL while locked" behavior — the UI should reflect the
  // same precedence the real engine already enforces.
  // 2026-10-03, on request ("whenever displaying the PASSWORD_PANEL, never
  // display AGENT_HEADER_PANEL") — shared by the password overlay below and the
  // agent header's render site, so both follow the one condition.
  const passwordPanelShowing = !!walletLocked || activeMainOverlay === 'PASSWORD_PANEL';
  const enrolledRecoveryMethods = recoveryMethods ?? [];
  // The stand-alone browser host has no app-level PasswordGateOrchestrator.
  // A restored PASSWORD_PANEL can therefore outlive the browser vault's
  // restored session and cover a wallet that is already unlocked. Pop that
  // stale overlay once the host has explicitly reported the unlocked state.
  React.useEffect(() => {
    if (walletLocked !== false || activeMainOverlay !== 'PASSWORD_PANEL') return;
    closePanel('PASSWORD_PANEL', 'NAV_POP:MeritWallet:staleUnlockedPasswordPanel');
  }, [walletLocked, activeMainOverlay, closePanel]);
  const passwordOverlay =
    passwordPanelShowing && recoveryPhrase && securitySetup && setupStage === 'warning'
      ? React.createElement(SecurityWarningScreen, { onContinue: () => { setSetupStage('phrase'); onRecoveryPhraseSaved?.(); } })
      : passwordPanelShowing && recoveryPhrase && securitySetup && setupStage === 'security'
      ? React.createElement(SecuritySetupScreen, { ...securitySetup, onDone: () => setSetupStage('warning') })
      : passwordPanelShowing && recoveryPhrase
      ? React.createElement(RecoveryPhraseScreen, { recoveryPhrase, onContinue: () => { if (securitySetup) setSetupStage('security'); else onRecoveryPhraseSaved?.(); }, autoHide: false })
      : passwordPanelShowing && pendingUnlock && securitySetup?.signIn
      ? React.createElement(UnlockSecondStep, {
          steps: pendingUnlock.steps,
          signIn: securitySetup.signIn,
          onPassed: () => { const held = pendingUnlock; setPendingUnlock(undefined); onPasswordSubmit?.(held.password, held.confirm); },
          onCancel: () => setPendingUnlock(undefined),
        })
      : passwordPanelShowing
      ? React.createElement(PasswordPanel, {
          mode: passwordMode,
          showTitle: false,
          icon: passwordIconSrc ? React.createElement(WalletImage, { src: passwordIconSrc, alt: 'Merit Wallet', style: lockLogoStyle }) : undefined,
          errorText: passwordErrorText,
          noticeText: passwordNoticeText,
          // 2026-11-13 (owner: sign-in options): on the unlock screen the steps switched on in Config -> Security (passkey, authenticator app) are asked for after the password and before the unlock goes ahead
          onSubmit: (password: string, confirm: string) => {
            const signIn = securitySetup?.signIn;
            const steps = signIn && passwordMode === 'unlock' ? requiredSignInSteps(signIn.options(), signIn.enrolled()) : undefined;
            if (steps && anySignInStep(steps)) {
              if (onPasswordVerify) void onPasswordVerify(password).then((ok) => { if (ok) setPendingUnlock({ password, confirm, steps }); });
              else setPendingUnlock({ password, confirm, steps });
            }
            else onPasswordSubmit?.(password, confirm);
          },
          submitting: passwordSubmitting,
          clearOnSubmit: true,
          footer: passwordPanelShowing && passwordMode === 'unlock' && passwordErrorText && onRecoverWallet
            ? React.createElement('button', {
                type: 'button',
                onClick: () => {
                  engineTrace('MeritWallet:recoveryOpen', {
                    methodTypes: enrolledRecoveryMethods.map(({ type }) => type),
                    wholeVaultAvailable: enrolledRecoveryMethods.some((method) => method.id === 'phrase' && method.type === 'phrase')
                      && enrolledRecoveryMethods.some((method) => method.id === 'recovery-code' && method.type === 'recovery-code'),
                  });
                  setPasswordRecoveryOpen(true);
                },
                style: passwordRecoveryStyle.link,
              }, 'Recover Password')
            : undefined,
        })
      : null;
  const passwordOverlayWithReset = passwordRecoveryOpen && onRecoverWallet
    ? React.createElement(PasswordRecoveryPanel, {
        recover: onRecoverWallet,
        availableMethods: recoveryMethods,
        phraseFree: phraseFreeRecovery,
        recoverLegacy: onLegacyRecoverWallet,
        // 2026-12-04: the methods that need a device action or the recovery service
        secretProviders: securitySetup?.credentials ? { 'passkey-prf': () => withPasskeyRoom(imagePlatform, () => derivePrfSecret(securitySetup.credentials!)) } : undefined,
        onCancel: () => setPasswordRecoveryOpen(false),
        onRecovered: () => setPasswordRecoveryOpen(false),
      })
    : passwordOverlay;

  // 2026-10-05 — PANEL_TREE_PANEL is a main-radio view (opened from Config), not a tab: it replaces the body
  // while it is the showing member, exactly like the other full-body overlays.
  const panelTreeOverlay = panelTreeVisible ? React.createElement(PanelTreePanel) : null;

  // 2026-10-23 — MERIT_INFO_PANEL is PANEL_TREE_PANEL's own sibling in the
  // same MAIN_RADIO_OVERLAY_PANELS radio group (the "Merit Wallet" header
  // title opens it, WalletHeader.tsx's handleTitleClick) — same "replaces
  // the body while showing" treatment. See meritInfoVisible's own doc
  // comment above for why this was missing.
  // 2026-10-24 (owner report: the extension's own About panel showed
  // "N/A" for every field, the web app's showed real data) — baseUrl was
  // left at its default ('', same-origin relative), exactly the
  // portability wrinkle MeritInfoPanelReal.tsx's own header comment
  // already flagged: a relative fetch of /assets/miscellaneous/
  // meritInfo.json resolves fine for the web app but not from the
  // extension's chrome-extension:// origin. walletAssetBaseUrl already
  // exists and is passed to WalletPanel/WalletSelectDropDownHosted below
  // for this exact reason ("a host on another origin, the extension,
  // passes the web app's address") — just never wired to this panel too.
  const meritInfoOverlay = meritInfoVisible
    ? React.createElement(MeritInfoPanelReal, { baseUrl: walletAssetBaseUrl })
    : null;

  // 2026-10-09 -- the result card of a swap (Success / error, from the shared runUniswapSwap flow). The web app shows MESSAGE_PANEL through its
  // overlayHost; a host without one (the extension) gets it here, in place of the body, until the user closes it.
  const messageOverlay = messageVisible ? React.createElement(ConnectedMessagePanel) : null;

  // 2026-10-13 (owner request): WALLET_PANEL, the active wallet's account.json. The web app shows it through its overlayHost (walletPanel slot); a host without one (the extension) gets it here, in place of the body.
  const walletPanelOverlay = walletPanelVisible ? React.createElement(WalletDetailScreen, { walletId: activeWalletId, baseUrl: walletAssetBaseUrl }) : null;

  // 2026-10-23 — gated on `activeChild != null`, not the coarser
  // panelTreeListOpen (= ASSET_SELECT_LIST_PANEL's own flag alone): the two
  // can genuinely disagree (parent open, no child flag actually set is a
  // real transient state), and sharedListHost is a React element — always
  // truthy as a VALUE even when it will render null internally — so gating
  // on the less precise flag would let this `??` chain stop here with
  // nothing on screen instead of correctly falling through to listOverlay/
  // gatedTabBody.
  // 2026-10-26 (diagnostic, owner report: right-clicking a token row still
  // shows a blank body after tokenDetailOverlay was switched to read
  // previewToken) -- logs which of these resolved truthy/falsy right
  // before the chain picks one, so the next capture shows which overlay is
  // actually winning instead of tokenDetailOverlay.
  panelTreeTrace('MeritWallet:body overlay chain', {
    messageOverlay: messageOverlay != null,
    passwordOverlayWithReset: passwordOverlayWithReset != null,
    panelTreeOverlay: panelTreeOverlay != null,
    meritInfoOverlay: meritInfoOverlay != null,
    addAccountOverlay: addAccountOverlay != null,
    accountDetailOverlay: accountDetailOverlay != null,
    accountDetailVisible,
    tokenDetailOverlay: tokenDetailOverlay != null,
    tokenDetailVisible,
    previewTokenAddress,
    networkDetailOverlay: networkDetailOverlay != null,
    walletPanelOverlay: walletPanelOverlay != null,
    activeChild: activeChild != null ? activeChild : null,
    listOverlay: listOverlay != null,
  });
  // the remote's account selector sits above every other open screen (add-wallet flow, wallet list, detail views) until Done / Cancel
  // the selector sits above whatever screens were open when it started (the wallet list is one of them); only an add / manage screen opened AFTER it started, from its own Manage button, goes above it
  const remoteStart = useRef<{ top?: PanelName; menu: boolean }>({ menu: false });
  const remoteWasOpen = useRef(false);
  if (remoteSelection && !remoteWasOpen.current) remoteStart.current = { top: addFlowTop, menu: addMenuVisible };
  remoteWasOpen.current = !!remoteSelection;
  const addFlowOpenedSinceRemote = addFlowTop !== remoteStart.current.top || (addMenuVisible && !remoteStart.current.menu);
  const remoteOverlay = remoteSelection && !addFlowOpenedSinceRemote ? renderAccountManagement() : null;
  const validateRemoteVisible = usePanelVisible('VALIDATE_REMOTE_CONNECT');
  const approvalPending = !!approvalPage;
  useEffect(() => {
    if (approvalPending) openPanel('VALIDATE_REMOTE_CONNECT', 'MeritWallet:approvalPage:open');
    else closePanel('VALIDATE_REMOTE_CONNECT', 'MeritWallet:approvalPage:close');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [approvalPending]);
  const approvalOverlay = approvalPage && validateRemoteVisible && !passwordOverlay ? approvalPage.element : null;
  const body =
    messageOverlay ?? passwordOverlayWithReset ?? approvalOverlay ?? remoteOverlay ?? panelTreeOverlay ?? meritInfoOverlay ?? importNetworkOverlay ?? securitySetupOverlay ?? addAccountOverlay ?? accountDetailOverlay ?? tokenDetailOverlay ?? networkDetailOverlay ?? walletPanelOverlay ?? (activeChild != null ? sharedListHost : null) ?? listOverlay ?? null;
  // The tab body always sits in the SAME slot of one Fragment ([overlay, tab body]): while a step popup is drawn in MESSAGE_PANEL it stays there (hidden) beside
  // the panel, so the popup's owner (the Sponsor trade button's confirm flow) is not unmounted by the panel opening. Switching between a bare element and a
  // Fragment instead would remount the whole tab.
  const showTabBody = body == null || (stepContentUp && body === messageOverlay);
  // the Rewards list opened by Unstake: it self-gates on SPONSOR_STAKING_LIST and is drawn inside WALLET_RADIO_PANELS (below the tab strip), skipped while the login page shows (the flag is remembered across sessions)
  const stakingListNode = !passwordPanelShowing
    ? (stakingHost ? React.createElement(ConnectedSponsorStakingList, { host: stakingHost }) : React.createElement(SponsorStakingListPanel, { recipients: [], stakeInfoByAddress: {}, decimals: 18, loading: false }))
    : null;
  // The screen that opened a message panel popup stays mounted (hidden) under it, or what was typed would be lost. It is the screen as it was drawn just before the popup went onto the stack.
  if (!panelPopup) underPopupRef.current = body === messageOverlay ? null : body;
  const hiddenOrNot = (hidden: boolean) => ({ style: popupStyle.hiddenWhen(hidden) });
  const bodyWithTab = React.createElement(PanelPopupHost.Provider, { value: true },
    popupUp ? messageOverlay : null,
    React.createElement('div', hiddenOrNot(popupUp), popupUp ? underPopupRef.current : body),
    React.createElement('div', hiddenOrNot(popupUp), showTabBody || (popupUp && underPopupRef.current == null) ? gatedTabBody : null));

  // Matches the real app's own per-tab titles (useActiveWalletPanelTitle.tsx,
  // its `sponsorshipPanelVisible`/`tradingTabVisible`/`sendTabVisible`/
  // `rewardsTabVisible` ternary) — PanelTitle's own default ("Trading
  // Station") only ever matched the Swap tab; without this, every other
  // tab kept showing that stale default instead of updating to reflect
  // which one is actually active.
  // 2026-10-02 — the password overlay's title was a bare 'Login', which is
  // wrong for setup mode (there's no account to log into yet). This is the
  // text that sits immediately right of the Back button (PanelTitle's
  // `title` prop) — NOT PasswordPanel's own inner <h2>, which keeps its
  // original "Create Your Merit Wallet Password" / "Unlock Merit Wallet"
  // wording. PasswordPanel's inner heading is suppressed here because this
  // component already shows the state in PanelTitle; passwordMode drives both.
  // 2026-10-15 (owner request): "Select Software Wallet" / "Select Hardware Wallet" / "Select Wallet", by the list's two footer boxes
  const walletListScreenTitle = useWalletListTitle(nativeWalletId === 'localVault' ? 'Extension' : nativeWalletId === 'serverKeystore' ? 'Web App' : undefined);
  // 2026-11-29 (owner): a token list opened from the Uniswap or the Zero X buy panel names the side and the engine, "Select Token to Buy (Uniswap V3)", the engine in the same amber small type as its tag on the Trading Station. The wallet's own sell / buy pills keep their titles (they have a list slot).
  // a notation after the title: 8.5 px and raised 6 px
  const engineTitle = (side: 'Buy' | 'Sell', engine: string): React.ReactNode =>
    React.createElement(React.Fragment, null, `Select Token to ${side} `, React.createElement('span', { style: engineTagStyle.inTitle }, `(${engine})`));
  const engineTokenTitle: React.ReactNode = (() => {
    // the wallet's own Buy pill is the Zero X engine's buy token (see its list params: 'Zero X Buy Token Select')
    if (listPanelOpen && activeListMode === 'buyToken') return engineTitle('Buy', 'Zero X');
    if (!listPanelOpen || activeListMode || activeListParams?.feedType !== FEED_TYPE.TOKEN_LIST) return undefined;
    const m = /^(Uniswap|Zero X) (Buy|Sell) Token Select$/.exec(String(activeListParams?.title ?? ''));
    if (!m) return undefined;
    // 2026-12-06 (owner): opened from the Sponsor tab, the sell list picks the token to sponsor with, so it is named for that, with no engine tag
    if (activeTab === 'SPONSOR' && m[2] === 'Sell') return 'Select Token to Sponsor';
    return engineTitle(m[2] as 'Buy' | 'Sell', m[1] === 'Uniswap' ? 'Uniswap V3' : 'Zero X');
  })();
  const panelTitle = messageVisible && confirmTitle
    ? confirmTitle
    : popupUp
    ? panelPopup!.title
    : stepContentUp && stepTitle
    ? stepTitle
    : messageOwnTitle && !stepContentUp
    ? messageOwnTitle
    : passwordOverlay
    ? passwordMode === 'setup' ? 'Create Account' : 'Account Login'
    : approvalOverlay
    ? approvalPage!.title
    : remoteSelection
    // 2026-11-07 (owner): "Add Merit <app> Account(s)", the app whose accounts the person is choosing from (this one: the extension's vault, or the web app)
    ? `Add Merit ${nativeWalletId === 'localVault' ? 'Extension' : 'Web App'} Account(s)`
    : securitySetupVisible
    ? (securityAuthenticatorVisible ? 'Authenticator App Setup' : passwordSettingsVisible ? 'Password Settings' : recoverySettingsVisible ? 'Seed Phrase Recovery Settings' : recoveryCodeVisible ? 'One-Time Recovery Code' : recoveryFileVisible ? 'Recovery File or Paper Key' : recoveryPasskeyVisible ? 'Recovery Passkey' : recoveryQuestionsVisible ? 'Personal Questions' : 'Sign-In Passkeys')
    : importNetworkVisible
    ? (editingChainId != null ? 'Edit Network' : 'Add Custom Network')
    : importWalletPanelLeafVisible
    ? 'Import Wallet'
    : walletListLeafVisible
    ? walletListScreenTitle
    : createAccountLeafVisible && addMenuVisible && panelTreeListOpen
    // 2026-11-07 (owner): Create a Merit Account is the Account Details screen in add mode
    ? 'Add New Account'
    : addMenuVisible && panelTreeListOpen
    ? `${pillWalletId ? walletName(pillWalletId) : 'Merit Wallet'} Manager`
    : panelTreeVisible
    ? 'Exchange Context'
    : meritInfoVisible
    ? 'About Merit Wallet'
    : accountDetailVisible
    ? `${shownAccountType.charAt(0).toUpperCase()}${shownAccountType.slice(1)} Account Details`
    : sponsorPanelVisible && openedFromHeader
    ? 'Wallet Account'
    : tokenDetailVisible
      ? 'Token Details'
      : networkDetailVisible
        ? 'Network Details'
        : engineTokenTitle
        ? engineTokenTitle
        : (activeListMode && DEFAULTS_LIST_TITLES[activeListMode as keyof typeof DEFAULTS_LIST_TITLES])
        ? DEFAULTS_LIST_TITLES[activeListMode as keyof typeof DEFAULTS_LIST_TITLES]
        : activeListMode === 'sellToken' ||
    activeListMode === 'buyToken' ||
    activeListMode === 'sendToken'
      // 2026-11-19 (owner): the title names the role the pick is for, not the shared list's generic "Select a Token"
      ? (activeListMode === 'sellToken' ? (activeTab === 'SPONSOR' ? 'Select Token to Sponsor' : 'Select Token to Sell') : activeListMode === 'buyToken' ? 'Select Token to Buy' : 'Select Token to Send')
      : activeListMode === 'rewardsAccount'
        ? (activeListParams?.title ?? 'Select Rewards Account')
      : activeListMode === 'sendRecipient'
        ? 'Select Recipient to Receive Token'
        : activeListMode === 'account'
          // 2026-11-16 (owner): the account list picks the account that signs, which is the sponsor; the recipient and agent lists, opened from the Sponsor tab or the panel tree, are named for what they pick.
          ? 'Select Active Wallet Account'
          : activeListMode === 'network'
            ? 'Select Network'
            : listPanelOpen && activeChild === 'ACCOUNT_LIST'
            ? 'Select Recipient to Receive Token'
            : listPanelOpen && activeChild === 'ACCOUNT_RECIPIENT_LIST'
            // 2026-11-19 (owner): opened from the Sponsor tab, the recipient list is where the sponsor picks who to sponsor
            ? (activeTab === 'SPONSOR' ? 'Select Recipient To Sponsor' : 'Select Active Recipient Account')
            : listPanelOpen && activeChild === 'ACCOUNT_AGENT_LIST'
            ? 'Select Active Agent Account'
            : activeTab === 'SWAP'
          ? 'Trading Station'
          : activeTab === 'SEND'
            ? 'Send Token'
            : activeTab === 'SPONSOR'
              ? 'Add Sponsorship'
              : activeTab === 'REWARDS'
                ? stakingListVisible
                  ? stakingListMode.kind === 'claim' ? `Claim ${stakingListMode.role} Rewards` : 'Unstake Sponsor Rewards'
                  : 'Rewards Management'
                : configTitle(walletType);

  // 2026-11-09 (owner design): the refresh tree of this wallet (refresh/refreshTree.ts); every screen's loaded data is a node in it
  const refreshTreeRef = useRef<ReturnType<typeof createRefreshTree> | undefined>(undefined);
  if (!refreshTreeRef.current) refreshTreeRef.current = createRefreshTree();
  const refreshTree = refreshTreeRef.current;
  // 2026-11-09 (owner): the Refresh button stays disabled until the tree has finished, not only while the host's own step runs: the token changed and the tree has not reported done yet means busy (no gap between the two)
  const [treeDoneToken, setTreeDoneToken] = useState(refreshToken ?? 0);
  const imageCacheValue = useMemo(() => ({ caches: iconCachesRef.current!, baseUrl: baseUrl ?? '' }), [baseUrl]);
  const refreshBusy = !!refreshing || (refreshToken ?? 0) !== treeDoneToken;

  // 2026-11-20: the header arrow's action is a value now (it was written inline on the arrow), so the host can hold it: a browser host runs it when the PHONE's back button is pressed.
  const stackTop = displayStackIds[displayStackIds.length - 1] as string | undefined;
  const screenAboveList = displayStackIds.length > 1 && !!stackTop && !/LIST/.test(stackTop);
  // 2026-12-15: an open list counts for Back only when it is on THIS tab's stack. The list state is one shared value; with an account list open on Swap, Back on the Send tab used to close it (and do nothing visible) instead of going to the tab you came from.
  const listOnThisTab = displayStackIds.some((id) => /LIST/.test(String(id)));
  // 2026-12-15 (owner: Back returns to the tab you came from): at a tab's root, with another tab visited before it, Back goes to that tab (as it was left). The visit order is read each render; a tab switch changes the stack, so this follows it.
  // 2026-12-16 (owner, ONE stack): Back pops one entry of the one stack and never crosses tabs; at a tab's own entry [0] there is nothing to pop (the arrow is red).
  const handleBack = (
            popupUp
              ? () => { if (!panelPopupStore.takeBack()) closePanel('NAV_POP:MeritWallet:panelPopupBack'); }
              : approvalOverlay
              ? approvalPage!.onCancel
              : remoteSelection
              ? remoteSelection.onCancel
              : accountDetailVisible
              ? () => {
                  setAccountDetailAddress(null);
                  closePanel('NAV_POP:MeritWallet:accountDetailBack');
                }
              : tokenDetailVisible
                ? () => {
                    if (previewToken) setPreviewTokenContract(undefined);
                    closePanel('NAV_POP:MeritWallet:tokenDetailBack');
                  }
                : networkDetailVisible
                  ? () => {
                      setNetworkDetailId(null);
                      closePanel('NAV_POP:MeritWallet:networkDetailBack');
                    }
                  : securitySetupVisible
                  ? () => closeSecuritySetup('NAV_POP:MeritWallet:securitySetupBack')
                  : importNetworkVisible
                  ? () => { setEditingChainId(null); closePanel('IMPORT_NETWORK', 'NAV_POP:MeritWallet:importNetworkBack'); }
                  : addFlowTop != null
                    ? () => closePanel(addFlowTop, 'NAV_POP:MeritWallet:addFlowBack')
                    // 2026-10-28, real bug fix (live report, Test page:
                    // "the down chevron points up" after Back from the
                    // Sponsor tab's recipient list, and never reverts) —
                    // activeListMode is null for a list opened directly
                    // through openActiveListPanel rather than this
                    // component's own setActiveList (RecipientSelectDropDown.tsx's
                    // ACCOUNT_RECIPIENT_LIST among them — it only ever
                    // recognizes its own 'account'/'network' fallback modes,
                    // see this file's own activeListMode derivation comment),
                    // so Back fell through to the generic stack-pop below,
                    // which never calls closeActiveListPanel — the list's
                    // flags stayed stuck true, and the chevron (which reads
                    // ACCOUNT_RECIPIENT_LIST's own visibility) stayed
                    // pointing up forever. activeChild (useActiveListPanelChild,
                    // already this file's own single source of truth
                    // elsewhere) covers all six ACTIVE_LIST_PANEL_MODES
                    // members, not just two — same close action already
                    // proven correct for account/network.
                    // 2026-12-15 (owner: Back did nothing after the header logo opened About Merit Wallet over the open account list): Back pops the TOP of the display stack. The list branch applies only while the list IS the top screen; with another screen
                    // (About, a detail) above it, the stack pop below closes that screen first and the list is still under it.
                    // 2026-12-17 (owner: every screen is pushed, Back walks them in reverse): a list with another screen under it above the tab's own entry (the stack is longer than [tab, list]) goes back with a plain stack pop, which shows the screen under it; the list close below also closed the shared list containers and blanked that screen.
                    : (activeListMode || activeChild != null) && listOnThisTab && !screenAboveList && displayStackIds.length <= 2
                      ? () => setActiveList(null)
                      : () => { closePanel('MeritWallet:back'); activeListPanelStore.restoreCovered(); }
  );
  // 2026-12-17: lists covered by a newer list are forgotten once the stack is back to the tab's own entry.
  React.useEffect(() => { if (displayStackIds.length <= 1) activeListPanelStore.clearCovered(); }, [displayStackIds.length]);
  const handleBackRef = React.useRef(handleBack);
  handleBackRef.current = handleBack;
  // does Back have somewhere to go? (an overlay, a detail screen or an open list, or more than the one home tab on the screen stack; never on the password screen)
  const canGoBack = !passwordPanelShowing && (!!approvalOverlay || !!remoteSelection || accountDetailVisible || tokenDetailVisible || networkDetailVisible || importNetworkVisible || securitySetupVisible || addFlowTop != null || ((!!activeListMode || activeChild != null) && listOnThisTab) || displayStackIds.length > 1);
  const navigationKey = [canGoBack, displayStackIds.length, !!approvalOverlay, !!remoteSelection, accountDetailVisible, tokenDetailVisible, networkDetailVisible, importNetworkVisible, securitySetupVisible, addFlowTop ?? '', activeListMode ?? '', activeChild ?? ''].join('|');
  React.useEffect(() => {
    onNavigationChange?.({ canGoBack, depth: canGoBack ? Math.max(1, displayStackIds.length - 1) : 0, goBack: () => { engineTrace('nav:BACK pressed', { navStack: displayStackIds.join(' > '), tab: getActiveStackName(), stack: displayStackIds.join(' > '), goesTo: displayStackIds.length > 1 ? `pop ${stackTop}` : 'list/screen close or none' }); handleBackRef.current(); } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigationKey]);
  // 2026-12-15 (owner: log the navigation in the ladybug log, then check that Back retraces it): one "nav:state" line each time the tab, the stack or the visit order changes.
  const navLine = `${getActiveStackName()}|${displayStackIds.join('>')}`;
  React.useEffect(() => {
    engineTrace('nav:state', { navStack: displayStackIds.join(' > '), tab: getActiveStackName(), stack: displayStackIds.join(' > '), canGoBack });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navLine]);
  React.useEffect(() => () => onNavigationChange?.({ canGoBack: false, depth: 0, goBack: () => undefined }), []); // eslint-disable-line react-hooks/exhaustive-deps
  // opt-in: the visible tab goes on an empty screen stack (see seedTabOnStack)
  React.useEffect(() => {
    if (!seedTabOnStack || passwordPanelShowing || displayStackIds.length > 0) return;
    openPanel(TAB_PANEL_IDS[activeTab], 'MeritWallet:seedActiveTab');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedTabOnStack, passwordPanelShowing, displayStackIds.length, activeTab]);
  // 2026-12-21 (owner, Android): a long press on a picture made Chrome show its own "Open image in new tab" menu on top of the panel the long press opened.
  // The browser menu is the default action of the `contextmenu` event on an <img>; cancel it for pictures only. No stopPropagation, so the wallet's own onContextMenu handlers still run.
  const frameCleanup = React.useRef<(() => void) | undefined>(undefined);
  const clickSeqRef = React.useRef(0);
  const lastClickAt = React.useRef(0);
  const stackNamesRef = React.useRef<string[]>([]);
  stackNamesRef.current = (displayStackIds ?? []).map(String);
  const frameRef = React.useCallback((element: HTMLElement | null) => {
    frameCleanup.current?.();
    frameCleanup.current = undefined;
    wheelRef(element);
    if (!element) return;
    const onContextMenu = (event: Event) => {
      const target = event.target as HTMLElement | null;
      // 2026-12-24 (owner: right click on an image opens nothing; add debugging): every right click is listed in the ladybug dump with what was under the pointer, so a click no image handler answered can be seen (no rightClick:iconHandler line follows it)
      { const chain: string[] = []; for (let n: HTMLElement | null = target; n && chain.length < 6; n = n.parentElement) if (n.id) chain.push(n.id); engineTrace('rightClick:seen', { tag: target?.tagName, src: String(target?.getAttribute?.('src') ?? '').replace(/^.*\/assets\//, '/assets/').slice(0, 90), idsAbove: chain.join(' < ') }); }
      if (target && target.tagName === 'IMG') event.preventDefault();
    };
    element.addEventListener('contextmenu', onContextMenu, true);
    // 2026-12-24 (owner: record all the clicks and what happens after each one): every click, double click and right click in the wallet is listed with what was under the pointer (click:seen), and 0.7 s later with what the wallet did about it (click:after: the panel stack and the pictures still loading)
    const record = (event: Event) => {
      const mouse = event as MouseEvent; const target = event.target as HTMLElement | null; if (!target) return;
      lastClickAt.current = Date.now(); (globalThis as { __meritLastClickAt?: number }).__meritLastClickAt = lastClickAt.current;
      const seq = (clickSeqRef.current += 1); const chain: string[] = []; for (let n: HTMLElement | null = target; n && chain.length < 5; n = n.parentElement) if (n.id) chain.push(n.id);
      const control = target.closest?.('button,[role=button],a,[role=tab],[role=radio]') as HTMLElement | null;
      engineTrace('click:seen', { n: seq, type: event.type, button: mouse.button, tag: target.tagName, text: String(control?.getAttribute('aria-label') ?? control?.textContent ?? target.getAttribute?.('alt') ?? '').trim().slice(0, 40), src: String(target.getAttribute?.('src') ?? '').replace(/^.*\/assets\//, '/assets/').slice(0, 80), idsAbove: chain.join(' < '), stackBefore: stackNamesRef.current.slice(-3).join(' > ') });
      afterDelay(700, () => { engineTrace('click:after', { n: seq, type: event.type, stackNow: stackNamesRef.current.slice(-3).join(' > '), depth: stackNamesRef.current.length, picturesStillLoading: picturesStillLoading() }); });
    };
    element.addEventListener('click', record, true);
    element.addEventListener('contextmenu', record, true);
    element.addEventListener('dblclick', record, true);
    // 2026-12-24 (owner: the picture loads about 4 times; put a debug line on every load): every picture request the browser makes for an account/token/network picture is listed with when it started, how long it took and whether it came from the browser cache (bytes 0) or the network
    let pictureWatch: PerformanceObserver | undefined;
    try {
      pictureWatch = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as PerformanceResourceTiming[]) {
          if (!/\/assets\/(accounts|blockchains)\/.*\.png/i.test(entry.name)) continue;
          // only what the person's last click can have asked for (the background preload would fill the 150-line trace): an original (large) picture, or any picture within 20 s of the last click
          if (/_(SM|MD)\.png/i.test(entry.name) && Date.now() - lastClickAt.current > 20000) continue;
          engineTrace('picture:net', { file: entry.name.replace(/^.*\/assets\//, '/assets/').slice(0, 100), by: entry.initiatorType, startedAtMs: Math.round(entry.startTime), tookMs: Math.round(entry.duration), waitedMs: Math.round(entry.requestStart > 0 ? entry.requestStart - entry.startTime : 0), bytes: entry.transferSize, from: entry.transferSize === 0 ? 'browser cache' : 'network' });
        }
      });
      pictureWatch.observe({ type: 'resource', buffered: false });
    } catch { /* no resource timing: no picture lines */ }
    frameCleanup.current = () => { pictureWatch?.disconnect(); element.removeEventListener('contextmenu', onContextMenu, true); element.removeEventListener('click', record, true); element.removeEventListener('contextmenu', record, true); element.removeEventListener('dblclick', record, true); };
  }, [wheelRef]);

  return (
    <ImageCacheContext.Provider value={imageCacheValue}>
    <TableDataScaleProvider percent={tableScale.percent} onChange={tableScale.setPercent} min={TABLE_SCALE_MIN} max={TABLE_SCALE_MAX}>
    <MetaTableScaleProvider percent={metaTableScale.percent} onChange={metaTableScale.setPercent} min={META_SCALE_MIN} max={META_SCALE_MAX}>
    <AccountRoleSourceContext.Provider value={accountRoleSource}>
    <PanelSizeScaleProvider percent={panelSizeScale.percent} onChange={panelSizeScale.setPercent} min={PANEL_SCALE_MIN} max={PANEL_SCALE_MAX}>
    <MessagePanelsScaleProvider percent={messagePanelsScale.percent} onChange={messagePanelsScale.setPercent} min={MESSAGE_SCALE_MIN} max={MESSAGE_SCALE_MAX}>
    <MouseScrollProvider percent={mouseScroll.percent}>
    <OwnDisplayScale own={ownScale} scale={frameScale}>
    <RefreshTreeProvider tree={refreshTree} refreshToken={refreshToken ?? 0} onDone={setTreeDoneToken}>
    <WalletBalanceContext.Provider value={walletBalanceValue}>
    {/* 2026-10-09: connect mode is derived from "no active account"; every action button below turns into a Connect button that opens the account list. */}
    <WalletConnectProvider hasAccount={!!String(activeAccountAddress ?? '').trim()} activeAddress={String(activeAccountAddress ?? '').trim()} openAccountList={() => setActiveList('account')}>
    <ActiveAccountProfileContext.Provider value={activeAccountEntry ? { address: activeAccountEntry.address, name: activeAccountEntry.name, symbol: activeAccountEntry.symbol, logoURL: activeAccountEntry.iconSrc } : undefined}>
    <div ref={frameRef} className={walletFrameClassName} style={ownScale ? walletFrameStyle.scaled(walletFrameStyle.frame(fullWidth, docked), frameScale.percent * FRAME_BASE_FACTOR) : walletFrameStyle.frame(fullWidth, docked)}>
      <style>{walletFrameCss}</style>
      {/* 2026-11-18: the login screen has its own header with no ladybug, so the debug button sits in its corner (the normal header carries it otherwise) */}
      {passwordPanelShowing && (
        <div style={debugBugStyle.corner}>
          <DebugBugButton />
        </div>
      )}
      {/* 2026-10-13 (owner request): the login / create-account page has its OWN grey header (LOGIN_HEADER): a text title and the close button, nothing else.
          While it shows, the network header and the account header below are not rendered. */}
      {passwordPanelShowing && (
        // 2026-11-19 (owner): the grey header is ALWAYS on the login screen (it holds the close X, and the ladybug sits left of it), so it is not behind the panel-tree switch
        <LoginHeader
          title={passwordRecoveryOpen ? 'Recover Merit Wallet' : (recoveryPhrase || passwordMode === 'setup') ? 'Create Merit Wallet Account' : 'Merit Wallet Login'}
          onClose={onClose}
          appType={appType}
          wwwIconSrc={wwwIconSrc}
          closeIconSrc={closeIconSrc}
        />
      )}
      {!passwordPanelShowing && (
      <PanelGate panel={'WALLET_NETWORK_HEADER'}>
        <WalletNetworkHeader
          mode="normal"
          leftSlot={
            <NetworkSelectDropDown
              label={activeNetworkRow?.name ?? (networksLoading ? '' : undefined)}
              symbol={activeChainInfo?.symbol ?? activeNetworkRow?.symbol}
              name={activeChainInfo?.name ?? activeNetworkRow?.name}
              id={activeNetworkRow?.id}
              // 2026-09-16, on live report ("the NetworkSelectDropDown is
              // not showing the network icon in the WALLET_NETWORK_HEADER")
              // — activeNetworkRow.iconSrc was already real (same value the
              // Select Network list's own rows resolve their icon from
              // below), this render site just never turned it into an
              // <img> and passed it into NetworkSelectDropDown's own icon
              // slot — same conversion the network-list rows already do.
              icon={
                activeNetworkRow?.iconSrc
                  ? React.createElement(AccountPicture, {
                      fallbackSrc: STATIC_ASSET_ICON_URL,
                      src: activeNetworkRow.iconSrc,
                      alt: '',
                      style: fitImageStyle,
                    })
                  : undefined
              }
              onSelectClick={() => toggleList('network')}
              // 2026-11-24 (owner): a single click on the header image no longer opens NETWORK_PANEL; only a press and hold (or a right click) does
              onIconOpened={activeNetworkRow ? () => { onNetworkIconClick?.(activeNetworkRow.id); } : undefined}
              chevronUp={activeListMode === 'network' || activeChild === 'NETWORK_LIST'}
            />
          }
          titleBadgeSrc={titleBadgeSrc}
          extraActions={<DebugBugButton />}
          onRefresh={onRefresh}
          refreshing={refreshBusy}
          onClose={onClose}
          appType={appType}
          wwwIconSrc={wwwIconSrc}
          closeIconSrc={closeIconSrc}
        />
      </PanelGate>
      )}
      {/* 2026-10-02 — WALLET_ACCOUNT_HEADER had no reader anywhere: this render
          site is the only one in the app (the app's own
          components/views/Headers/PanelSubTitle.tsx, which also rendered a
          WalletAccountHeader, turned out to be dead code — imported by nothing),
          and it rendered ungated, so toggling the flag in the panel tree did
          nothing. `lazyLoad={false}` matches the network header directly above:
          keep the account row mounted and hide it, rather than unmounting and
          re-running its onIconClick/onSelectClick wiring on every toggle. */}
      {!passwordPanelShowing && (
      <PanelGate panel={'WALLET_ACCOUNT_HEADER'}>
        <WalletAccountHeader
          icon={activeAccountEntry?.icon}
          address={activeAccountEntry?.address}
          symbol={activeAccountEntry?.symbol}
          name={activeAccountEntry?.name}
          placeholderLabel="Select Account"
          onSelectClick={() => toggleList('account')}
          // 2026-11-24 (owner): a single click on the header avatar no longer opens ACCOUNT_PANEL; only a press and hold (or a right click) does
          onIconOpened={(address) => { if (address) onAccountIconClick?.(address); }}
          walletName={activeWalletName}
          roles={accountRoles}
          // 2026-12-01 (owner: remove the S R A strip at the right of the header account title): the strip now sits beside the name in the pill (ACCOUNT_ROLE_COMPONENT inside the account dropdown), so nothing is drawn at the right edge
          roleSlot={null}
        />
      </PanelGate>
      )}
      {/* 2026-09-24, AGENT_HEADER_PANEL EXT wiring — mounted with the real,
          live agentName (see the useAgentAccount() call above) rather than
          fully inert. Positioned to match the real web app's own
          components/views/MeritWallet.tsx, which renders
          <AgentHeaderContainer /> immediately before its own tab-strip
          area (MenuTabHeaderBar) — same relative position here, just
          before the PanelTitle/MenuTabHeaderBar block below. Self-gates
          via its own internal PanelGate(AGENT_HEADER_PANEL) default, so
          this renders nothing unless/until something opens that panel.
          2026-09-25: agentName wired real (see this file's own
          useAgentAccount comment above for what's still deferred — the
          picker's own icon dependency chain). */}
      {/* Never shown on the Account Login / Create Account screen, whatever the
          AGENT_HEADER_PANEL flag says. Unmounting (not just hiding) also drops
          the Ctrl+Alt+A shortcut while locked, which is intended: there is no agent
          to pick before the wallet is unlocked. */}
      {!passwordPanelShowing && (
        <AgentHeaderPanel agentName={agentAccount?.name} agentLogoURL={agentAccount?.logoURL}>
          {/* 2026-10-08 (docs/meritWalletNpmDesignToDo.txt row 5): the default is the engine-wired picker (AgentSelectDropDown.tsx in this
              package), the same one the web app uses, instead of an inert pill. A host can still pass its own through agentSelectSlot. */}
          <ConnectedAgentSelectDropDown />
        </AgentHeaderPanel>
      )}
      <div style={walletFrameStyle.body}>
        {/* 2026-10-03 — PANEL_TITLE and MENU_TAB_HEADER_BAR rendered ungated
            here: the only reads of those flags were the Ctrl+Alt+T / Ctrl+Alt+A key
            handlers, so a tree-row toggle changed the store and nothing else.
            The web app's own wrappers (ActiveWalletPanelTitle,
            AccountPanelContent) already gate them; this render site did not. */}
        {/* 2026-10-13 (owner request): no title row ("Account Login" / "Create Account") under the grey header on the login screen: the grey header already says it. */}
        {!passwordPanelShowing && (
        <PanelGate panel={'PANEL_TITLE'}>
        <PanelTitle
          title={panelTitle}
          onMenuClick={handleMenuClick}
          menuOpen={menuTabHeaderVisible}
          // 2026-10-03, on request — on the Account Login / Create Account
          // screen the title bar shows only its title: no back button (nothing
          // to go back to while locked) and no hamburger menu.
          // 2026-12-15 (owner): the back arrow is off when the active tab's display stack is at its root and nothing else (an overlay, a detail screen, a list) can be popped: canGoBack is false then
          // 2026-12-16 (owner: remove the rule that hides the back arrow at the top of Swap, Send, Sponsor and Rewards): the arrow is always drawn, except on the password screen. canGoBack still tells the host whether Back has somewhere to go.
          // 2026-12-17 (owner: instead of a red arrow when Back has nowhere to go, hide it): at the root of any of the four tabs (nothing to pop) the arrow is not drawn at all; it also stays off on the password screen.
          hideBackButton={(passwordPanelShowing || !canGoBack)}
          hideMenuButton={passwordPanelShowing}
          // 2026-09-15 — the back arrow already existed (inert, no
          // onBackClick ever passed); now real whenever a list overlay is
          // open, closing it back to the tab it was opened from.
          // 2026-10-05, task 11c (live report: back arrow did nothing
          // with SPONSORSHIP_PANEL open — no detail overlay was open,
          // so this was `undefined` and the click was inert) — final
          // fallback is now the real panel-tree pop-top: closePanel's
          // legacy string-first overload pops the top IS_STACK_COMPONENT
          // off displayStack, hides it (NAV_CLOSE: invoker →
          // radio-restore-on-pop) and re-opens whatever is next on the
          // stack (usePanelTree.ts's closePanel pop-top branch). No-ops
          // safely when the stack is empty. Same call shape as the web
          // app's own ActiveWalletPanelTitle back button.
          onBackClick={handleBack}
          backTitle={popupUp ? panelPopup!.backTitle : undefined}
        />
        </PanelGate>
        )}
        {/* Only the tab STRIP follows MENU_TAB_HEADER_BAR; the body below it
            is WALLET_RADIO_PANELS' and must not collapse with it. */}
        {/* 2026-10-03, on request — the tab strip is also hidden while the
            password panel is active (it collapses; the body below it, which IS
            the password form, is untouched). */}
        {/* 2026-10-12 (accountAuthDesign row 11): while another wallet is deciding on a request, one neutral line says so (nothing shows when nothing is pending). 2026-10-13: it is OUTSIDE the tab header bar, so it also shows over the lock screen, and it
            also says how a request just ended ("Merit extension did not approve: User rejected the request."). */}
        {/* 2026-10-14 (owner request): the waiting / did-not-approve notice is a MESSAGE_PANEL message (useApprovalMessagePanel, called above), not a line over the wallet. */}
        <MenuTabHeaderBar open={menuTabHeaderVisible && !passwordPanelShowing} activeTab={highlightedTab} onTabClick={handleTabClick}>
          {/* 2026-09-22 — `body` (whichever of tabBody/listOverlay/the
              three detail overlays is currently active — see that
              variable's own definition above) now renders through the
              real, shared WALLET_RADIO_PANELS gate instead of directly,
              matching the Web App's own RadioOverlayPanelHost, which
              WalletRadioPanels.tsx there already wraps this same way. Real
              shared code now, not two independently-hand-synced copies —
              see docs/npmPanelDisplayIssue.md. */}
          <WalletRadioPanels>{bodyWithTab}{stakingListNode}</WalletRadioPanels>
        </MenuTabHeaderBar>
      </div>
      <WalletSessionDialogs dialog={sessionDialog} onClose={() => setSessionDialog(null)} session={walletSession} />
      {/* 2026-09-24, SPONSOR_STAKING_LIST EXT wiring (minimal bar) — mounted
          unconditionally, as a sibling of the tab body rather than folded
          into it, since it's a real web-app overlay (opened from
          ManageSponsorshipsPanel's "Staked" row Unstake button, above) that
          layers on top of whichever tab was already showing, not a tab
          itself. Self-gates via its own internal PanelGate(SPONSOR_STAKING_LIST)
          default, so this renders nothing until openPanel above actually
          opens it. Inert defaults (empty recipients/no data) — no real
          on-chain staking-list feed exists in the extension yet; see
          docs/npmMigrationDesign.md's own dated entry on that real,
          separately-scoped gap. */}
      {/* 2026-10-03 — skipped when a consumer supplies overlayHost: that host
          (the web app's RadioOverlayPanelHost) already mounts its own real
          SponsorStakingListPanel on the same SPONSOR_STAKING_LIST flag, so
          this inert copy rendered a second, empty table under it. */}
      {/* 2026-10-14 (owner report: the locked extension showed the staking list instead of the login form): this overlay self-gates on a flag the extension REMEMBERS across sessions, so it must not draw while the login page is showing. */}
      {/* 2026-11-07 (owner report: the Rewards Management list overlapped the tab bar): this list now sits INSIDE WALLET_RADIO_PANELS, under the tab strip, like every other body (see the WalletRadioPanels line above), not here as a sibling of the whole wallet. */}
      {/* 2026-09-27, STAKING_CONTROLLER_PANEL EXT wiring — render the portable
          StakingControllerPanel shell as a sibling overlay, same pattern as
          SponsorStakingListPanel above. Once Phase B.2 wires the real
          exchangeTradingPair/connectTradeButton slots into
          SponsorshipPanel, this shell was meant to migrate to the
          recipientSelectPanel slot and the inert fallback would drop out.
          2026-09-29 fix #1 (real bug report — this shell bled through under
          every tab, not just SPONSOR): gated on activeTab === 'SPONSOR'
          directly, since usePanelVisible's own flag only answers "has this
          panel ever been opened," not "is SPONSOR the tab showing right
          now."
          2026-09-29 fix #2 (real bug report — "Recipient Name not Specified"
          duplicated on screen): even correctly confined to the SPONSOR tab,
          this shell is currently pure duplicate content. Its ENTIRE render
          (see StakingControllerPanel.tsx) is a config cog + "You are
          Sponsoring" + recipientContent — nothing else; the config cog's
          own target (SPONSOR_CONFIG_PANEL) isn't wired into this tab body
          anywhere. SponsorshipPanel's own inert fallback below (used
          because no real recipientSelectPanel/exchangeTradingPair/etc.
          slots are passed to it yet — see ITS OWN doc comment) already
          renders the identical "You are Sponsoring" header, PLUS the real,
          wired amount inputs and submit button this shell doesn't have.
          Disabled entirely rather than left duplicating that header until
          Phase B.2 actually gives this shell something unique to show
          (real sponsor-rate config, once SPONSOR_CONFIG_PANEL is wired) —
          re-enable then, not before.
      {activeTab === 'SPONSOR' && !passwordPanelShowing && (
        <StakingControllerPanel
          sponsorMode={'SPONSOR' as StakingControllerPanelMode}
          recipientContent={stakingControllerRecipientContent}
          configCog={stakingControllerConfigCog}
        />
      )}
      */}
      {/* 2026-09-14, on request ("put a marker on the wallet to be sure",
          later "this marker is to be updated... for every deploy in the
          extension package") — a small, permanent identity+freshness stamp
          on the component ITSELF, not just the host page's own build-number
          tag (e.g. the extension's sidepanel.html #build-tag). That tag
          only confirms which page build is loaded; it says nothing about
          which component actually rendered inside it, or whether THIS
          component is current. This one does: it's baked into
          MeritWallet.tsx itself, so it appears wherever this exact shared
          component is used (the extension today; the web app too, if/when
          it re-adopts this component) — a direct, unambiguous "yes, this is
          genuinely @sponsorcoin/spcoin-panels' MeritWallet, at build N"
          signal, not an inference from layout resemblance alone. The build
          number comes from packageBuildTag.ts's single PACKAGE_BUILD
          constant — bump that one file, this (and every tab-panel body's
          own matching marker) updates together. See components/views/
          MeritWallet.tsx (spcoin-nextjs-front-end) for the web app's own,
          separate, non-numbered marker on its own genuinely different
          component of the same name — the two are NOT the same file today
          (see extensionPlan.txt's "Direction changed" entry); this marker
          is what makes that fact directly visible instead of assumed. */}
      {/* 2026-09-15 — same SHOW_BUILD_MARKERS switch TabBodyMarker.tsx now
          checks internally (see packageBuildTag.ts's own doc comment) —
          this marker isn't rendered via that shared component, so it
          needs its own check. */}
      {/* 2026-11-05 (owner request): the build identifier now shows only at the bottom of the Config page (WalletConfigPanel), no longer here. */}
      {/* The screen that answers a write's approval (Approve / Reject, the password when locked) is
          now MESSAGE_PANEL itself — useMeritApprovalMessagePanel(approvalHost) above drives it;
          nothing renders here any more. */}
    </div>
    </ActiveAccountProfileContext.Provider>
    </WalletConnectProvider>
    </WalletBalanceContext.Provider>
    </RefreshTreeProvider>
    </OwnDisplayScale>
    </MouseScrollProvider>
    </MessagePanelsScaleProvider>
    </PanelSizeScaleProvider>
    </AccountRoleSourceContext.Provider>
    </MetaTableScaleProvider>
    </TableDataScaleProvider>
    </ImageCacheContext.Provider>
  );
}

let warnedNoAccountSource = false;

/**
 * The component. A host that passes `wallet` gets the lock screen, the lock button, the authentication type and the Wallet Security section from it (src/wallet/walletProps.tsx); everything else, and every
 * prop the host passes explicitly, is unchanged.
 */
function MeritWalletWired(props: MeritWalletProps) {
  // 2026-12-29 (owner: Theme Colors in every host): the stored colour theme is applied as soon as the wallet is drawn
  React.useEffect(() => startWalletTheme(), []);
  const platform = props.platform ?? domPlatform;
  // 2026-10-15 (docs/design/spcoinPackagesDesign.txt 8.5.7 item 4): a host must say where its accounts come from (a wallet, its own account groups, or a chain to self-fetch for). A host that says none gets the component's SAMPLE accounts and tokens, which is
  // never what a deployment wants, so it is reported loudly, once, instead of shipping silently.
  React.useEffect(() => {
    if (props.wallet === undefined && props.accountGroups === undefined && props.chainId === undefined && !warnedNoAccountSource) {
      warnedNoAccountSource = true;
      console.error('MeritWallet: the host supplied no wallet, no accountGroups and no chainId, so the wallet shows SAMPLE data. Inject one of them (docs/design/spcoinPackagesDesign.txt 8.5.4).');
    }
  }, [props.wallet, props.accountGroups, props.chainId]);
  const derived = useWalletDerivedProps(props.wallet, props.activeAccountAddress, props.walletDerives);
  const peerStates = usePeerStates(props.peers);
  // the host's connection hooks (props.walletLinkHooks): a constant object, so the hooks run in the same order every render
  const walletLinks: Record<string, boolean> = {};
  /* eslint-disable react-hooks/rules-of-hooks */
  for (const [id, useLink] of Object.entries(props.walletLinkHooks ?? {})) walletLinks[id] = useLink();
  /* eslint-enable react-hooks/rules-of-hooks */
  // 2026-11-07 (owner: Connected must come from the remote, not from the click): while a Connect of a remote wallet waits for the person's answer THERE, its badge stays Disconnected, whatever the link flag says meanwhile
  const [connectingWallets, setConnectingWallets] = React.useState<Record<string, boolean>>({});
  // 2026-11-07 (owner, rules W4): the wallets CHECKED on the wallet list are the groups on the Active Account Selection page
  const listedWallets = useWalletListed();
  const listedKey = JSON.stringify(listedWallets);
  for (const id of Object.keys(walletLinks)) if (connectingWallets[id]) walletLinks[id] = false;
  const walletLinksKey = JSON.stringify(walletLinks);
  // read at click time, so a host that rebuilds these each render does not rebuild the approver list
  const approversRef = React.useRef<ReturnType<typeof useApproverAccounts> | undefined>(undefined);
  const addHostRef = React.useRef<MeritWalletProps['addAccountHost']>(undefined);
  const { openPanel: openWalletListPanel } = usePanelTree();
  // the running app's own "Add Account(s)": the Add menu (Add Wallet Authenticator or Account)
  const openAddMenu = useCallback(() => {
    openWalletListPanel('ADD_WALLET_ACCOUNT', 'MeritWallet:addAccounts:addMenu');
  }, [openWalletListPanel]);
  // 2026-11-12 (owner): the drop-down's choices open their screen directly (the Add menu is gone); the Add screens are leaves of ADD_WALLET_ACCOUNT, which stays under them
  const openAddLeaf = useCallback((leaf: 'createAccount' | 'importAccount' | 'importWallet') => {
    openWalletListPanel('ADD_WALLET_ACCOUNT', 'MeritWallet:addAccounts:leaf');
    openWalletListPanel(leaf === 'createAccount' ? 'CREATE_ACCOUNT' : leaf === 'importAccount' ? 'IMPORT_AN_ACCOUNT' : 'IMPORT_A_WALLET', 'MeritWallet:addAccounts:leaf');
  }, [openWalletListPanel]);
  const approverHost = useMemo<ApproverHost | undefined>(
    () => {
      if (!props.approverHost) return props.approverHost;
      const withList: ApproverHost = {
        ...props.approverHost,
        openAddMenu: props.approverHost.openAddMenu ?? openAddMenu,
        openAddLeaf: props.approverHost.openAddLeaf ?? openAddLeaf,
        walletLink: (id) => (id in walletLinks ? walletLinks[id] : props.approverHost!.walletLink?.(id)),
        isListed: (id) => {
          const slug = Object.keys(WALLET_SLUG_ID).find((s) => WALLET_SLUG_ID[s] === id);
          return slug && id !== (props.nativeWalletId ?? props.approverHost!.nativeWalletId) ? !!listedWallets[slug] : undefined;
        },
        // 2026-11-07 (rules G4, G6): the OTHER Merit wallet's group badge connects and disconnects it exactly as the wallet list does
        walletConnect: (id) => {
          const addHost = addHostRef.current;
          if (!addHost || id === (props.nativeWalletId ?? props.approverHost!.nativeWalletId)) return undefined;
          // 2026-11-07 (owner, rules W5): what the wallet list's Connect used to do now happens here. Every call is made in the click itself (a browser lets a page open another wallet's window, or its device chooser, only in answer to one).
          // MetaMask: the wallet-level connect (no account becomes active, no screen changes)
          if (id === WALLET_SLUG_ID.metamask && addHost.connectWallet) return addHost.connectWallet('metamask');
          // a hardware wallet: its device chooser (Chrome's "wants to connect to a HID device")
          if (id.startsWith('hardware:')) {
            if (addHost.connectHardwareDevice) return addHost.connectHardwareDevice(id);
            return addHost.connectApprover?.('connectHardware');
          }
          if (!addHost.connectApprover) return undefined;
          const entry = id === WALLET_SLUG_ID.meritExtension ? 'connectMeritExtension' : id === WALLET_SLUG_ID.merit ? 'connectMeritWeb' : undefined;
          if (!entry) return undefined;
          if (entry === 'connectMeritExtension') addHost.bringWalletForward?.('connectMeritExtension');
          setConnectingWallets((c) => ({ ...c, [id]: true }));
          return Promise.resolve(addHost.connectApprover(entry))
            // the person cancelled (or it failed) there: the link flag a connect sets on the way is undone, the wallet was never connected
            .catch((error: unknown) => { props.peers?.[id]?.detach(); throw error; })
            .finally(() => setConnectingWallets((c) => ({ ...c, [id]: false })));
        },
        walletDisconnect: (id) => {
          const peer = props.peers?.[id];
          if (!peer || id === (props.nativeWalletId ?? props.approverHost!.nativeWalletId)) return undefined;
          peer.detach();
          // a peer this wallet has no backend for (the extension's Merit (Web App)) has no permission to revoke: the link flag is the whole disconnect
          return props.wallet?.backend(id) ? approversRef.current?.controller?.disconnect(id) ?? Promise.resolve() : Promise.resolve();
        },
      };
      return props.peers
        ? {
            ...withList,
            isConnected: (id) => (id in peerStates ? peerStates[id].connected : props.approverHost!.isConnected?.(id)),
          }
        : withList;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- walletLinks is rebuilt every render; walletLinksKey is its value
    [props.approverHost, props.peers, props.wallet, props.nativeWalletId, peerStates, openAddMenu, openAddLeaf, walletLinksKey, listedKey],
  );
  const wantsAccounts = !!approverHost && (props.walletDerives ?? ALL_WALLET_DERIVATIONS).includes('accounts');
  const approvers = useApproverAccounts(wantsAccounts ? props.wallet : undefined, approverHost, props.activeAccountAddress, platform);
  approversRef.current = approvers;
  // 2026-11-08 (owner): a failed connect is a MESSAGE_PANEL error (source, error, wallet), not a banner over the account list
  const { setErrorMessage: setApproverError } = useExchangeContext();
  const { openPanel: openApproverPanel } = usePanelTree();
  useEffect(() => {
    if (!approvers.notice) return;
    const wallet = approvers.noticeWalletId ? walletName(approvers.noticeWalletId) : undefined;
    // 2026-11-12 (owner): "<wallet> is not installed in this browser" carries an Install button: the host's install page for that wallet, else the wallet's own download page (MetaMask)
    const missingId = approvers.noticeWalletId;
    const installUrl = missingId && /is not installed/i.test(approvers.notice) ? (approverHost?.installUrl?.(missingId as AuthenticatorId) ?? (/metamask/i.test(missingId) ? 'https://metamask.io/download/' : undefined)) : undefined;
    setApproverError({ errCode: 0, msg: approvers.notice + (wallet ? String.fromCharCode(10) + 'Wallet: ' + wallet : ''), source: 'Active Account Selection', status: STATUS.MESSAGE_ERROR, ...(installUrl ? { installUrl, installLabel: `Install ${wallet ?? 'wallet'}` } : {}) });
    openApproverPanel('MESSAGE_PANEL', 'MeritWallet:approverNotice');
    approvers.clearNotice();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires on a new notice only
  }, [approvers.notice]);
  addHostRef.current = props.addAccountHost;
  // 2026-11-06 (owner): the other wallet took accounts out of this wallet's list: a MESSAGE_PANEL popup with the accounts' icons
  useAccountNoticeMessagePanel(approverHost?.describeAccount);
  const accountDerived: Partial<MeritWalletProps> = approvers.groups
    ? {
        accountGroups: approvers.groups,
        onAccountRowSelect: async (accountId: string, groupId?: string) => {
          const approverId = (groupId ?? (props.wallet ? props.wallet.backendIdFor(accountId) : undefined)) as AuthenticatorId | undefined;
          engineTrace('MeritWallet:onAccountRowSelect', { accountId, groupId, approverId, stack: String(new Error().stack ?? '').split(String.fromCharCode(10)).slice(2, 7).join(' | ') });
          if (!approverId || !approvers.controller) return false;
          return approvers.controller.connect(approverId, accountId);
        },
      }
    : {};
  // A host that passes `approverHost` has asked for the derived account list: it replaces the host's own accountGroups / onAccountRowSelect (which stay as the fallback until the list has loaded).
  const activeWalletId = props.wallet && props.activeAccountAddress ? props.wallet.backendIdFor(props.activeAccountAddress) : undefined;
  const activeWalletName = activeWalletId && props.wallet ? props.wallet.backend(activeWalletId)?.name : undefined;
  const nativeWalletId = props.nativeWalletId ?? props.approverHost?.nativeWalletId;
  // the wallet list's Connected / Disconnected buttons, from the approver list (a wallet is connected when the host says so or the connected-only list holds it)
  const connectionOfWallet = WALLET_SLUG_ID;
  const derivedConnection: Partial<MeritWalletProps> = approvers.groups
    ? {
        walletConnection: props.walletConnection ?? Object.fromEntries(Object.entries(connectionOfWallet).map(([slug, id]) => [slug, approverHost?.isConnected?.(id) ?? approvers.groups!.some((g) => g.id === id)])),
        onDisconnectWallet: props.onDisconnectWallet ?? (async (slug: string) => { const id = connectionOfWallet[slug]; if (id) { const peer = props.peers?.[id]; peer?.detach(); /* a peer this wallet has no backend for (the extension's Merit (Web App)) has no permission to revoke: the link flag is the whole disconnect */ if (!peer || props.wallet?.backend(id)) await approvers.controller?.disconnect(id); } }),
      }
    : {};
  const merged = props.wallet ? { ...mergeWalletProps(props, { ...derived, activeWalletName }, props.wallet, props.activeAccountAddress), activeWalletId: props.activeWalletId ?? activeWalletId, nativeWalletId, ...accountDerived, ...derivedConnection } : { ...props, nativeWalletId };
  return React.createElement(MeritPlatformContext.Provider, { value: platform }, React.createElement(PanelCopyBridge, { platform }, React.createElement(MeritWalletInner, merged)));
}

/**
 * The component. First-run setup replaces the wallet (a different component type, so the wallet's own state starts fresh when setup ends, the same as when the host used to swap it out);
 * otherwise the wired wallet. The setup screen runs inside the same platform context (clipboard) as the wallet.
 */
/** 2026-11-18: the first-run setup screen with its own debug runtime (hotkey, saved switch, error capture) and ladybug: the wallet proper is not mounted yet, so nothing else would provide them. */
function SetupScreen(props: WalletOnboardingPanelProps) {
  useDebugRuntime();
  // 2026-12-12 (owner): the setup pages (create wallet, Secret Recovery Phrase) size with the Message Panels slider and a pinch, like MESSAGE_PANEL; the wallet's own provider is not mounted yet, so this one supplies it
  const messagePanelsScale = useMessagePanelsScale();
  return React.createElement(MessagePanelsScaleProvider, { percent: messagePanelsScale.percent, onChange: messagePanelsScale.setPercent, min: MESSAGE_SCALE_MIN, max: MESSAGE_SCALE_MAX }, React.createElement('div', { style: debugBugStyle.setupBox }, React.createElement('div', { style: debugBugStyle.setupCorner }, React.createElement(DebugBugButton)), React.createElement(WalletOnboardingPanel, props)));
}

/** 2026-11-21 (owner): the Test / Prod choice (Dev Settings on the Config tab) is offered in every build until production is released; the owner tests on sponsorcoin.org. Set this to false at the production release and the choice disappears. */
const TEST_CHOICE_AVAILABLE = true;

/** 2026-11-21 (owner): the shared Hardhat test chain (31337): one fixed address, the same on every device. The server (nginx, deploy/nginx/merit-wallet.conf of the merit-wallet repo) maps this path to the node, so moving the node never touches an app. */
const TEST_CHAIN_RPC = 'https://sponsorcoin.org/rpc/31337';

/** 2026-11-24 (owner: the iframe wallet): gives the panels' one copy seam the platform's copyText, so a framed wallet's copy buttons ask the parent page like every other device action. Its own hook lives here so the exported switch below stays hook-free. */
function PanelCopyBridge({ platform, children }: { platform: MeritPlatform; children?: React.ReactNode }) {
  const copyText = React.useCallback((text: string) => platform.copyText(text), [platform]);
  return React.createElement(PlatformCopyProvider, { value: copyText }, children);
}

export default function MeritWallet(props: MeritWalletProps) {
  if (props.onboarding) {
    // 2026-11-27 (owner: the recovery phrase page did not scroll in the side panel, the next step was out of reach): the first-run screen is returned bare (the host's window is its card), so it scrolls inside a box that fills that window
    return React.createElement(MeritPlatformContext.Provider, { value: props.platform ?? domPlatform }, React.createElement('div', { style: scrollBoxStyle.fill }, React.createElement(SetupScreen, props.onboarding)));
  }
  return React.createElement(MeritWalletWired, props);
}
