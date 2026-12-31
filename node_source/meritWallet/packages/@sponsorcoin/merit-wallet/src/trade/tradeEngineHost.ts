// File: src/trade/tradeEngineHost.ts
//
// 2026-11-19 (docs/design/standAloneWalletInstall.txt) -- the TRADE host of every wallet that holds its own vault (the browser wallet and the stand-alone wallet; 2026-11-23 consolidation: they were two near-identical files, they now differ only in the chain IO they pass in): what the shared Swap tab (and later the Sponsor tab) asks of its host, registered once with the engine. It is the extension's engineHosts.ts + tradeExecutorMerit.ts +
// executeUniswapV3Swap.ts with the vault authenticator in place of the extension's worker: a swap's approve and swap transactions go to the vault's approval queue (the approval page asks first), then the vault signs and broadcasts, and this waits for the block.
// Without it the Swap button reports "This app has not registered a signer for Uniswap swaps."
import { createPublicClient, formatUnits, http, type Abi } from 'viem';
import {
  decodeSpCoinErrorFromError,
  executeMultiHopUniswapV3Swap as executeMultiHopPortable,
  executeUniswapV3Swap as executeSwapPortable,
  executeUniswapV3SwapExactOut as executeSwapExactOutPortable,
  setApiProviderHook,
  setQuoteService,
  setSwapFunctionsHook,
  setUniswapSwapIoHook,
  useActiveSpCoinAddress,
  useBuyTokenContract,
  useExchangeContext,
  useSwapFunctions,
  useUniswapV3CombinedQuote,
  type SponsorQuote,
  type TradeExecutionResult,
  type TradeExecutor,
  type TradeExecutorContext,
  type UseSwapFunctionsParams,
  setSpCoinReadStep,
  httpRunSpCoinReadStep,
  fetchEngineJson,
} from '@sponsorcoin/spcoin-exchange-engine';
import { executeOneInchSwap as executeOneInchPortable } from '@sponsorcoin/spcoin-trading-engines/oneInch';
import { executeZeroXSwap as executeZeroXPortable } from '@sponsorcoin/spcoin-trading-engines/zeroX';
import { useConnectMode } from '@sponsorcoin/spcoin-panels';
import { createDirectReadStep } from '../chain/directReads';
import { SPOIN_STAKE_ABI } from '../chain/spCoinStakeAbi';
import type { Authenticator } from '../auth/authenticator';
import { authenticatorDisplayOf } from '../approval/authenticatorDisplay';
import { swapConfirmCopy, withSwapApprovalDisplay } from '../approval/swapApprovalDisplay';

/** The engine only calls invalidateQueries after a confirmed trade; a vault wallet has no query cache (balances re-read on their own). */
const noQueryClient = { invalidateQueries: async () => undefined };

type Receipt = NonNullable<TradeExecutionResult['receipt']>;

/** What a host supplies to reach the chain: an eth_call and a receipt waiter (the browser wallet's cache one client per endpoint; the stand-alone wallet builds one per call). */
export interface TradeChainIo {
  call(rpcUrl: string, to: string, data: string): Promise<string>;
  /** The receipt in the shape the swap flow reads; null when it is not mined in time. */
  waitForReceipt(rpcUrl: string, hash: string): Promise<Receipt | null>;
}

/** Wait for the transaction to be mined and return the receipt in the shape the swap flow reads; null when it is not mined in time. */
export async function waitForTradeReceipt(rpcUrl: string, hash: string, timeoutMs = 60_000): Promise<Receipt | null> {
  try {
    const client = createPublicClient({ transport: http(rpcUrl) });
    const r = await client.waitForTransactionReceipt({ hash: hash as `0x${string}`, timeout: timeoutMs });
    return { blockNumber: Number(r.blockNumber), gasUsed: r.gasUsed, gasPrice: r.effectiveGasPrice, status: r.status === 'success' ? 1 : 0, to: r.to ?? null, from: r.from, contractAddress: r.contractAddress ?? null } as unknown as Receipt;
  } catch {
    return null;
  }
}

/** The plain chain IO (one viem client per call). */
export const viemTradeChainIo: TradeChainIo = {
  call: async (rpcUrl, to, data) => (await createPublicClient({ transport: http(rpcUrl) }).call({ to: to as `0x${string}`, data: data as `0x${string}` })).data ?? '0x',
  waitForReceipt: (rpcUrl, hash) => waitForTradeReceipt(rpcUrl, hash),
};

/** A TradeExecutor over the vault authenticator: execute() queues the transaction for approval and sends it; call() is a plain eth_call (allowances and the like). */
export function createTradeExecutor(authenticator: Authenticator, from: string, defaultRpcUrl: string, io: TradeChainIo = viemTradeChainIo): TradeExecutor {
  return {
    async execute({ to, data, value, chainId, rpcUrl, display }): Promise<TradeExecutionResult> {
      const { hash } = await authenticator.sendTransaction({
        from,
        to,
        data,
        value: value !== undefined ? BigInt(value) : undefined,
        chainId,
        display: authenticatorDisplayOf(display as never),
      });
      const receipt = await io.waitForReceipt(rpcUrl || defaultRpcUrl, hash);
      return { transactionHash: hash, receipt } as TradeExecutionResult;
    },
    async call({ to, data, rpcUrl }): Promise<string> {
      return io.call(rpcUrl || defaultRpcUrl, to, data);
    },
  };
}

