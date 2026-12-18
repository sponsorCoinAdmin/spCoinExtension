// File: src/approval/transactionApproval.ts
//
// 2026-11-22 (owner: uniformity in processing): MOVED here from the browser wallet package so every Merit wallet (browser, stand-alone, extension, web) describes a request the same way. Originally 2026-11-19 -- what the browser approval screen says for one queued request (a transaction, a signature). Pure: no React, no panels, so it is tested under node. The screen itself is useBrowserApproval.ts.
// A request may carry `details.display`, the richer text the caller built for it (a swap's title, tokens and amount; the vault keeps it, never signs it). When it is there it wins over the plain "send X wei to Y" summary.
import { formatEther, toFunctionSelector } from 'viem';
import type { ApprovalRequestInfo } from '../vault/approvals';

export interface PillEntry { label: string; kind: 'token' | 'account'; address: string; symbol?: string; name?: string; logoURL?: string; value?: string }

interface Display {
  /** The call's name when the caller gives one (a claim's claimOnChain... method). */
  label?: string;
  title?: string;
  message?: string;
  contractAddress?: string;
  accounts?: Array<{ role: string; address: string }>;
  tokens?: unknown[];
  amount?: { label: string; value: string };
  /** Extra labelled amounts shown above `amount` (a Total claim's per-role rewards). */
  amounts?: Array<{ label: string; value: string }>;
  pills?: PillEntry[];
  contractName?: string;
  contractSymbol?: string;
  /** The swap call that follows a spending approval ("exactInputSingle"); the Method row then names the whole flow. */
  swapMethod?: string;
  /** The swap call itself (not the spending approval before it): its Method reads "Uniswap V3 (exactInput)" without the approve prefix. */
  swapStep?: boolean;
  /** A method the caller already knows by name (a request made before the call data exists, like the web app's swap approval); wins over the one read from the call data. */
  method?: string;
}

interface Details {
  address?: string;
  from?: string;
  to?: string;
  value?: string;
  data?: string;
  chainId?: number;
  message?: string;
  display?: Display;
}

export interface ApprovalView {
  title: string;
  message: string;
  accounts?: Array<{ role: string; address: string }>;
  tokens?: unknown[];
  amount?: { label: string; value: string };
  amounts?: Array<{ label: string; value: string }>;
  pills?: PillEntry[];
  chainId?: number;
  contractAddress?: string;
  /** The contract method, shown on its own left-justified Method row when the request names it. */
  method?: string;
  /** Set for a request that brings its own display with tokens (a swap): drawn with the token pills and gas lines. */
  approve?: ApproveView;
}

export interface ApproveEntry { address: string; symbol?: string; name?: string; logoURL?: string }
export interface ApproveView {
  from: string;
  method: string;
  contract: ApproveEntry;
  sendToken?: ApproveEntry;
  receiveToken?: ApproveEntry;
  /** The quoted amount out, e.g. "14446.33 BRETT" (from the Receive row's detail, "<amount> <symbol> — <address>"). */
  estimateOut?: string;
}

/** The first four bytes of the call data, named when they are a call this wallet knows; otherwise the selector itself. */
/** The spCoin contract's reward claims, named by their selectors so a claim shows its method even when the request carries no display name. */
const CLAIM_NAMES = ['claimOnChainTotalRewards', 'claimOnChainSponsorRewards', 'claimOnChainAgentRewards', 'claimOnChainRecipientRewards'];
const CLAIM_SELECTORS: Record<string, string> = Object.fromEntries(CLAIM_NAMES.map((n) => [toFunctionSelector(`${n}(address)`).toLowerCase(), n]));

const METHODS: Record<string, string> = {
  ...CLAIM_SELECTORS,
  '0x095ea7b3': 'ERC20 Approve',
  '0xa9059cbb': 'ERC20 Transfer',
  '0x04e45aaf': 'exactInputSingle',
  '0x5023b4df': 'exactOutputSingle',
  '0x414bf389': 'exactInputSingle',
  '0xb858183f': 'exactInput',
  '0xc04b8d59': 'exactInput',
  '0x5ae401dc': 'multicall',
  '0xac9650d8': 'multicall',
};
/** "14446.33 BRETT" out of the Receive row's detail text. */
function quotedOut(tokens: Array<{ label?: string; detail?: string }>): string | undefined {
  const detail = tokens.find((x) => String(x.label ?? '').startsWith('Receive'))?.detail;
  const text = String(detail ?? '').split(' — ')[0].trim();
  return text || undefined;
}

const NATIVE_COIN = '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee';

/**
 * What the Method row says. A call this wallet knows is named; for a swap on a named contract it reads "Uniswap V3 (exactInputSingle)", and when the coin being sold is a token (not the chain's own coin) the router must first be allowed to spend it, so the flow starts with an ERC20 approve:
 * "ERC20 Approve → Uniswap V3 (exactInputSingle)". Selling the chain's own coin has no approve step, so that prefix is never shown for it.
 */
