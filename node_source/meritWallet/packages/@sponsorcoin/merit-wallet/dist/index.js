// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/index.ts
//
// Public surface of @sponsorcoin/merit-wallet: the one Merit Wallet component. Created 2026-10-08 by moving MeritWallet.tsx out of
// @sponsorcoin/spcoin-panels (docs/meritWalletNpmDesignToDo.txt, S1). It composes panels from spcoin-panels, which is a peer dependency
// (resolved through the host app's own node_modules so there is exactly one instance of it and of the exchange engine's panelStore).
export { default as MeritWallet } from './MeritWallet';
export { MeritWalletType, walletTypeLabel, configTitle } from './walletType';
export { createWalletRefresh, useWalletRefresh } from './walletRefresh';
export { createRefreshTree } from './refresh/refreshTree';
export { RefreshBranch, useRefreshNode, useCachedImage } from './refresh/refreshReact';
export { default as ConnectedAgentSelectDropDown } from './AgentSelectDropDown';
export { DEFAULT_WALLET_CONFIG, sanitizeWalletConfig, parseMeritWalletStored, clampPersistedPasswordTimeoutHours, persistedTimeoutMs, isIdleLockDue, passwordDescriptionFor, extensionDownloadPathFor, createWalletConfig, useWalletConfig, } from './walletConfig';
export { RADIO_PANEL_GROUPS_WITH_FALLBACKS, EMPTY_RADIO_PANEL_GROUPS } from './radioPanelGroups';
export { WalletDataProvider, useWalletData } from './walletData';
export { TokenBuyPanel, TokenSellPanel, TokenBuySwapPanel, TokenSellSwapPanel, TokenSendPanel } from './TokenSlotPanels';
export { default as ConnectedMessagePanel } from './ConnectedMessagePanel';
export { buildSendReceipt, buildStakeReceipt, toMessageAccount, sendOutcomeToHostResult, sendFailureToHostResult } from './receipt/transactionReceipts';
export { default as ConnectedNetworkPanel, networkElementFromRegistry, useLiveNetworkFromContext } from './ConnectedNetworkPanel';
export { MERIT_WALLET_PROPS_ARE_ALL_CLASSIFIED } from './hostContract';
export { VAULT_VERSION, VAULT_ALGORITHM, DEFAULT_PBKDF2_ITERATIONS, WrongPasswordError, createEncryptedVault, unlockEncryptedVault, deriveVaultKey, encryptWithKey, decryptWithKey, createRecoveryCode, } from './vault/vaultCrypto';
export { VaultSession, VaultLockedError } from './vault/vaultSession';
export { useWalletConfigPanelProps, splitPersistedTimeout, joinPersistedTimeout, HOUR_OPTIONS, MINUTE_OPTIONS } from './walletConfigPanelProps';
export { createLocalVaultParts } from './vault/vaultCapability';
export { createIndexedDbVaultStorage, createWebAttemptsStore, createWebSessionStore } from './vault/browserStorage';
export { createVaultAuthenticator } from './vault/vaultAuthenticator';
// 2026-10-11 (section 15.7, item W1c): the vault capability over a message transport (the extension's background worker, later a phone's native key manager).
export { createWorkerVault, workerError } from './vault/workerVault';
// 2026-10-11 (section 14.10.1, items V12 / W1e): the phone backend: PhoneKeyManager is what native code implements; the adapters make it a VaultCapability and an Authenticator.
export { createPhoneVault, createPhoneAuthenticator, PhoneAuthError } from './vault/phoneVault';
export { createLocalVault, VaultError, MIN_PASSWORD_LENGTH, MIN_PIN_LENGTH, BACKUP_FORMAT } from './vault/vaultCapability';
export { parseDecimalToWei, encodeErc20Transfer, prepareTransfer, executeSend, isNativePlaceholder } from './send/sendTransfer';
export { MIN_WALLET_PASSWORD_LENGTH, passwordModeFor, phaseFromStatus, submitWalletPassword, createWalletSession } from './session/walletSession';
export { validateLogin, isLoginGateClosed, deriveLoginState, resolveLoginState } from './session/validateLogin';
export { useWalletSession } from './session/walletSessionReact';
export { installRpcGate } from './platform/rpcGateDevice';
export { createRpcGate, rpcGateReport, rpcGateHosts, rpcSpeedFor, setRpcSpeed, rpcHostOf, RPC_SPEEDS, RPC_BUSY_MESSAGE } from './chain/rpcGate';
export { readContractDirect, toRunScriptShape, createDirectReadStep } from './chain/directReads';
export { SPOIN_STAKE_ABI } from './chain/spCoinStakeAbi';
export { MERIT_RDNS, discoverWallets, findMeritWallet, createInjectedWalletApi } from './provider/injectedWallet';
export { useMetaMask, METAMASK_RDNS } from './provider/useMetaMask';
export { useMeritLink } from './provider/useMeritLink';
export { createQuoteClient, QuoteServiceError } from './swap/quoteClient';
export { default as TokenPanel } from './TokenPanel';
export { tokenDetailRows, CopyBtn } from './TokenSlotPanels';
export { default as VaultAccountsPanel } from './VaultAccountsPanel';
export { default as RecoveryPhraseScreen } from './RecoveryPhraseScreen';
export { default as SecuritySetupScreen } from './SecuritySetupScreen';
export { default as SecurityWarningScreen, LOCAL_STORAGE_WARNING } from './SecurityWarningScreen';
export { default as UnlockSecondStep } from './UnlockSecondStep';
export { requiredSignInSteps, anySignInStep, NO_SIGN_IN_OPTIONS } from './security/signInOptions';
export { assertPasskey } from './security/passkey';
export { generateTotpSecret, verifyTotp, totpCode, otpauthUri } from './security/totp';
export { registerPasskey, passkeysSupported } from './security/passkey';
export { default as WalletOnboardingPanel } from './WalletOnboardingPanel';
export { default as MeritWalletHostView, meritWalletPropsFromHost } from './MeritWalletHostView';
export { default as ChangePasswordPanel } from './ChangePasswordPanel';
export { default as DeleteWalletDialog } from './DeleteWalletDialog';
export { AuthenticationType, authenticationTypeLabel } from './auth/authenticationType';
export { default as PasswordPromptDialog } from './PasswordPromptDialog';
export { default as ConnectedRewardsPanel } from './rewards/ConnectedRewardsPanel';
export { createSecuritySetup } from './security/mfaFactorsStore';
export { createChainClock, readChainTimestamp } from './rewards/chainClock';
export { meritDebug, createDebugStore, redact, registerHostDebug, hideAddressSecrets, DEBUG_SECTIONS } from './debug/debugStore';
export { DebugBugButton, DebugConfigSection, useDebugRuntime, useDebugEnabled, DEBUG_HOTKEY } from './debug/DebugBug';
export { withRoleFlags } from './rewards/accountRoleFlags';
export { claimAmountsFor, formatClaimAmount } from './rewards/claimAmounts';
export { estimatePendingRewards, estimateRewardsByMethod, accrue, splitRewardPool, splitAgentPool } from './rewards/estimateRewards';
export { default as WalletSecuritySection } from './WalletSecuritySection';
export { default as ConnectedSponsorStakingList } from './sponsor/ConnectedSponsorStakingList';
export { setStakingListMode, useStakingListMode } from './sponsor/stakingListMode';
export * from './sponsor/sponsorReads';
export { unstakeSpCoin } from './sponsor/unstakeWalk';
export * from './account/profileForm';
export * from './auth/authenticator';
export * from './auth/resolve';
export * from './keystore';
// 2026-10-11 (docs/design/accountAuthDesign.txt section 15.7, item W1a): the wallet object (registry, saved choice per account, resolver, accounts, capabilities) a host hands the component.
export * from './wallet/wallet';
export { MeritPlatformContext, usePlatform } from './platform/platform';
export { domPlatform } from './platform/domPlatform';
export { createWalletLockStore, unlockErrorText } from './wallet/walletLock';
export { createWalletSecurityApi } from './wallet/walletSecurity';
export { deriveWalletProps, mergeWalletProps, useWalletDerivedProps, authenticationTypeOf, ALL_WALLET_DERIVATIONS } from './wallet/walletProps';
// 2026-10-09 (row 18) -- the shared account editor: state/actions hook, its host interface, form types and the form's pure helpers (the profile-form names that collide keep their own export above).
export { useAccountForm } from './account/form/useAccountForm';
export { DEFAULT_ACCOUNT_LOGO_URL, EMPTY_FORM_DATA, FORM_FIELDS, FORM_ERROR_FOCUS_ORDER, FIELD_TITLES, FIELD_PLACEHOLDERS, LOGO_TARGET_WIDTH_PX, LOGO_TARGET_HEIGHT_PX, LOGO_MAX_INPUT_BYTES as ACCOUNT_LOGO_MAX_INPUT_BYTES, LOGO_MAX_OUTPUT_BYTES as ACCOUNT_LOGO_MAX_OUTPUT_BYTES, normalizeAddress, ensureAbsoluteAssetURL, withCacheBust, toPreviewHref, getAbsoluteFieldError, getFieldTooLargeMessage, shouldBlockAdditionalInput, shouldOpenLinkFromInputClick, trimForm, FIELD_MAX_LENGTHS as ACCOUNT_FIELD_MAX_LENGTHS, isValidEmail as isValidAccountEmail, isValidWebsite as isValidAccountWebsite, } from './account/form/formHelpers';
export { useAccountFormDerivedState } from './account/form/useAccountFormDerivedState';
export { default as AccountFormPanel } from './account/form/AccountFormPanel';
export { default as AccountAvatarPanel } from './account/form/AccountAvatarPanel';
export { default as DisconnectedControl } from './account/form/DisconnectedControl';
export { default as AddAccountFlow } from './account/AddAccountFlow';
export { DEFAULT_CONNECT_UNAVAILABLE } from './account/AddAccountFlow';
export { default as SendComponent } from './send/SendComponent';
export { default as AgentSelectDropDownWithAvatar } from './AgentSelectDropDownWithAvatar';
export { connectAccount, disconnectAccount, ConnectChoiceRequired } from './auth/connect';
export { createInjectedAuthenticator, translateProviderError } from './auth/injectedAuthenticator';
export { withKeptAccounts } from './auth/keptAccounts';
export { withMeritConnection } from './auth/meritConnection';
export { accountNoticeStore } from './auth/accountNoticeStore';
export { requestMeritWriteApproval, subscribeMeritApproval, getPendingMeritApproval, resolveMeritApproval, requestReauthentication, clearSettledMeritApproval, } from './approval/meritApproval';
// 2026-10-29: ApprovalResponder (the standalone password/approval backdrop) is retired — a Merit
// write needing a person now shows through MESSAGE_PANEL instead (see useMeritApprovalMessagePanel's
// own doc comment). A host mounts that hook once, in place of the old <ApprovalResponder host=.../>.
export { useMeritApprovalMessagePanel } from './approval/useMeritApprovalMessagePanel';
export { buildApproverGroups, splitNameSymbol, mergeWalletAccountEntries, createApproverController, connectNoticeText } from './wallet/approverAccounts';
export { useApproverAccounts } from './wallet/approverAccountsReact';
export { signInForToken, signInWithWallet } from './account/signIn';
export { createPeerConnection, usePeerStates } from './peer/peerConnection';
export { createWalletConnections, authenticatorProbe } from './auth/walletAuthenticators';
export { useWalletConnections } from './auth/walletAuthenticatorsReact';
export { registerApprovingWalletHook } from './auth/registerApprovingWallet';
export { approvalWaiting, createApprovalWaitingStore, approvalWaitingText, outcomeText, withApprovalNotice } from './auth/approvalWaiting';
export { default as WalletBackupSection, BACKUP_FILE_NAME } from './wallet/WalletBackupSection';
export { readAddTargets, addEntryReasons } from './wallet/addTarget';
export { createHardwareAuthenticator, HardwareError } from './auth/hardwareAuthenticator';
export { createTrezorTransport, translateTrezorError } from './auth/trezorTransport';
export { createSerialQueue, createDeviceState, prepareTransaction, assembleSignedTransaction, messageSignature, ethereumBip44Path } from './auth/hardwareShared';
export { createLedgerTransport, translateLedgerError, ledgerLivePath } from './auth/ledgerTransport';
export { watchSecret, useSecretClearing, SECRET_SHOWN_MAX_MS, NEW_PHRASE_SHOWN_MAX_MS } from './security/secretClearing';
export { createTransferRequest, sealForTransfer, requestAccountFromProvider } from './vault/accountTransfer';
// docs/re-architect_WIP/meritMigration.txt row 14: the account detail screen (avatar, profile table with role chips, Private Key row, sponsored / staked amounts) written once; a host passes an AccountDetailHost (data and functions only).
export { default as AccountDetailScreen, flagsForRole } from './account/AccountDetailScreen';
export { PasswordRequiredError, isPasswordRequired } from './account/AccountPrivateKeyRow';
export { accountDetailHostFromProfile } from './account/accountDetailHostFromProfile';
export { default as ConnectedWalletConfig } from './config/ConnectedWalletConfig';
export { default as ConnectedSponsorPanel } from './sponsor/ConnectedSponsorPanel';
export { ConnectedTradeButton } from './trade/tradeHost';
export { buildNextActiveAccount, applyNetworkSelection, planSyncPush } from './session/activeAccountCore';
export { useMeritApprovalLifecycle, shouldClearSettled, isNewApprovalRequest, SETTLING_FALLBACK_MS } from './approval/approvalLifecycle';
export { createBalanceReader } from './balance/createBalanceReader';
export { createPersistedPasswordStore } from './session/persistedPassword';
export { createIndexedDbKeyProvider } from './session/indexedDbKey';
export { createSyncTokenProvider, parseTokenExpiresAt, REFRESH_LEAD_MS } from './sync/syncToken';
export { pushContextPatch } from './sync/pushContextPatch';
export { reconcileChain, decideWalletChainChanged } from './chain/chainReconcile';
export { default as CopyIcon } from './account/form/CopyIcon';
export { createMeritWalletIconCaches } from './panels/meritWalletDataFetch';
// 2026-11-22 (owner: "we need uniformity in processing"): the one approval screen and the one description of a request, shared by every Merit wallet (browser, stand-alone, extension, web).
export { default as TransactionApprovalScreen } from './approval/TransactionApprovalScreen';
export { createTradeExecutor, registerTradeEngineHosts, viemTradeChainIo } from './trade/tradeEngineHost';
export { authenticatorDisplayOf } from './approval/authenticatorDisplay';
export { useApprovalPage } from './approval/useApprovalPage';
export { describeApproval as describeTransactionApproval, methodName, methodLabel } from './approval/transactionApproval';
export { swapConfirmCopy, withSwapApprovalDisplay, approveSpender } from './approval/swapApprovalDisplay';
// 2026-11-26 (owner): the browser-zoom compensation, so a host that scales its own page (meritWeb) matches the extension's element size
export { REFERENCE_PIXEL_RATIO, browserZoomCompensation, useBrowserZoomCompensation } from './display/walletFrameScale';
