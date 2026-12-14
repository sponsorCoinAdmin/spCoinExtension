// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/rewards/ConnectedRewardsPanel.tsx
//
// 2026-10-09 -- the Rewards tab with live data, written once for both hosts. The card is spcoin-panels' ManageSponsorshipsPanel and the state behind it (Trading and Staked
// from the account record, the Pending row's estimate and claim, the by-role rows, Auto Refresh) is the same useManageSponsorshipsData hook the web app's
// components/views/RadioOverlayPanels/ManageSponsorshipsPanel.tsx runs. What the web wrapper took from web-only modules is supplied here by the host through RewardsHost:
// where the run-script endpoint is, which contract and chain, and how a CLAIM is executed (the web app's server script; the extension signs it with the vault).
'use client';

import { panelBoxStyle } from '@sponsorcoin/spcoin-common/styles';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { usePlatform } from '../platform/platform';
import { setStakingListMode } from '../sponsor/stakingListMode';
import ConnectedSponsorStakingList, { type SponsorStakingHost } from '../sponsor/ConnectedSponsorStakingList';
import { createChainClock } from './chainClock';
import { meritDebug } from '../debug/debugStore';
import { withRoleFlags } from './accountRoleFlags';
import { addPageMapping, SP_COIN_DISPLAY } from '@sponsorcoin/spcoin-common/panels';
import { AssetSelectDisplayProvider, AssetSelectProvider, useExchangeContext, usePanelVisible } from '@sponsorcoin/spcoin-exchange-engine';
import {
  AddressSelect,
  AccountSelectDropDown,
  ASSET_SELECT_DISPLAY,
  ManageSponsorshipsPanel,
  createAccountRecordSource,
  runRewardScript as runRewardScriptCall,
  useManageSponsorshipsData,
  useManageSponsorshipsNavigation,
  type AccountRecordSource,
  type RewardAction,
} from '@sponsorcoin/spcoin-panels';

// 2026-12-14 (name-keyed panel system): this component's panels register themselves once, at module level. The meta carries each panel's rules (parent, tab, overlay, stack).
addPageMapping('MANAGE_PENDING_REWARDS', { parent: 'MANAGE_SPONSORSHIPS_PANEL' });


export interface RewardsHost {
  /** The active spCoin contract. */
  contractAddress(): string;
  /** Decimals of the spCoin (default 18). */
  decimals?: number;
  rpcUrl: string;
  accessSource?: 'node_modules' | 'local';
  readMode: 'hardhat' | 'metamask';
  /** Absolute URL of the run-script endpoint the estimate and record reads use (the extension passes the hosted app's). Omit for the same-origin default. */
  endpoint?: string;
  /**
   * Execute a CLAIM (action 'claim') for `accountKey`. Resolves with whatever the host has (the hook only needs the amounts the server script reports, and
   * falls back to zero, then re-reads); throws a readable message on rejection or failure. Omit and claims go to the run-script endpoint, as in the web app.
   */
  claim?(method: string, accountKey: string): Promise<unknown>;
  /**
   * Read the account's on-chain record (the contract's getAccountRecord view) directly, so Trading and Staked need no hosted app; resolves with the record keyed by its
   * output names (accountBalance, stakedAccountSPCoins, ...). Omit and the record comes from the run-script endpoint, as in the web app.
   */
  readAccountRecord?(accountKey: string): Promise<unknown>;
  /**
   * Compute a pending-reward ESTIMATE (estimateOffChainTotal / Sponsor / Recipient / AgentRewards) in the client from direct contract reads (rewards/estimateRewards.ts), so the Pending row needs no hosted app.
   * Resolves with the result object (pendingSponsorRewards, ..., pendingTotalRewards). Omit and estimates go to the run-script endpoint, as in the web app.
   */
  estimate?(method: string, accountKey: string, now: bigint): Promise<unknown>;
  /**
   * The newest block's timestamp in seconds, read from the chain. The panel turns it into the chain's "now" (rewards/chainClock.ts) and hands that to `estimate`; no host uses its own computer's clock for a reward figure.
   * Required when `estimate` is given.
   */
  blockTimestamp?(): Promise<bigint | number | string>;
  /** Called after a claim confirmed, so the host can refresh balances. */
  onClaimed?(): void;
  /** 2026-12-01 (owner: claim only when the wallet owns the account's key): does this wallet hold the key of `address`? Omit it and every account counts as owned (a host that cannot tell does not block). While it is answering, the account counts as owned. When it answers false every Claim button reads N/A (red), title "Not Owner". */
  ownsAccount?(address: string): Promise<boolean>;
}

