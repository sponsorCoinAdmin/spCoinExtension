import React from 'react';
import { MeritWalletType } from './walletType';
import { type PeerConnection } from './peer/peerConnection';
import type { APP_TYPE } from '@sponsorcoin/spcoin-common';
import { type AssetListEntry, type AccountListGroup, type AccountListRemoteSelection, type FetchBalance, type OpenTarget, type MeritWalletPasswordMode as ConfigPasswordMode, type MeritExtensionChannel } from '@sponsorcoin/spcoin-panels';
import type { Wallet } from './wallet/wallet';
import { type MeritPlatform } from './platform/platform';
import { type WalletDerivation } from './wallet/walletProps';
import type { ApproverHost } from './wallet/approverAccounts';
import type { IconCacheStorage } from '@sponsorcoin/spcoin-feeds/shared';
import { type MenuTabKey, type MeritWalletNetworkRow } from './panels';
import { type ApprovalHost } from './approval/useMeritApprovalMessagePanel';
import { type RewardsHost, type RewardsPanelExtras } from './rewards/ConnectedRewardsPanel';
import { type AddAccountHost } from './account/AddAccountFlow';
import { type TradeHost } from './trade/tradeHost';
import type { WalletSessionHost } from './walletSessionHost';
import { type AccountDetailHost } from './account/AccountDetailScreen';
import { type SecuritySetupHost } from './SecuritySetupScreen';
import { type WalletOnboardingPanelProps } from './WalletOnboardingPanel';
import type { RecoveryMethodInput } from './vault/vaultCrypto';
import { type SponsorStakingHost } from './sponsor/ConnectedSponsorStakingList';
import { type HostTransactionResult } from './receipt/transactionReceipts';
import type { AuthenticationType } from './auth/authenticationType';
export type { MeritWalletNetworkRow };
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
    onNavigationChange?: (state: {
        canGoBack: boolean; /** how many Back presses lead home (0 at home) */
        depth: number;
        goBack: () => void;
    }) => void;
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
    initialActiveTab?: MenuTabKey;
    onActiveTabChange?: (tab: MenuTabKey) => void;
    initialMenuOpen?: boolean;
    onMenuOpenChange?: (open: boolean) => void;
    initialOpenTarget?: OpenTarget;
    onOpenTargetChange?: (target: OpenTarget) => void;
    networkRows?: MeritWalletNetworkRow[];
    accountGroups?: AccountListGroup[];
    tokenRows?: AssetListEntry[];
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
    chainId?: number;
    baseUrl?: string;
    storage?: IconCacheStorage;
    refreshToken?: number;
    /** A row of the account list was chosen. `groupId` is the approver's group the row sits in (the wallet's backend id) when the list is the per-approver list. */
    onAccountRowSelect?: (accountId: string, groupId?: string) => void | boolean | Promise<boolean | void>;
    onNetworkRowSelect?: (networkId: string) => void;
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
        /** The record's recipientNetwork (chain ids), kept when the profile is saved. */
        recipientNetwork?: number[];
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
    approvalPage?: {
        title: string;
        element: React.ReactNode;
        onCancel: () => void;
    };
    onNetworkIconClick?: (networkId: string) => void;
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
    onSendSubmit?: (params: {
        recipientAddress?: string;
        tokenAddress?: string;
        amount: string;
        decimals?: number;
        tokenSymbol?: string;
    }) => void | Promise<HostTransactionResult | void>;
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
    manageRadioPanels?: boolean;
    fetchBalance?: FetchBalance;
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
    recoveryMethods?: Array<{
        id: string;
        type: string;
    }>;
    /** 2026-12-04 (owner): the OPTIONAL recovery with two methods and no seed phrase: the two methods the wallet needs and the call that recovers with them. Omitted or not turned on: the recovery screen does not offer it. */
    phraseFreeRecovery?: {
        methods: Array<{
            id: string;
            type: string;
        }>;
        recover: (methods: RecoveryMethodInput[], newPassword: string) => Promise<void>;
    };
    /** Legacy phrase-only rebuild; may discard imported accounts and settings. */
    onLegacyRecoverWallet?: (phrase: string, newPassword: string) => Promise<void>;
    passwordErrorText?: string;
    /** 2026-10-14: a neutral line above the login form (the extension: a site is waiting to connect). */
    passwordNoticeText?: string;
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
    sellBalanceText?: string;
    buyBalanceText?: string;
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
export default function MeritWallet(props: MeritWalletProps): React.FunctionComponentElement<MeritWalletProps> | React.FunctionComponentElement<React.ProviderProps<MeritPlatform>>;
