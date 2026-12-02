import { type SponsorStakingHost } from '../sponsor/ConnectedSponsorStakingList';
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
    autoRefreshStore?: {
        subscribe(listener: () => void): () => void;
        getSnapshot(): boolean;
        getServerSnapshot(): boolean;
        setUserPreference(next: boolean): void;
    };
    /** The address the "Deposit Account" row starts from (the web app's preferred spCoin contract); default: the host's contract address. The row itself is drawn here, in every app. */
    depositAddress?: string;
    /** 2026-11-15 (owner): the account the Rewards panel analyses. The dropdown at the left of the Auto Refresh row shows `address` (omit it to follow the active account) and `onPick` opens the host's account list; the host stores the pick. Omit the whole object and the panel shows no dropdown and analyses the active account. */
    accountPicker?: {
        address?: string;
        onPick(): void;
    };
    /** Close the Rewards panel (the Deposit Account picker closes it after a pick). */
    onClose?(): void;
    /** The host's staking host: with it the Unstake button asks for the confirmation over this page and un-stakes everything (2026-12-02); without it the button opens the Unstake list. */
    stakingHost?: SponsorStakingHost;
    /** Debug trace sink. */
    trace?: (message: string, data?: Record<string, unknown>) => void;
    /** A hook that registers the panel's refresh function with the host's refresh bus (the web's useCacheRefreshHandler). Must be a stable function. */
    useRegisterRefresh?: (refresh: () => void | Promise<void>, active: boolean) => void;
}
export default function ConnectedRewardsPanel({ host, extras }: {
    host: RewardsHost;
    extras?: RewardsPanelExtras;
}): import("react").JSX.Element | null;
