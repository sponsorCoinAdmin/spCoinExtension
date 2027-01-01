// File: src/browserSponsor.ts
//
// 2026-11-19 (docs/design/standAloneWalletInstall.txt) -- the browser wallet's REWARDS and STAKING hosts: what the Rewards tab (estimate, claim, trading and staked figures) and the Sponsor tab's staking list ask of their host. It is the extension's
// sidepanel.ts rewardsHost / stakingHost with the vault authenticator in place of the extension's worker, and the extension's localReads.ts for the reads: every view is answered from the chain over the page's RPC (the access modules' own read code, the
// bundled spCoin ABI of the deployed version), so no hosted app is asked for anything. A claim or an un-stake leg goes to the vault's approval queue (the approval page asks first), then is signed, sent and waited for.
import { encodeFunctionData, parseAbi } from 'viem';
import { createWalletReadAccess, createParamReaders, isWalletReadMethod, readWalletMethod, sanitizeJsonValue } from '@sponsorcoin/spcoin-contract-access';
import { findSpCoinDeploymentVersion, getPreferredSpCoinContractAddress, spCoinAbiPathForVersion } from '@sponsorcoin/spcoin-exchange-engine';
import { executeClaimTransactionCore, SPOIN_CLAIM_ABI } from '@sponsorcoin/spcoin-onchain';
import {
  SPOIN_STAKE_ABI,
  createDirectReadStep,
  estimateRewardsByMethod,
  claimAmountsFor,
  readChainTimestamp,
  throttleRead,
  type Authenticator,
  type RewardsHost,
  type SponsorStakingHost,
} from '@sponsorcoin/merit-wallet';
import { createBrowserTradeExecutor } from './browserTrade';
import { publicClientFor } from './chainClients';
import { registeredBrowserData } from './registerBrowserData';

const DEPLOYMENT_MAP = '/resources/data/networks/spCoinDeployment.json';
const NO_SPCOIN_ADDRESS = '0x0000000000000000000000000000000000000000';

/** The bundled ABI of the spCoin version deployed at this address (the newest bundled one when the address is not in the deployment map). */
function abiFor(contractAddress: string): unknown[] {
  const data = registeredBrowserData() ?? {};
  const version = findSpCoinDeploymentVersion(data[DEPLOYMENT_MAP] as never, contractAddress);
  const byVersion = version ? data[spCoinAbiPathForVersion(version)] : undefined;
  if (Array.isArray(byVersion)) return byVersion;
  const newest = Object.keys(data)
    .filter((key) => /^\/assets\/ABIs\/spCoin\/V_.+\.json$/.test(key))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
  const fallback = newest ? data[newest] : undefined;
  if (Array.isArray(fallback)) return fallback;
  throw new Error(`No spCoin ABI is bundled for ${contractAddress}.`);
}

type ReadParams = { contractAddress: string; rpcUrl?: string };
type ReadArgs = { key: string; value: string }[];

/** 2026-12-06: the Claim list's per-row claims (one recipient, one rate bucket, one agent of a sponsor). The first argument is always the sponsor's key. */
const ROW_CLAIM_ABI = parseAbi([
  'function claimOnChainSponsorRewardsForRecipient(address _sponsorKey, address _recipientKey) external',
  'function claimOnChainSponsorRewardsForRecipientRate(address _sponsorKey, address _recipientKey, uint256 _recipientRateKey) external',
  'function claimOnChainSponsorRewardsForAgent(address _sponsorKey, address _recipientKey, uint256 _recipientRateKey, address _agentKey) external',
]);
const ROW_CLAIM_TITLES: Record<string, string> = {
  claimOnChainSponsorRewardsForRecipient: 'Approve Recipient Rewards Claim',
  claimOnChainSponsorRewardsForRecipientRate: 'Approve Recipient Rate Rewards Claim',
  claimOnChainSponsorRewardsForAgent: 'Approve Agent Rewards Claim',
};

const directReads = createDirectReadStep(SPOIN_STAKE_ABI);

/** One contract view: the stake ABI slice straight over viem, every other wallet read through the access modules over the bundled ABI. */
export async function readSpCoin(params: ReadParams, method: string, args: ReadArgs = []): Promise<unknown> {
  if (!params.rpcUrl) throw new Error(`Cannot read ${method}: no RPC url for this network.`);
  if (directReads.handles(method)) return directReads.read({ contractAddress: params.contractAddress, rpcUrl: params.rpcUrl }, method, args);
  if (!isWalletReadMethod(method)) throw new Error(`The wallet cannot read ${method} on its own.`);
  const { contract, read } = createWalletReadAccess({ rpcUrl: params.rpcUrl, contractAddress: params.contractAddress, abi: abiFor(params.contractAddress) });
  const readers = createParamReaders(args.map((entry) => ({ key: String(entry?.key ?? '').trim(), value: String(entry?.value ?? '').trim() })));
  return sanitizeJsonValue(await readWalletMethod({ contract, read, ...readers }, method));
}

export interface BrowserSponsorOptions {
  authenticator: Authenticator;
  chainId: number;
  rpcUrl: string;
  /** The active account (read when used: it changes while the wallet is open). */
  from: () => string | undefined;
  /** Called after a claim or un-stake was mined, so the wallet re-reads its balances. */
  onChanged?: () => void;
}

