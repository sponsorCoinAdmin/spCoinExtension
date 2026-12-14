// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/index.ts
//
// Public surface of @sponsorcoin/merit-wallet: the one Merit Wallet component. Created 2026-10-08 by moving MeritWallet.tsx out of
// @sponsorcoin/spcoin-panels (docs/meritWalletNpmDesignToDo.txt, S1). It composes panels from spcoin-panels, which is a peer dependency
// (resolved through the host app's own node_modules so there is exactly one instance of it and of the exchange engine's panelStore).
export { default as MeritWallet } from './MeritWallet';
export { MeritWalletType, walletTypeLabel, configTitle } from './walletType';
export type { MeritWalletProps, MeritWalletNetworkRow } from './MeritWallet';
export { createWalletRefresh, useWalletRefresh } from './walletRefresh';
export { createRefreshTree } from './refresh/refreshTree';
export type { RefreshTree, RefreshNode, RefreshNodeSpec, RefreshRun, RefreshReport } from './refresh/refreshTree';
export { RefreshBranch, useRefreshNode, useCachedImage } from './refresh/refreshReact';
export type { CachedImageKind } from './refresh/refreshReact';
export type { WalletRefreshCallbacks, WalletRefreshState, WalletRefreshController } from './walletRefresh';
export { default as ConnectedAgentSelectDropDown } from './AgentSelectDropDown';
export type { ConnectedAgentSelectDropDownProps } from './AgentSelectDropDown';
export {
  DEFAULT_WALLET_CONFIG,
  sanitizeWalletConfig,
  parseMeritWalletStored,
  clampPersistedPasswordTimeoutHours,
  persistedTimeoutMs,
  isIdleLockDue,
  passwordDescriptionFor,
  extensionDownloadPathFor,
  createWalletConfig,
  useWalletConfig,
} from './walletConfig';
export type { MeritWalletConfigState, MeritWalletStored, WalletConfigAdapter, WalletConfigController } from './walletConfig';
export { RADIO_PANEL_GROUPS_WITH_FALLBACKS, EMPTY_RADIO_PANEL_GROUPS } from './radioPanelGroups';
export { WalletDataProvider, useWalletData } from './walletData';
export type { WalletDataSource } from './walletData';
export { TokenBuyPanel, TokenSellPanel, TokenBuySwapPanel, TokenSellSwapPanel, TokenSendPanel } from './TokenSlotPanels';
export { default as ConnectedMessagePanel } from './ConnectedMessagePanel';
export { buildSendReceipt, buildStakeReceipt, toMessageAccount, sendOutcomeToHostResult, sendFailureToHostResult } from './receipt/transactionReceipts';
export type { HostTransactionResult, ReceiptProfile } from './receipt/transactionReceipts';
export type { ConnectedMessagePanelProps } from './ConnectedMessagePanel';
export { default as ConnectedNetworkPanel, networkElementFromRegistry, useLiveNetworkFromContext } from './ConnectedNetworkPanel';
export type { ConnectedNetworkPanelProps, LiveNetwork } from './ConnectedNetworkPanel';
export type {
  HostLayout, HostUiState, HostData, HostSelection, HostActions, HostSlots, HostLock, HostConfig, MeritWalletHost,
  WalletAccountSummary, WalletTransactionRequest, WalletApprovalRequest, WalletSessionApi, WalletAccountsApi, WalletSigningApi,
  WalletNetworksApi, MeritWalletApi,
} from './hostContract';
export { MERIT_WALLET_PROPS_ARE_ALL_CLASSIFIED } from './hostContract';
export {
  VAULT_VERSION,
  VAULT_ALGORITHM,
  DEFAULT_PBKDF2_ITERATIONS,
  WrongPasswordError,
  createEncryptedVault,
  unlockEncryptedVault,
  deriveVaultKey,
  encryptWithKey,
  decryptWithKey,
  createRecoveryCode,
  type RecoveryMethodInput,
  type RecoveryMethodType,
  type EncryptedVault,
} from './vault/vaultCrypto';
export { VaultSession, VaultLockedError, type VaultStorage, type VaultSessionOptions, type VaultSessionStore, type PersistedVaultSession } from './vault/vaultSession';
export { useWalletConfigPanelProps, splitPersistedTimeout, joinPersistedTimeout, HOUR_OPTIONS, MINUTE_OPTIONS, type WalletConfigEngine } from './walletConfigPanelProps';
export { createLocalVaultParts, type LocalVaultParts } from './vault/vaultCapability';
export { createIndexedDbVaultStorage, createWebAttemptsStore, createWebSessionStore, type IndexedDbVaultStorageOptions } from './vault/browserStorage';
export { createVaultAuthenticator, type VaultAuthenticatorOptions } from './vault/vaultAuthenticator';
// 2026-10-11 (section 15.7, item W1c): the vault capability over a message transport (the extension's background worker, later a phone's native key manager).
export { createWorkerVault, workerError, type WorkerVault, type WorkerVaultTransport, type WorkerReply } from './vault/workerVault';
// 2026-10-11 (section 14.10.1, items V12 / W1e): the phone backend: PhoneKeyManager is what native code implements; the adapters make it a VaultCapability and an Authenticator.
export { createPhoneVault, createPhoneAuthenticator, PhoneAuthError, type PhoneKeyManager, type PhoneAccount, type PhoneAuthErrorCode, type PhoneAuthenticatorOptions } from './vault/phoneVault';
export { createLocalVault, VaultError, MIN_PASSWORD_LENGTH, MIN_PIN_LENGTH, BACKUP_FORMAT, type VaultCapability, type VaultCapabilities, type VaultCredential, type VaultCredentialKind, type VaultAccount, type VaultErrorCode, type LocalVaultOptions } from './vault/vaultCapability';
export { parseDecimalToWei, encodeErc20Transfer, prepareTransfer, executeSend, isNativePlaceholder } from './send/sendTransfer';
export type { PreparedTransaction, PrepareResult, TransferParams, SendRequest, SendOutcome, SendTransport, ExecuteSendParams, SendResult } from './send/sendTransfer';
export { MIN_WALLET_PASSWORD_LENGTH, passwordModeFor, phaseFromStatus, submitWalletPassword, createWalletSession } from './session/walletSession';
export { validateLogin, isLoginGateClosed, deriveLoginState, resolveLoginState } from './session/validateLogin';
export type { LoginState, LoginRequestKind, LoginRequirement, ValidateLoginInput } from './session/validateLogin';
export type { WalletSessionPhase, WalletPasswordMode, WalletSessionStatus, WalletSessionAdapter, WalletSessionState, PasswordSubmitResult, WalletSessionController } from './session/walletSession';
export { useWalletSession } from './session/walletSessionReact';
export type { UseWalletSessionResult } from './session/walletSessionReact';
export { installRpcGate } from './platform/rpcGateDevice';
export { createRpcGate, rpcGateReport, rpcGateHosts, rpcSpeedFor, setRpcSpeed, rpcHostOf, RPC_SPEEDS, RPC_BUSY_MESSAGE, type RpcSpeed, type RpcGateOptions, type RpcGateEntry } from './chain/rpcGate';
export { readContractDirect, toRunScriptShape, createDirectReadStep } from './chain/directReads';
export { SPOIN_STAKE_ABI } from './chain/spCoinStakeAbi';
export type { DirectReadParams, DirectReadStepParams } from './chain/directReads';
export { MERIT_RDNS, discoverWallets, findMeritWallet, createInjectedWalletApi } from './provider/injectedWallet';
export type { Eip1193Provider, Eip6963Detail, DiscoveryWindow, InjectedWalletApi } from './provider/injectedWallet';
export { useMetaMask, METAMASK_RDNS, type UseMetaMask } from './provider/useMetaMask';
export { useMeritLink, type MeritLinkSource } from './provider/useMeritLink';
export { createQuoteClient, QuoteServiceError } from './swap/quoteClient';
export type { QuoteRequest, QuoteClient } from './swap/quoteClient';
export { default as TokenPanel } from './TokenPanel';
export { tokenDetailRows, CopyBtn } from './TokenSlotPanels';
export { default as VaultAccountsPanel } from './VaultAccountsPanel';
export type { VaultAccountsApi, VaultAccountRow, VaultAccountsPanelProps } from './VaultAccountsPanel';
export { default as RecoveryPhraseScreen } from './RecoveryPhraseScreen';
export type { RecoveryPhraseScreenProps } from './RecoveryPhraseScreen';
export { default as SecuritySetupScreen } from './SecuritySetupScreen';
export type { SecuritySetupHost, SecuritySetupScreenProps } from './SecuritySetupScreen';
export { default as SecurityWarningScreen, LOCAL_STORAGE_WARNING } from './SecurityWarningScreen';
export { default as UnlockSecondStep } from './UnlockSecondStep';
export { requiredSignInSteps, anySignInStep, NO_SIGN_IN_OPTIONS } from './security/signInOptions';
export type { SignInHost, SignInOptions, SignInEnrolled } from './security/signInOptions';
export { assertPasskey } from './security/passkey';
export { generateTotpSecret, verifyTotp, totpCode, otpauthUri } from './security/totp';
export { registerPasskey, passkeysSupported } from './security/passkey';
export type { PasskeyRegistration } from './security/passkey';
export { default as WalletOnboardingPanel } from './WalletOnboardingPanel';
export type { WalletOnboardingPanelProps } from './WalletOnboardingPanel';
export { default as MeritWalletHostView, meritWalletPropsFromHost } from './MeritWalletHostView';
export type { MeritWalletHostSections } from './MeritWalletHostView';
export { default as ChangePasswordPanel } from './ChangePasswordPanel';
export { default as DeleteWalletDialog } from './DeleteWalletDialog';
export { AuthenticationType, authenticationTypeLabel } from './auth/authenticationType';
export { default as PasswordPromptDialog } from './PasswordPromptDialog';