export function methodLabel(method: string, contractSymbol: string | undefined, sellAddress: string | undefined, swapMethod?: string): string {
  if (method === 'ERC20 Approve' && contractSymbol && swapMethod) return `ERC20 Approve → ${contractSymbol} (${swapMethod})`;
  if (!contractSymbol || method === 'ERC20 Approve') return method;
  const swap = `${contractSymbol} (${method})`;
  const sellsToken = !!sellAddress && sellAddress.toLowerCase() !== NATIVE_COIN;
  return sellsToken ? `ERC20 Approve → ${swap}` : swap;
}

export function methodName(data?: string): string {
  if (!data || data === '0x') return 'Transfer';
  const selector = data.slice(0, 10).toLowerCase();
  return METHODS[selector] ?? `Contract call (${selector})`;
}

/**
 * 2026-11-22 (owner): a swap has no sender and no recipient, only the active account asking a contract to trade for it, and the contract is already shown on its own Contract line. So:
 *   - a request that brings its own account rows (a send's recipient, a sponsor's roles) keeps the sender plus those rows;
 *   - a contract call that brings none (a swap) shows the one account, "ACCOUNT", and nothing more (the contract is never listed as a recipient);
 *   - a plain transfer (no call data) is still sender and recipient.
 */
function transactionAccounts(d: Details, shown: Display | undefined, hasData: boolean): Array<{ role: string; address: string }> {
  const from = String(d.from ?? '');
  if (shown?.accounts) return [{ role: 'SENDER', address: from }, ...shown.accounts];
  if (hasData) return [{ role: 'ACCOUNT', address: from }];
  return [{ role: 'SENDER', address: from }, ...(d.to ? [{ role: 'RECIPIENT', address: d.to }] : [])];
}

export function describeApproval(info: ApprovalRequestInfo, nativeSymbol: string): ApprovalView {
  const d = (info.details ?? {}) as Details;
  if (info.kind === 'transaction') {
    const shown = d.display;
    const hasData = !!d.data && d.data !== '0x';
    const tokenList = (shown?.tokens ?? []) as Array<{ label?: string; symbol?: string; name?: string; address?: string; logoURL?: string; detail?: string }>;
    const pick = (prefix: string): ApproveEntry | undefined => {
      const t = tokenList.find((x) => String(x.label ?? '').startsWith(prefix));
      return t?.address ? { address: t.address, symbol: t.symbol, name: t.name, logoURL: t.logoURL } : undefined;
    };
    // 2026-12-18 (owner: the deploy approval shows owner, account, icon, the new token, address, method and gas): a transaction with call data and no `to` CREATES a contract; the screen predicts its address from the sender's nonce
    const creates = !d.to && hasData;
    const contractAddress = shown?.contractAddress ?? (hasData ? d.to : undefined);
    const approve: ApproveView | undefined =
      shown && tokenList.length && contractAddress
        ? { from: String(d.from ?? ''), method: shown.swapStep && shown.contractSymbol ? `${shown.contractSymbol} (${shown.method ?? methodName(d.data)})` : methodLabel(shown.method ?? methodName(d.data), shown.contractSymbol, pick('Sell')?.address, shown.swapMethod), contract: { address: contractAddress, symbol: shown.contractSymbol, name: shown.contractName }, sendToken: pick('Sell'), receiveToken: pick('Receive'), estimateOut: quotedOut(tokenList) }
        : undefined;
    return {
      // a request that brings its own text shows that; the plain summary is the fallback
      title: shown?.title ?? (creates ? 'Deploy Contract' : 'Transaction Request'),
      message: shown?.message ?? info.summary,
      accounts: creates && !shown?.accounts ? [{ role: 'OWNER', address: String(d.from ?? '') }] : transactionAccounts(d, shown, hasData),
      tokens: shown?.tokens?.length ? shown.tokens : undefined,
      amounts: shown?.amounts,
      pills: shown?.pills,
      amount: shown?.amount ?? (d.value !== undefined && !hasData ? { label: 'Amount', value: `${formatEther(BigInt(d.value))} ${nativeSymbol}` } : undefined),
      chainId: d.chainId,
      contractAddress,
      method: shown?.method ?? shown?.label ?? (creates ? 'Contract Deployment' : hasData ? METHODS[String(d.data).slice(0, 10).toLowerCase()] : undefined),
      approve,
    };
  }
  const signShown = info.kind === 'sign' ? d.display : undefined;
  return {
    title: signShown?.title ?? (info.kind === 'sign' ? 'Signature Request' : 'Approval Request'),
    message: signShown?.message ? `${signShown.message}\n\n${info.summary}` : d.message ? `${info.summary}\n\n${d.message}` : info.summary,
    accounts: d.address ? [{ role: 'SIGNER', address: d.address }] : undefined,
    chainId: d.chainId,
  };
}