/** The two hosts, built once per wallet: stable objects, so the panels do not refetch on every render. */
export function createBrowserSponsorHosts({ authenticator, chainId, rpcUrl, from, onChanged }: BrowserSponsorOptions): { rewardsHost: RewardsHost; stakingHost: SponsorStakingHost } {
  const spCoinAddress = (): string => getPreferredSpCoinContractAddress(chainId) ?? NO_SPCOIN_ADDRESS;
  const read = (method: string, args?: ReadArgs) => readSpCoin({ contractAddress: spCoinAddress(), rpcUrl }, method, args);
  const chainRead = throttleRead(read);
  const executorFor = (account: string) => createBrowserTradeExecutor(authenticator, account, rpcUrl);

  const claimWholeAccount = async (method: string, accountKey: string) => {
    // what this claim will pay, for the approval screen: the same estimate the Rewards page shows, picked for the role being claimed (no estimate, no amount line)
    const { amountText, roleAmounts } = await claimAmountsFor(method, { accountKey, read: chainRead, now: await readChainTimestamp((m, params) => publicClientFor(rpcUrl).request({ method: m, params } as never)) });
    const result = await executeClaimTransactionCore({
      amountText,
      roleAmounts,
      accountKey,
      method: method as never,
      contractAddress: spCoinAddress(),
      chainId,
      rpcUrl,
      fromAddress: accountKey,
      context: { account: { address: accountKey, isConnected: true, chainId } as never, executor: executorFor(accountKey) },
      abi: SPOIN_CLAIM_ABI,
    });
    return { transactionHash: result.transactionHash };
  };

  const rewardsHost: RewardsHost = {
    contractAddress: spCoinAddress,
    rpcUrl,
    accessSource: 'local',
    readMode: 'hardhat',
    blockTimestamp: () => readChainTimestamp((method, params) => publicClientFor(rpcUrl).request({ method, params } as never)),
    estimate: (method, accountKey, now) => estimateRewardsByMethod(method, { accountKey, read: chainRead, now }),
    readAccountRecord: (accountKey) => read('getAccountRecord', [{ key: 'Account Key', value: accountKey }]),
    claim: claimWholeAccount,
    onClaimed: () => onChanged?.(),
    // does this wallet hold the key? the accounts the authenticator can sign for
    ownsAccount: async (address) => (await authenticator.accounts()).some((entry) => entry.address.toLowerCase() === address.toLowerCase()),
  };

  const spCoinContract = { address: spCoinAddress() as `0x${string}`, chainId, name: 'Sponsor Coin', symbol: 'SPCOIN', decimals: 18, balance: 0n } as never;
  const stakingHost: SponsorStakingHost = {
    contractAddress: spCoinAddress,
    read,
    // 2026-12-01 (owner: the Claim lists must break the reward out per party): the chain's time, the one clock input the per-row reward figures need (without it the lists show staked amounts only)
    blockTimestamp: () => readChainTimestamp((method, params) => publicClientFor(rpcUrl).request({ method, params } as never)),
    send: async (method, args) => {
      const account = from();
      if (!account) throw new Error('Select and activate an account first.');
      const result = await executorFor(account).execute({
        to: spCoinAddress(),
        data: encodeFunctionData({ abi: SPOIN_STAKE_ABI, functionName: method, args: args as never }),
        chainId,
        rpcUrl,
        display: { title: 'Un-Stake', label: method, contractAddress: spCoinAddress() } as never,
      });
      const receipt = result.receipt;
      return { hash: result.transactionHash, gasUsed: receipt ? BigInt(receipt.gasUsed) : undefined, gasPrice: receipt?.gasPrice != null ? BigInt(receipt.gasPrice) : undefined };
    },
    // 2026-12-06 (owner: Claim on a row of the Claim list said "This wallet cannot send the claim from here yet"): the list's claim. The whole-account claims go as the Rewards tab's do; a row's claim (one recipient, rate bucket or agent) is signed by the active account behind the approval page.
    claim: async (method, accountKey, ...rest) => {
      if (!(method in ROW_CLAIM_TITLES)) return claimWholeAccount(method, accountKey);
      const account = from();
      if (!account) throw new Error('Select and activate an account first.');
      const args = [accountKey, ...rest].map((value, index) => (method !== 'claimOnChainSponsorRewardsForAgent' && method !== 'claimOnChainSponsorRewardsForRecipientRate') || index !== 2 ? value : BigInt(value)) as never;
      const result = await executorFor(account).execute({
        to: spCoinAddress(),
        data: encodeFunctionData({ abi: ROW_CLAIM_ABI, functionName: method as never, args }),
        chainId,
        rpcUrl,
        display: { label: method, contractAddress: spCoinAddress(), title: ROW_CLAIM_TITLES[method], skipMandatoryApprovalGate: true } as never,
      });
      return { transactionHash: result.transactionHash };
    },
    loadProfile: async (address) => ({ address }),
    spCoinContract,
    onChanged: () => onChanged?.(),
  };
  return { rewardsHost, stakingHost };
}