export { default as ConnectedRewardsPanel } from './rewards/ConnectedRewardsPanel';
export type { RewardsHost, RewardsPanelExtras } from './rewards/ConnectedRewardsPanel';
export { createSecuritySetup, type MfaFactors, type MfaFactorsHostParts } from './security/mfaFactorsStore';
export { createChainClock, readChainTimestamp, type ChainClock } from './rewards/chainClock';
export { meritDebug, createDebugStore, redact, registerHostDebug, hideAddressSecrets, DEBUG_SECTIONS, type DebugStore, type HostDebugInfo } from './debug/debugStore';
export { DebugBugButton, DebugConfigSection, useDebugRuntime, useDebugEnabled, DEBUG_HOTKEY } from './debug/DebugBug';
export { withRoleFlags } from './rewards/accountRoleFlags';
export { claimAmountsFor, formatClaimAmount, type ClaimAmounts } from './rewards/claimAmounts';
export { estimatePendingRewards, estimateRewardsByMethod, accrue, splitRewardPool, splitAgentPool, type PendingRewards, type EstimateRewardsParams } from './rewards/estimateRewards';
export { default as WalletSecuritySection } from './WalletSecuritySection';
export type { WalletSecurityApi } from './WalletSecuritySection';
export { default as ConnectedSponsorStakingList } from './sponsor/ConnectedSponsorStakingList';
export type { SponsorStakingHost } from './sponsor/ConnectedSponsorStakingList';
export { setStakingListMode, useStakingListMode, type StakingListMode } from './sponsor/stakingListMode';
export * from './sponsor/sponsorReads';
export { unstakeSpCoin } from './sponsor/unstakeWalk';
export type { UnstakeSend, UnstakeMethod, UnstakeSpCoinResult } from './sponsor/unstakeWalk';
export type { AccountProfileHost, AccountProfileInitial } from './account/accountDetailHostFromProfile';
export * from './account/profileForm';

