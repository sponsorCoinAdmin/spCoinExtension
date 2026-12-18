// File: src/approval/TransactionApprovalScreen.tsx
//
// 2026-11-22 (owner: "we need uniformity in processing"): the ONE approval screen every Merit wallet draws for a queued request, so a swap, a send or a spending approval looks and reads the same in the browser wallet, the stand-alone
// wallet and the extension (and the web app). A host hands it the request it is holding (the same ApprovalRequestInfo shape the vault's queue uses) and what to do on Approve / Reject; it works out the text (describeApproval), asks the
// chain for a gas estimate, and draws TransactionConfirmPanel (a swap or approval with its token pills and gas lines, a plain send, a signature, a connect).
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { createPublicClient, formatEther, formatUnits, getContractAddress, http } from 'viem';
import { TransactionConfirmPanel, AssetSelectDropDown, ASSET_SELECT_DISPLAY, TokenLogo } from '@sponsorcoin/spcoin-panels';
import { fitImageStyle, crossSiteBannerStyle, crossSiteTitleStyle } from '@sponsorcoin/spcoin-common/styles';
import { getNetworkConfiguration } from '@sponsorcoin/spcoin-feeds/networks';
import { loadAccountRecord, useExchangeContext } from '@sponsorcoin/spcoin-exchange-engine';
import { ensureAbsoluteAssetURL } from '../account/form/formHelpers';
import { describeApproval } from './transactionApproval';
const clients = new Map();
const clientFor = (rpcUrl) => {
    let client = clients.get(rpcUrl);
    if (!client) {
        client = createPublicClient({ transport: http(rpcUrl) });
        clients.set(rpcUrl, client);
    }
    return client;
};
/** An estimate from the chain for the request on screen, kept by id so a stale answer never shows under the next request. No estimate (the node cannot say, or the call would revert until an approval lands) shows no gas lines. */
function useGasEstimate(info, rpcUrl, nativeSymbol) {
    const [estimate, setEstimate] = useState(undefined);
    useEffect(() => {
        if (info.kind !== 'transaction' || !rpcUrl)
            return undefined;
        const d = (info.details ?? {});
        // a contract creation has no `to` but carries the init code in `data`; the node can still estimate it
        if (!d.from || (!d.to && !(d.data && d.data !== '0x')))
            return undefined;
        let alive = true;
        const client = clientFor(rpcUrl);
        void Promise.all([
            client.estimateGas({ account: d.from, to: d.to, data: d.data, value: d.value !== undefined ? BigInt(d.value) : undefined }),
            client.getGasPrice().catch(() => undefined),
        ])
            .then(([gas, price]) => {
            if (!alive)
                return;
            // the limit is in gas units; the fee is units x the node's gas price, in wei (the coin's smallest unit) and in the coin
            const fee = price !== undefined ? `${(gas * price).toString()} wei (about ${formatEther(gas * price)} ${nativeSymbol})` : undefined;
            setEstimate({ id: info.id, limit: `${gas.toLocaleString('en-US')} gas units (estimated)`, price: price !== undefined ? `${formatUnits(price, 9)} gwei` : undefined, fee });
        })
            .catch(() => undefined);
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [info.id, rpcUrl, nativeSymbol]);
    return estimate && estimate.id === info.id ? estimate : undefined;
}
/** 2026-12-18: the address a contract creation WILL get, from the sender and its next nonce (the chain's own rule), so the approval can show the new spCoin before it exists. */
function usePredictedCreateAddress(info, rpcUrl) {
    const [predicted, setPredicted] = useState(undefined);
    useEffect(() => {
        const d = (info.details ?? {});
        if (info.kind !== 'transaction' || d.to || !d.from || !d.data || d.data === '0x')
            return undefined;
        let alive = true;
        const from = d.from;
        const nonce = d.nonce !== undefined ? Promise.resolve(BigInt(d.nonce)) : rpcUrl ? clientFor(rpcUrl).getTransactionCount({ address: from, blockTag: 'pending' }).then(BigInt) : Promise.reject(new Error('no rpc'));
        nonce.then((n) => { if (alive)
            setPredicted({ id: info.id, address: getContractAddress({ from, nonce: n }) }); }).catch(() => undefined);
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [info.id, rpcUrl]);
    return predicted && predicted.id === info.id ? predicted.address : undefined;
}
/** The account rows with each account's own icon (its saved record), looked up by address; rows the request already gave a logo for keep it. */
function useAccountsWithLogos(accounts) {
    const [found, setFound] = useState({});
    const key = (accounts ?? []).map((a) => a.address).join(',');
    useEffect(() => {
        let alive = true;
        for (const a of accounts ?? []) {
            if (!a.address)
                continue;
            void loadAccountRecord(a.address).then((rec) => {
                const r = (rec ?? {});
                const url = typeof r.logoURL === 'string' && r.logoURL ? ensureAbsoluteAssetURL(r.logoURL) : undefined;
                if (alive)
                    setFound((prev) => ({ ...prev, [a.address.toLowerCase()]: { logoURL: url, name: typeof r.name === 'string' ? r.name : undefined, symbol: typeof r.symbol === 'string' ? r.symbol : undefined } }));
            }).catch(() => undefined);
        }
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);
    return accounts?.map((a) => { const f = found[a.address.toLowerCase()]; return { ...a, logoURL: a.logoURL ?? f?.logoURL, name: a.name ?? f?.name, symbol: a.symbol ?? f?.symbol }; });
}
const PILL_PARTS = ASSET_SELECT_DISPLAY.ICON | ASSET_SELECT_DISPLAY.SYMBOL | ASSET_SELECT_DISPLAY.NAME | ASSET_SELECT_DISPLAY.ADDRESS | ASSET_SELECT_DISPLAY.ADDR_COMP;
/** One display-only dropdown pill, the look the wallet header uses (no click, no chevron: an approval screen only shows what is being approved). */
function ApprovalPill({ rootId, icon, address, symbol, name, copy, parts = PILL_PARTS }) {
    return (_jsx(AssetSelectDropDown, { rootId: rootId, hasEntity: true, icon: icon, address: address, symbol: symbol, name: name, copyLabel: "Copy Address", showDisplay: parts | (copy ? ASSET_SELECT_DISPLAY.COPY : 0) }));
}
const imageIcon = (src) => (src ? _jsx("img", { src: src, alt: "", style: fitImageStyle }) : undefined);
// 2026-12-11 (owner: make the cross-site warning obvious): a request that publishes to another site carries "CORS operation / To site: / From site:" lines in its text. They are lifted out of the plain message and drawn as a banner the person cannot miss.
const CROSS_SITE = /\n*CORS operation\s*\nTo site: ([^\n]+)\nFrom site: ([^\n]+)/;
function CrossSiteBanner({ to, from }) {
    return (_jsxs("div", { role: "alert", "data-testid": "CROSS_SITE_WARNING", style: crossSiteBannerStyle, children: [_jsx("div", { style: crossSiteTitleStyle, children: '\u26A0 CORS operation: this request goes to another site' }), _jsxs("div", { children: [_jsx("b", { children: "To site:" }), " ", to] }), _jsxs("div", { children: [_jsx("b", { children: "From site:" }), " ", from] })] }));
}
export default function TransactionApprovalScreen({ info, nativeSymbol, rpcUrl, busy = false, onApprove, onReject }) {
    const described = describeApproval(info, nativeSymbol);
    const crossSite = CROSS_SITE.exec(described.message);
    const view = crossSite ? { ...described, message: described.message.replace(CROSS_SITE, '') } : described;
    const gas = useGasEstimate(info, rpcUrl, nativeSymbol);
    const creates = info.kind === 'transaction' && !info.details?.to && view.method === 'Contract Deployment';
    const createdAddress = usePredictedCreateAddress(info, rpcUrl);
    // the request's own account rows and the stake's account pills, each with its icon / name from the saved account record (one lookup for all of them)
    const accountPills = (view.pills ?? []).filter((p) => p.kind === 'account');
    const looked = useAccountsWithLogos([
        ...(view.accounts ?? []),
        ...accountPills.map((p) => ({ role: p.label, address: p.address, symbol: p.symbol, name: p.name, logoURL: p.logoURL })),
    ]);
    const accounts = looked?.slice(0, view.accounts?.length ?? 0);
    const lookedPills = looked?.slice(view.accounts?.length ?? 0);
    const { exchangeContext } = useExchangeContext();
    const spCoinAddress = exchangeContext?.apiCoreSyncedMembers?.activeTokens?.activeSpCoinAddress?.address;
    const contractIsSpCoin = creates || !!view.contractAddress && ((!!spCoinAddress && view.contractAddress.toLowerCase() === String(spCoinAddress).toLowerCase()) || /^claimOnChain/.test(view.method ?? ''));
    const chainId = typeof view.chainId === 'number' ? view.chainId : undefined;
    const cfg = chainId !== undefined ? getNetworkConfiguration(chainId) : undefined;
    const first = accounts?.[0];
    const tokenCall = view.method === 'ERC20 Approve' || view.method === 'ERC20 Transfer';
    const contractParts = (contractIsSpCoin ? ASSET_SELECT_DISPLAY.ICON | ASSET_SELECT_DISPLAY.SYMBOL | ASSET_SELECT_DISPLAY.NAME : tokenCall ? ASSET_SELECT_DISPLAY.ICON : 0) | ASSET_SELECT_DISPLAY.ADDRESS | ASSET_SELECT_DISPLAY.ADDR_COMP;
    const networkSlot = chainId !== undefined ? _jsx(ApprovalPill, { rootId: "APPROVAL_NETWORK", icon: imageIcon(cfg?.logoURL ? ensureAbsoluteAssetURL(cfg.logoURL) : undefined), address: String(chainId), symbol: cfg?.symbol || 'N/A', name: cfg?.name || 'Network' }) : undefined;
    const shownContract = view.contractAddress ?? (creates ? createdAddress : undefined);
    const contractSlot = shownContract && chainId !== undefined
        ? _jsx(ApprovalPill, { rootId: "APPROVAL_CONTRACT", icon: contractIsSpCoin || tokenCall ? _jsx(TokenLogo, { address: shownContract, chainId: chainId, className: "", style: fitImageStyle }) : undefined, address: shownContract, symbol: contractIsSpCoin ? 'spCoin' : undefined, name: contractIsSpCoin ? 'Sponsor Coin' : undefined, copy: true, parts: contractParts })
        : undefined;
    const accountSlot = first?.address ? _jsx(ApprovalPill, { rootId: "APPROVAL_ACCOUNT", icon: imageIcon(first.logoURL), address: first.address, symbol: first.symbol, name: first.name, copy: true }) : undefined;
    const pillRows = view.pills?.map((p) => {
        const account = p.kind === 'account' ? lookedPills?.find((a) => a.address.toLowerCase() === p.address.toLowerCase()) : undefined;
        const icon = p.kind === 'token' && chainId !== undefined ? _jsx(TokenLogo, { address: p.address, chainId: chainId, className: "", style: fitImageStyle }) : imageIcon(account?.logoURL ?? p.logoURL);
        return { label: p.label, value: p.value, node: _jsx(ApprovalPill, { rootId: "APPROVAL_PILL", icon: icon, address: p.address, symbol: account?.symbol ?? p.symbol, name: account?.name ?? p.name, copy: true }) };
    });
    // a swap (or the spending approval before it) names its tokens: the same layout as every other approval (Account, Network, Contract, Method), then the Send and Receive token pills and the gas estimate
    const swap = view.approve;
    const swapIcon = (e) => _jsx(TokenLogo, { logoURL: e.logoURL, symbol: e.symbol, name: e.name, address: e.address, chainId: chainId, className: "", style: fitImageStyle });
    const swapPill = (rootId, e) => _jsx(ApprovalPill, { rootId: rootId, icon: swapIcon(e), address: e.address, symbol: e.symbol, name: e.name, copy: true });
    const swapRows = swap
        ? [
            swap.sendToken ? { label: 'Send Token:', value: view.amount?.value, node: swapPill('APPROVAL_SEND', swap.sendToken) } : undefined,
            swap.receiveToken ? { label: 'Receive Token:', value: swap.estimateOut, node: swapPill('APPROVAL_RECEIVE', swap.receiveToken) } : undefined,
        ].filter((r) => !!r)
        : undefined;
    const gasRows = (swap || creates) && gas ? [{ label: 'Gas Limit:', value: gas.limit }, ...(gas.price ? [{ label: 'Gas Price:', value: gas.price }] : []), ...(gas.fee ? [{ label: 'Gas Fee:', value: gas.fee }] : [])] : undefined;
    return (_jsxs(_Fragment, { children: [crossSite ? _jsx(CrossSiteBanner, { to: crossSite[1], from: crossSite[2] }) : null, _jsx(TransactionConfirmPanel, { title: view.title, message: swap || (view.method && view.message === view.method) ? undefined : view.message, method: swap ? swap.method : view.method, methodLabel: swap ? (swap.method.startsWith('ERC20 Approve') ? 'Approve Method:' : 'Method:') : view.method === 'ERC20 Approve' ? 'Approve Method:' : 'Method:', accounts: accounts, tokens: swap ? undefined : view.tokens, amount: swap ? undefined : view.amount, amounts: view.amounts, chainId: view.chainId, contractAddress: view.contractAddress, networkSlot: networkSlot, pillRows: swapRows ?? pillRows, rows: gasRows, contractSlot: swap ? _jsx(ApprovalPill, { rootId: "APPROVAL_CONTRACT", icon: swapIcon(swap.contract), address: swap.contract.address, symbol: swap.contract.symbol, name: swap.contract.name, copy: true }) : contractSlot, accountSlot: accountSlot, busy: busy, embedded: true, onApprove: onApprove, onReject: onReject })] }));
}