let registeredFor: unknown;

/** Register the swap hooks with the engine, once. `rpcOf` answers a chain's endpoint (the page's chains first, then the bundled network settings). */
export function registerTradeEngineHosts(authenticator: Authenticator, rpcOf: (chainId: number) => string | undefined, io: TradeChainIo = viemTradeChainIo): void {
  if (registeredFor === authenticator) return;
  registeredFor = authenticator;

  const directReads = createDirectReadStep(SPOIN_STAKE_ABI);
  const readStep: UseSwapFunctionsParams['readStep'] = async (params: { contractAddress: string; rpcUrl?: string }, method: string, args: { key: string; value: string }[] = []) => {
    if (directReads.handles(method) && params.rpcUrl) return directReads.read({ contractAddress: params.contractAddress, rpcUrl: params.rpcUrl }, method, args);
    throw new Error(`The wallet cannot read ${method} on its own.`);
  };

  // 2026-11-28 (owner: Sponsored Balance read 0 right after a stake in the browser wallet): the sponsor library's reads (the Sponsored Balance row, the rate keys) default to the web server's run-script route, which a host with no server does not have, and the balance helper turns that failure into 0. The wallet answers them from the chain itself, as it does for the stake's rate increments; a method the wallet cannot read directly keeps the default.
  setSpCoinReadStep((params, method, args = [], options) => (
    directReads.handles(method) && params.rpcUrl
      ? directReads.read({ contractAddress: params.contractAddress, rpcUrl: params.rpcUrl }, method, args)
      : httpRunSpCoinReadStep(params, method, args, options)
  ));

  function useVaultSwapFunctions(): ReturnType<typeof useSwapFunctions> {
    const { exchangeContext } = useExchangeContext();
    const { activeAddress: hostActiveAddress } = useConnectMode(); // 2026-11-21: the wallet's own active account, for when the exchange context has not caught up
    const [activeSpCoinAddress] = useActiveSpCoinAddress();
    const [buyTokenContract] = useBuyTokenContract();
    const tradeData = exchangeContext?.apiCoreSyncedMembers.tradeData;
    const appChainId = Number(exchangeContext?.apiCoreSyncedMembers?.network?.appChainId ?? 0);

    const { data: sponsorQuoteData } = useUniswapV3CombinedQuote({
      enabled: true,
      chainId: appChainId,
      sellAddress: tradeData?.sellTokenContract?.address as `0x${string}` | undefined,
      buyAddress: buyTokenContract?.address as `0x${string}` | undefined,
      sellAmount: tradeData?.sellTokenContract?.amount ?? 0n,
    });
    const sponsorQuote: SponsorQuote | undefined = sponsorQuoteData ? { amountOut: sponsorQuoteData.amountOut, isMultiHop: sponsorQuoteData.isMultiHop, fee: sponsorQuoteData.fee, feeIn: sponsorQuoteData.feeIn, feeOut: sponsorQuoteData.feeOut } : undefined;

    const params: UseSwapFunctionsParams = {
      buildTradeExecutorContext: async (_display, chainId, rpcUrl) => {
        const from = String(exchangeContext?.apiCoreSyncedMembers?.accounts?.activeAccount?.address ?? '').trim() || hostActiveAddress;
        return { account: { address: from, isConnected: Boolean(from), chainId }, executor: createTradeExecutor(authenticator, from, rpcUrl || rpcOf(chainId) || '', io) };
      },
      activeSpCoinAddress,
      fallbackActiveAccountAddress: hostActiveAddress,
      sponsorQuote,
      abi: SPOIN_STAKE_ABI as Abi,
      readStep,
      queryClient: noQueryClient,
      decodeSpCoinError: (error: unknown) => {
        const decoded = decodeSpCoinErrorFromError(error);
        return decoded ? { code: decoded.code, label: decoded.label } : undefined;
      },
      pushTradeExecutionLock: () => undefined,
    };
    return useSwapFunctions(params);
  }

  function useVaultUniswapSwapIo() {
    // one confirmation + execution path for a one-step and a two-step (through the wrapped native token) swap; only the router call differs. The swap and the spending approval before it reach the approval screen with the display every Merit wallet uses (approval/swapApprovalDisplay.ts)
    const runSwap = async (p: any, label: string, exec: (context: TradeExecutorContext) => Promise<any>, engine?: { approveLabel: string; method: string }) => {
      const request = p.signer as any;
      const buy = (request?.tokens ?? []).find((tk: any) => String(tk.label).startsWith('Receive'))?.token;
      // an Exact Out swap (p.amountInMaximum) names the most it may cost, in the sell token; the others name the least they return
      const sell = (request?.tokens ?? []).find((tk: any) => String(tk.label).startsWith('Sell'))?.token;
      const minReceived = p.amountInMaximum !== undefined ? `${formatUnits(p.amountInMaximum, sell?.decimals ?? 18)} ${sell?.symbol ?? ''}`.trim() : `${formatUnits(p.amountOutMinimum, buy?.decimals ?? 18)} ${buy?.symbol ?? ''}`.trim();
      const from = String(request?.activeAccountAddress ?? p.recipient);
      const executor = createTradeExecutor(authenticator, from, p.rpcUrl, io);
      executor.execute = withSwapApprovalDisplay(executor.execute.bind(executor), label, swapConfirmCopy(request, minReceived), engine?.method ?? (p.amountInMaximum !== undefined ? 'exactOutputSingle' : undefined), engine?.approveLabel);
      const context: TradeExecutorContext = { account: { address: from, isConnected: Boolean(from), chainId: p.chainId }, executor };
      const result = await exec(context);
      return { transactionHash: result.transactionHash, receipt: result.receipt, approvalSubmitted: !!(result as any).approvalSubmitted };
    };
    return {
      // the signer is the request itself: the vault signs behind the approval page
      getSigner: async (request: unknown) => request,
      executeSingle: (p: any) => runSwap(p, 'Uniswap V3 Swap', (context) => executeSwapPortable({ chainId: p.chainId, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOutMinimum: p.amountOutMinimum, recipient: p.recipient, fee: p.fee, context, rpcUrl: p.rpcUrl })),
      executeSingleExactOut: (p: any) => runSwap(p, 'Uniswap V3 Swap', (context) => executeSwapExactOutPortable({ chainId: p.chainId, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountOut: p.amountOut, amountInMaximum: p.amountInMaximum, recipient: p.recipient, fee: p.fee, context, rpcUrl: p.rpcUrl })),
      // 2026-12-07 (1inch): exact in through the 1inch router; the approval screen names the 1inch router and the swap method
      executeOneInch: (p: any) => runSwap({ ...p, amountOutMinimum: p.minOut ?? 0n }, '1inch Swap', (context) => executeOneInchPortable({ chainId: p.chainId, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, slippageBps: p.slippageBps, recipient: p.recipient, context, rpcUrl: p.rpcUrl, io: p.io, display: p.display }), { approveLabel: '1inch Approve', method: 'swap' }),
      // 2026-12-08 (Zero X): exact in or exact out through the 0x AllowanceHolder; the approval screen names the least received / most paid, as for the other swaps
      executeZeroX: (p: any) => runSwap({ ...p, amountOutMinimum: p.minOut }, 'Zero X Swap', (context) => executeZeroXPortable({ chainId: p.chainId, quoteChainId: p.quoteChainId, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOut: p.amountOut, slippageBps: p.slippageBps, taker: p.recipient, context, rpcUrl: p.rpcUrl, io: p.io }), { approveLabel: 'Zero X Approve', method: 'exec' }),
      executeMultiHop: (p: any) => runSwap(p, 'Uniswap V3 Multi-hop Swap', (context) => executeMultiHopPortable({ chainId: p.chainId, tokenIn: p.tokenIn, through: p.through, tokenOut: p.tokenOut, amountIn: p.amountIn, amountOutMinimum: p.amountOutMinimum, recipient: p.recipient, feeIn: p.feeIn, feeOut: p.feeOut, context, rpcUrl: p.rpcUrl })),
      invalidateBalanceQueries: () => undefined,
    };
  }

  setSwapFunctionsHook(useVaultSwapFunctions);
  setUniswapSwapIoHook(useVaultUniswapSwapIo as never);
  // no hosted trading provider: the 0x price and 1inch come from the hosted app (see setQuoteService below), the on-chain Uniswap price runs here
  setApiProviderHook(() => undefined);
  // 2026-12-07 (1inch): the 1inch proxy routes (they hold the API key) live on the hosted app; the base comes from the same setting the extension uses (localStorage swapQuoteBaseUrl), same origin when unset
  const engineBase = () => { try { return (globalThis.localStorage?.getItem('swapQuoteBaseUrl') ?? '').trim().replace(/[/]$/, ''); } catch { return ''; } };
  setQuoteService({
    // 2026-12-10 (owner: Zero X never resolved a receive amount): the 0x price comes from the hosted app's /api/0x/price proxy (it holds the key), asked of the same base as 1inch (same origin when none is set: the dev wallet forwards /api/0x to :3000)
    getPrice: async (params: Record<string, unknown>, opts?: { timeoutMs?: number }) => {
      const base = engineBase();
      const query: Record<string, string> = {};
      for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined && v !== null) query[k] = String(v);
      return fetchEngineJson(base, '/api/0x/price', query, opts);
    },
    getEngineJson: (path: string, query: Record<string, string>, opts?: { timeoutMs?: number }) => fetchEngineJson(engineBase(), path, query, opts),
    serverLabel: 'the hosted quote service',
  } as never);
}