/** What a host may add around the panel (the web app's wrapper supplies all of these; the extension needs none). */
export interface RewardsPanelExtras {
  /** Show nothing while false (the web keeps the component mounted so its state survives the panel being closed). Default true. */
  isActive?: boolean;
  /** A shared Auto Refresh store instead of this panel's own saved preference (the web app's autoRefreshStore also lets other code switch it off temporarily). */
  autoRefreshStore?: { subscribe(listener: () => void): () => void; getSnapshot(): boolean; getServerSnapshot(): boolean; setUserPreference(next: boolean): void };
  /** The address the "Deposit Account" row starts from (the web app's preferred spCoin contract); default: the host's contract address. The row itself is drawn here, in every app. */
  depositAddress?: string;
  /** 2026-11-15 (owner): the account the Rewards panel analyses. The dropdown at the left of the Auto Refresh row shows `address` (omit it to follow the active account) and `onPick` opens the host's account list; the host stores the pick. Omit the whole object and the panel shows no dropdown and analyses the active account. */
    accountPicker?: { address?: string; onPick(): void };
  /** Close the Rewards panel (the Deposit Account picker closes it after a pick). */
  onClose?(): void;
  /** The host's staking host: with it the Unstake button asks for the confirmation over this page and un-stakes everything (2026-12-02); without it the button opens the Unstake list. */
  stakingHost?: SponsorStakingHost;
  /** Debug trace sink. */
  trace?: (message: string, data?: Record<string, unknown>) => void;
  /** A hook that registers the panel's refresh function with the host's refresh bus (the web's useCacheRefreshHandler). Must be a stable function. */
  useRegisterRefresh?: (refresh: () => void | Promise<void>, active: boolean) => void;
}

const noopRegisterRefresh = () => undefined;
const noopSubscribe = () => () => undefined;

const AUTO_REFRESH_KEY = 'spcoin_rewards_auto_refresh';