export * from './auth/authenticator';
export * from './auth/resolve';
export * from './keystore';
// 2026-10-11 (docs/design/accountAuthDesign.txt section 15.7, item W1a): the wallet object (registry, saved choice per account, resolver, accounts, capabilities) a host hands the component.
export * from './wallet/wallet';
export { MeritPlatformContext, usePlatform, type MeritPlatform, type PlatformStorage } from './platform/platform';
export { domPlatform } from './platform/domPlatform';
export { createWalletLockStore, unlockErrorText, type WalletLockState, type WalletLockStore, type WalletLockPhase } from './wallet/walletLock';
export { createWalletSecurityApi } from './wallet/walletSecurity';
export { deriveWalletProps, mergeWalletProps, useWalletDerivedProps, authenticationTypeOf, ALL_WALLET_DERIVATIONS, type WalletDerivation } from './wallet/walletProps';

// 2026-10-09 (row 18) -- the shared account editor: state/actions hook, its host interface, form types and the form's pure helpers (the profile-form names that collide keep their own export above).
export { useAccountForm } from './account/form/useAccountForm';
export type { AccountFormHost, UseAccountFormParams } from './account/form/useAccountForm';
export type * from './account/form/formTypes';
export {
  DEFAULT_ACCOUNT_LOGO_URL, EMPTY_FORM_DATA, FORM_FIELDS, FORM_ERROR_FOCUS_ORDER, FIELD_TITLES, FIELD_PLACEHOLDERS, LOGO_TARGET_WIDTH_PX, LOGO_TARGET_HEIGHT_PX, LOGO_MAX_INPUT_BYTES as ACCOUNT_LOGO_MAX_INPUT_BYTES, LOGO_MAX_OUTPUT_BYTES as ACCOUNT_LOGO_MAX_OUTPUT_BYTES,
  normalizeAddress, ensureAbsoluteAssetURL, withCacheBust, toPreviewHref, getAbsoluteFieldError, getFieldTooLargeMessage, shouldBlockAdditionalInput, shouldOpenLinkFromInputClick, trimForm,
  FIELD_MAX_LENGTHS as ACCOUNT_FIELD_MAX_LENGTHS, isValidEmail as isValidAccountEmail, isValidWebsite as isValidAccountWebsite,
} from './account/form/formHelpers';
export { useAccountFormDerivedState } from './account/form/useAccountFormDerivedState';
export { default as AccountFormPanel } from './account/form/AccountFormPanel';
export { default as AccountAvatarPanel } from './account/form/AccountAvatarPanel';
export { default as DisconnectedControl } from './account/form/DisconnectedControl';
export { default as AddAccountFlow } from './account/AddAccountFlow';
export { DEFAULT_CONNECT_UNAVAILABLE } from './account/AddAccountFlow';
export type { AddAccountHost, AddAccountEntry, ConnectApproverEntry, NewAccountProfile } from './account/AddAccountFlow';
export { default as SendComponent } from './send/SendComponent';
export { default as AgentSelectDropDownWithAvatar } from './AgentSelectDropDownWithAvatar';
export { connectAccount, disconnectAccount, ConnectChoiceRequired, type ConnectHost, type ConnectParams, type DisconnectParams } from './auth/connect';
export { createInjectedAuthenticator, translateProviderError, type InjectedProvider, type InjectedAuthenticatorOptions } from './auth/injectedAuthenticator';
export { withKeptAccounts, type KeptAccountsState, type KeptAccountsStore } from './auth/keptAccounts';
export { withMeritConnection, type MeritConnectionClient, type MeritConnectionOptions } from './auth/meritConnection';
export { accountNoticeStore, type AccountNotice } from './auth/accountNoticeStore';
export {
  requestMeritWriteApproval,
  subscribeMeritApproval,
  getPendingMeritApproval,
  resolveMeritApproval,
  requestReauthentication,
  clearSettledMeritApproval,
} from './approval/meritApproval';
export type { MeritApprovalRequest, MeritApprovalPhase } from './approval/meritApproval';
// 2026-10-29: ApprovalResponder (the standalone password/approval backdrop) is retired — a Merit
// write needing a person now shows through MESSAGE_PANEL instead (see useMeritApprovalMessagePanel's
// own doc comment). A host mounts that hook once, in place of the old <ApprovalResponder host=.../>.
export { useMeritApprovalMessagePanel, type ApprovalHost } from './approval/useMeritApprovalMessagePanel';
export { buildApproverGroups, splitNameSymbol, mergeWalletAccountEntries, createApproverController, connectNoticeText, type ApproverHost, type ApproverHostPlatform, type ApproverGroupsInput, type ApproverController } from './wallet/approverAccounts';
export { useApproverAccounts, type ApproverAccounts } from './wallet/approverAccountsReact';
export { signInForToken, signInWithWallet, type SignInParams } from './account/signIn';
export { createPeerConnection, usePeerStates, type PeerConnection, type PeerState, type PeerTransport } from './peer/peerConnection';
export { createWalletConnections, authenticatorProbe, type ConnectionState, type ConnectionProbe, type WalletConnections, type WalletConnectionsOptions } from './auth/walletAuthenticators';
export { useWalletConnections, type UseWalletConnections } from './auth/walletAuthenticatorsReact';
export { registerApprovingWalletHook } from './auth/registerApprovingWallet';
export { approvalWaiting, createApprovalWaitingStore, approvalWaitingText, outcomeText, withApprovalNotice, type ApprovalWaiting, type ApprovalOutcome, type ApprovalWaitingStore, type ApprovalAction } from './auth/approvalWaiting';
export { default as WalletBackupSection, BACKUP_FILE_NAME } from './wallet/WalletBackupSection';
export { readAddTargets, addEntryReasons, type AddTarget, type AddTargets, type AddKeyEntry } from './wallet/addTarget';
export { createHardwareAuthenticator, HardwareError, type HardwareTransport, type HardwareErrorCode, type HardwareAuthenticatorOptions } from './auth/hardwareAuthenticator';
export { createTrezorTransport, translateTrezorError, type TrezorTransport, type TrezorTransportOptions, type TrezorConnectApi, type TrezorResponse } from './auth/trezorTransport';
export { createSerialQueue, createDeviceState, prepareTransaction, assembleSignedTransaction, messageSignature, ethereumBip44Path, type ChainRpc, type DeviceAccount } from './auth/hardwareShared';
export { createLedgerTransport, translateLedgerError, ledgerLivePath, type LedgerTransport, type LedgerTransportOptions, type LedgerEthApp, type LedgerHidDevice, type LedgerHidTransportClass } from './auth/ledgerTransport';
export { watchSecret, useSecretClearing, SECRET_SHOWN_MAX_MS, NEW_PHRASE_SHOWN_MAX_MS, type SecretWatchEnv } from './security/secretClearing';
export { createTransferRequest, sealForTransfer, requestAccountFromProvider, type TransferSeal, type TransferProvider } from './vault/accountTransfer';