export default function ConnectedRewardsPanel({ host, extras = {} }: { host: RewardsHost; extras?: RewardsPanelExtras }) {
  const platform = usePlatform();
  const isActive = extras.isActive ?? true;
  const externalStore = extras.autoRefreshStore;
  const useRegisterRefresh = extras.useRegisterRefresh ?? noopRegisterRefresh;
  const { exchangeContext } = useExchangeContext();
  const pendingVisible = usePanelVisible(SP_COIN_DISPLAY.MANAGE_PENDING_REWARDS);
  // 2026-12-02 (owner): the Unstake button's confirmation runs over this page (the list's own logic, nothing of the list drawn)
  const [unstakeAllOpen, setUnstakeAllOpen] = useState(false);
  const activeAccount = exchangeContext?.apiCoreSyncedMembers?.accounts?.activeAccount;
  // the account analysed: the one picked in the dropdown at the left of the Auto Refresh row, else the active account
  const pickedAccountAddr = String(extras.accountPicker?.address ?? '').trim();
  const activeAccountAddr = pickedAccountAddr || String(activeAccount?.address ?? '').trim();
  const activeContractAddr = host.contractAddress();
  // does this wallet own the key of the account analysed? unknown (no host answer yet, or no way to tell) counts as owned
  const [ownedByWallet, setOwnedByWallet] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    if (!host.ownsAccount || !activeAccountAddr) { setOwnedByWallet(undefined); return undefined; }
    let stale = false;
    host.ownsAccount(activeAccountAddr).then((owned) => { if (!stale) setOwnedByWallet(owned); }).catch(() => { if (!stale) setOwnedByWallet(undefined); });
    return () => { stale = true; };
  }, [host, activeAccountAddr]);
  const accessSource = host.accessSource ?? 'local';

  const [localAutoRefresh, setAutoRefresh] = useState<boolean>(false);
  useEffect(() => setAutoRefresh(platform.storage.get(AUTO_REFRESH_KEY) === 'true'), [platform]);
  const sharedAutoRefresh = useSyncExternalStore(externalStore?.subscribe ?? noopSubscribe, externalStore?.getSnapshot ?? (() => false), externalStore?.getServerSnapshot ?? (() => false));
  const autoRefresh = externalStore ? sharedAutoRefresh : localAutoRefresh;
  const changeAutoRefresh = useCallback((next: boolean) => {
    if (externalStore) {
      externalStore.setUserPreference(next);
      return;
    }
    setAutoRefresh(next);
    platform.storage.set(AUTO_REFRESH_KEY, String(next));
  }, [externalStore]);

  const options = useMemo(() => (host.endpoint ? { endpoint: host.endpoint } : {}), [host.endpoint]);

  // one chain clock per host (its ticks and re-reads share the same anchor)
  const chainClock = useMemo(() => (host.blockTimestamp ? createChainClock(() => host.blockTimestamp!()) : undefined), [host]);

  const runRewardScript = useCallback(
    async (method: string, action: RewardAction): Promise<unknown> => {
      if (action === 'claim' && host.claim) {
        const result = await host.claim(method, activeAccountAddr);
        host.onClaimed?.();
        return result ?? {};
      }
      if (action === 'estimate' && host.estimate) {
        if (!chainClock) throw new Error('This host estimates rewards but gives no blockTimestamp, so the estimate has no chain time to count from.');
        return host.estimate(method, activeAccountAddr, await chainClock.now());
      }
      return runRewardScriptCall({ contractAddress: activeContractAddr, rpcUrl: host.rpcUrl, accessSource, readMode: host.readMode, accountKey: activeAccountAddr, method, action }, options);
    },
    [host, activeAccountAddr, activeContractAddr, accessSource, options, chainClock],
  );

  const accountRecordSource = useMemo<AccountRecordSource>(() => {
    const base = createAccountRecordSource({ rpcUrl: host.rpcUrl, accessSource, readMode: host.readMode }, options);
    const read = host.readAccountRecord;
    if (!read) return base;
    return { ...base, fetch: async ({ accountKey }) => ({ accountRecord: withRoleFlags(await read(accountKey)), updatedAt: Date.now() }) };
  }, [host, accessSource, options]);

  const {
    tradingAmountDisplay,
    stakedAmountDisplay,
    pendingTotalAmountDisplay,
    totalCoinsDisplay,
    tradingOrStakedLoading,
    tradingIsZero,
    stakedIsZero,
    pendingIsZero,
    pendingInitialLoading,
    pendingRoleUnavailable,
    totalReward,
    rewardRows,
    runTotalRewardAction,
    runRewardAction,
    runAvailableRoleRewardEstimates,
    refreshAccountRecord,
  } = useManageSponsorshipsData({
    isActive,
    pendingVisible,
    autoRefresh,
    activeAccountAddr,
    activeContractAddr,
    activeContractDecimals: host.decimals ?? 18,
    sourceKey: `${host.rpcUrl}|${accessSource}|${host.readMode}`,
    source: accountRecordSource,
    runRewardScript,
    trace: extras.trace ?? (() => undefined),
    warn: () => undefined,
  });

  useRegisterRefresh(refreshAccountRecord, isActive);

  // 2026-11-14 (debug dump): what this panel shows and the clock it counts from, in the same layout in every app. Read when the dump is built, from the latest values.
  const dumpState = useRef({ tradingAmountDisplay, stakedAmountDisplay, pendingTotalAmountDisplay, totalCoinsDisplay, pendingRoleUnavailable, totalReward, rewardRows, activeAccountAddr, activeContractAddr });
  dumpState.current = { tradingAmountDisplay, stakedAmountDisplay, pendingTotalAmountDisplay, totalCoinsDisplay, pendingRoleUnavailable, totalReward, rewardRows, activeAccountAddr, activeContractAddr };
  useEffect(() => {
    meritDebug.setSection('clock', async () => {
      const latest = host.blockTimestamp ? await host.blockTimestamp() : undefined;
      const chainNow = chainClock ? await chainClock.now() : undefined;
      return {
        chainNowSeconds: chainNow?.toString() ?? '(this host gives no blockTimestamp)',
        latestBlockSeconds: latest === undefined ? '(none)' : String(latest),
        // the computer's own calendar clock, shown only to explain a difference between two dumps (no reward figure uses it)
        computerUnixSeconds: String(Math.floor(Date.now() / 1000)),
        computerMinusChainSeconds: chainNow === undefined ? '(unknown)' : String(BigInt(Math.floor(Date.now() / 1000)) - chainNow),
      };
    });
    meritDebug.setSection('rewards', () => {
      const d = dumpState.current;
      return {
        contract: d.activeContractAddr,
        trading: d.tradingAmountDisplay,
        staked: d.stakedAmountDisplay,
        pendingTotal: d.pendingTotalAmountDisplay,
        totalCoins: d.totalCoinsDisplay,
        noRoleAtAll: d.pendingRoleUnavailable,
        roles: Object.fromEntries(d.rewardRows.map((row) => [row.role, row.available ? `${row.amount}${row.loading ? ' (loading)' : ''}${row.error ? ` ERROR ${String(row.error)}` : ''}` : 'N/A'])),
        totalReward: d.totalReward,
      };
    });
    meritDebug.setSection('account', () => ({ activeAccount: dumpState.current.activeAccountAddr }));
    return () => {
      meritDebug.setSection('clock', undefined);
      meritDebug.setSection('rewards', undefined);
    };
  }, [host, chainClock]);

  const { unstakeAllSponsorships, goToSponsorStakeTab, onOpenRewardsByAccountType, onCloseRewardsByAccountType } = useManageSponsorshipsNavigation({ pendingVisible });

  if (!isActive) return null;
  return (
    <div style={panelBoxStyle.fill}>
      {unstakeAllOpen && extras.stakingHost ? <ConnectedSponsorStakingList host={extras.stakingHost} headless onClose={() => setUnstakeAllOpen(false)} /> : null}
      <ManageSponsorshipsPanel
        tradingAmountText={tradingAmountDisplay}
        stakedAmountText={stakedAmountDisplay}
        pendingAmountText={pendingTotalAmountDisplay}
        totalCoinsText={totalCoinsDisplay}
        tradingOrStalledLoading={tradingOrStakedLoading}
        tradingIsZero={tradingIsZero}
        onStake={goToSponsorStakeTab}
        onUnstake={() => { if (extras.stakingHost) { setUnstakeAllOpen(true); return; } setStakingListMode({ kind: 'unstake', all: true }); unstakeAllSponsorships(); }}
        // 2026-12-02 (owner): the Staked TEXT opens the Staked list (the Un-Stake list, each sponsorship with its own Unstake button); the Unstake BUTTON beside it asks for the confirmation to un-stake everything, over this page.
        onStakedLabelClick={() => { setStakingListMode({ kind: 'unstake' }); unstakeAllSponsorships(); }}
        stakedIsZero={stakedIsZero}
        autoRefresh={autoRefresh}
        onAutoRefreshChange={changeAutoRefresh}
        pendingVisible={pendingVisible}
        pendingInitialLoading={pendingInitialLoading}
        pendingRoleUnavailable={pendingRoleUnavailable}
        pendingIsZero={pendingIsZero}
        accountNotOwner={ownedByWallet === false}
        pendingClaimInProgress={totalReward.loading && totalReward.action === 'claim'}
        pendingClaimDisabled={!pendingInitialLoading && ((totalReward.loading && totalReward.action === 'claim') || !activeContractAddr || !activeAccountAddr)}
        pendingErrorText={totalReward.error}
        onPendingEstimate={() => {
          if (!pendingRoleUnavailable) void runTotalRewardAction('estimate');
        }}
        onPendingClaim={() => void runTotalRewardAction('claim')}
        onOpenPendingGroup={onOpenRewardsByAccountType}
        onPendingHeaderEstimate={() => void runAvailableRoleRewardEstimates()}
        onClosePendingGroup={onCloseRewardsByAccountType}
        rewardRows={rewardRows}
        // 2026-11-23 (owner): the Sponsor / Recipient / Agent label opens that role's rewards list in Claim mode (Sponsor: what you sponsor; Recipient / Agent: who sponsors you); its buttons claim. The row's own Claim button claims that role directly, with the approve receipt.
        onRoleShow={(role) => {
          // the Claim list is built for the account the Rewards pill shows (the picked account, else the active one), not always the active account
          setStakingListMode({ kind: 'claim', role, account: pickedAccountAddr || undefined });
          unstakeAllSponsorships();
        }}
        onRoleClaim={(role) => void runRewardAction(role, 'claim')}
        accountSelectContent={
          extras.accountPicker ? (
            <AccountSelectDropDown
              rootId="REWARDS_ACCOUNT_SELECT_DROP_DOWN"
              // 2026-12-02 (owner): this row's picture sat 2px too high and was clipped; only this picker's picture moves
              iconTopPx={0}
              hasEntity={!!activeAccountAddr}
              address={activeAccountAddr}
              symbol={pickedAccountAddr ? undefined : activeAccount?.symbol}
              name={pickedAccountAddr ? undefined : activeAccount?.name}
              label="Select Account"
              copyLabel="Copy Account Address"
              showDisplay={
                ASSET_SELECT_DISPLAY.ICON |
                ASSET_SELECT_DISPLAY.SYMBOL |
                ASSET_SELECT_DISPLAY.NAME |
                ASSET_SELECT_DISPLAY.ADDRESS |
                ASSET_SELECT_DISPLAY.COPY |
                ASSET_SELECT_DISPLAY.CHEVRON_DN |
                ASSET_SELECT_DISPLAY.ADDR_COMP
              }
              onSelectClick={() => extras.accountPicker?.onPick()}
              addrPrePostSize={4}
            />
          ) : undefined
        }
        addressSelectContent={
          <AssetSelectDisplayProvider>
            <AssetSelectProvider containerType={SP_COIN_DISPLAY.MANAGE_SPONSORSHIPS_PANEL} closePanelCallback={() => extras.onClose?.()} setSelectedAssetCallback={() => undefined}>
              <AddressSelect callingParent="ManageSponsorshipsPanel" defaultAddress={extras.depositAddress ?? host.contractAddress()} bypassDefaultFsm useActiveAddr shortAddr preText="Deposit Account:" showAccount={false} />
            </AssetSelectProvider>
          </AssetSelectDisplayProvider>
        }
      />
    </div>
  );
}