// docs/re-architect_WIP/meritMigration.txt row 14: the account detail screen (avatar, profile table with role chips, Private Key row, sponsored / staked amounts) written once; a host passes an AccountDetailHost (data and functions only).
export { default as AccountDetailScreen, flagsForRole } from './account/AccountDetailScreen';
export type { AccountDetailHost, AccountDetailRole } from './account/AccountDetailScreen';
export { PasswordRequiredError, isPasswordRequired } from './account/AccountPrivateKeyRow';
export { accountDetailHostFromProfile } from './account/accountDetailHostFromProfile';
export type { WalletSessionHost } from './walletSessionHost';
export { default as ConnectedWalletConfig } from './config/ConnectedWalletConfig';
export type { ConnectedWalletConfigProps } from './config/ConnectedWalletConfig';
export { default as ConnectedSponsorPanel } from './sponsor/ConnectedSponsorPanel';
export type { SponsorPanelHost, StakeConfirmHostState } from './sponsor/ConnectedSponsorPanel';

// 2026-10-18 (docs/design/appPackages.txt, item 2) -- shared injectable component interfaces app packages implement and meritWallet consumes via host.
// 2026-10-18 (docs/design/appPackages.txt, item 2) -- shared injectable component interfaces app packages implement and meritWallet consumes via host.
export type {
  InjectableCredentialKind, InjectableCredential,
  InjectableCapabilities, InjectableAccount,
  IInjectableComponent, IKeyStore, IVault, IPlatformStore,
} from './injectableComponentTypes';
export { ConnectedTradeButton } from './trade/tradeHost';
export type { TradeHost } from './trade/tradeHost';
export { buildNextActiveAccount, applyNetworkSelection, planSyncPush, type SelectedAccountInput, type CurrentActiveAccount, type ActiveAccountDeps, type SyncPushPlan } from './session/activeAccountCore';
export { useMeritApprovalLifecycle, shouldClearSettled, isNewApprovalRequest, SETTLING_FALLBACK_MS, type ApprovalLifecycleHost } from './approval/approvalLifecycle';
export { createBalanceReader, type BalanceClient, type BalanceQuery } from './balance/createBalanceReader';
export { createPersistedPasswordStore, type PersistedPasswordBackend, type PersistedPasswordBlob, type PersistedPasswordStore } from './session/persistedPassword';
export { createIndexedDbKeyProvider, type IndexedDbKeyOptions } from './session/indexedDbKey';
export { createSyncTokenProvider, parseTokenExpiresAt, REFRESH_LEAD_MS, type SyncTokenHost, type SyncTokenProvider, type SyncSignerRequest, type EnsureSyncTokenParams } from './sync/syncToken';
export { pushContextPatch, type PushHost, type PushHooks, type PushPlan } from './sync/pushContextPatch';
export { reconcileChain, decideWalletChainChanged, type WalletChainChangedDecision, type ChainReconcileInput, type ChainReconcileRefs, type ChainReconcileHost, type SwitchPhase } from './chain/chainReconcile';
export { default as CopyIcon } from './account/form/CopyIcon';
export { createMeritWalletIconCaches } from './panels/meritWalletDataFetch';

// 2026-11-22 (owner: "we need uniformity in processing"): the one approval screen and the one description of a request, shared by every Merit wallet (browser, stand-alone, extension, web).
export { default as TransactionApprovalScreen, type TransactionApprovalScreenProps } from './approval/TransactionApprovalScreen';
export { createTradeExecutor, registerTradeEngineHosts, viemTradeChainIo, type TradeChainIo } from './trade/tradeEngineHost';
export { authenticatorDisplayOf, type TradeDisplayInput } from './approval/authenticatorDisplay';
export { useApprovalPage, type ApprovalPage } from './approval/useApprovalPage';
export { describeApproval as describeTransactionApproval, methodName, methodLabel, type ApprovalView, type ApproveView, type ApproveEntry } from './approval/transactionApproval';
export { swapConfirmCopy, withSwapApprovalDisplay, approveSpender, type SwapConfirmCopy } from './approval/swapApprovalDisplay';

// 2026-11-26 (owner): the browser-zoom compensation, so a host that scales its own page (meritWeb) matches the extension's element size
export { REFERENCE_PIXEL_RATIO, browserZoomCompensation, useBrowserZoomCompensation } from './display/walletFrameScale';
