// File: node_source/spCoinPanels/packages/@sponsorcoin/spcoin-panels/src/SendTabPanel.tsx
// SEND_PANEL (2026-09-12) — real, portable shell. The real app's own version
// (components/views/RadioOverlayPanels/SendPanel.tsx -> SendComponent.tsx)
// reads a live sell-token contract/balance, a real recipient account, and posts
// a real ERC20 transfer; that ExchangeContext-bound logic stays in the caller.
// The extension IS a standalone consumer and now drives this shell for real:
// its MeritWallet.tsx renders this SendTabPanel with a live onSubmit wired to
// sendNativeMerit (native + ERC20, with `decimals` threaded from the token-list
// row through onSendSubmit per 2026-09-23 Stage 39) behind the always-explicit
// signAndSendMeritTransaction confirmation screen. So the shell is no longer
// inert — its submit path performs real, signed sends.
// Named SendTabPanel, not SendPanel, to avoid a same-named-different-shape
// export clash with the web app's own full SendPanel wrapper. Shell, not
// logic, per the original split decision — behavior is supplied by the caller
// via onSubmit/onRecipientClick/onSendTokenClick/onSendAmountChange.
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { PANEL_GAP, panelBoxStyle } from '@sponsorcoin/spcoin-common/styles';
import { addPageMapping } from '@sponsorcoin/spcoin-common/panels';
import { TradeAmountRow, PanelGate, SendButton, amountGate, usePanelSizeScale, usePinchPanelSize } from '@sponsorcoin/spcoin-panels';
addPageMapping('RECIPIENT_SELECT_PANEL', { parent: 'SEND_PANEL', defaultVisible: true });
addPageMapping('SEND_SELECT_RECIPIENT_DROP_DOWN', { parent: 'RECIPIENT_SELECT_PANEL', defaultVisible: true });
export default function SendTabPanel({ sendTokenSymbol, sendTokenAddress, sendTokenIcon, recipientSymbol, recipientAddress, recipientIcon, recipientPickedRole, sendAmount, onSendAmountChange, onSubmit, submitBusy = false, 
// 2026-10-27 (owner report) — "Balance: 0" as the default read live as a
// real, confirmed zero while the real balance was still loading/not yet
// supplied. 2026-10-28 (owner report, "wherever '...' is replace it with
// this spinner") — MeritWallet.tsx (this prop's only real caller) computes
// its balances via useFetchedBalance, which drops the `loading` flag
// useFetchedBalanceState already tracks internally (unlike the web app's
// useWalletTokenBalance, which keeps it) — exposing it through to a real
// spinner here means widening that extension-side hook's return shape
// first, out of scope for tonight's web-app sweep. Static "—" instead of
// "…" at least stops claiming motion this prop can't actually show yet.
balanceText = 'Balance: —', balanceTitle, recipientBalanceText, recipientBalanceTitle, balanceLoading, recipientBalanceLoading, sendDecimals = 18, sendBalanceRaw, sendHasRecipient = false, sendSymbol = '', onSendTokenClick, onRecipientClick, }) {
    const sendGate = amountGate({ side: 'sell', hasToken: !!sendTokenAddress });
    // 2026-11-26 (owner: Panel Size): the Send tab follows the Panel Size slider, and a two-finger pinch on it changes it
    const panelSize = usePanelSizeScale();
    const pinchPanelSize = usePinchPanelSize();
    return (
    // 2026-09-14, on request ("spacing between SEND_SELECT_PANEL,
    // SEND_ADDRESS_HEADER_BAR and SEND_BUTTON... not the case in the swap
    // panel") — gap:8/padding:12 here were the same kind of invented,
    // never-tied-to-anything-real values TradingStationPanel.tsx's own
    // header comment already called out and fixed for that file. The real
    // app's SendComponent.tsx container is `gap-1` (4px, no explicit
    // padding of its own) — same TSP_TW.gap constant TradingStationPanel.tsx
    // matches.
    //
    // 2026-09-22 — `padding: 8` removed entirely (was itself still an
    // invented value, just matched to TradingStationPanel.tsx's OLD number
    // instead of a real one — this file's own comment above already says
    // the real SendComponent.tsx container has "no explicit padding of its
    // own"). No extension-only styling rule — see
    // docs/npmPanelDisplayIssue.md and docs/design/spcoinPackagesDesign.txt.
    //
    // 2026-09-22 — `gap` now reads PANEL_GAP from
    // @sponsorcoin/spcoin-common/styles instead of a hardcoded `4` — see
    // that file's own header comment; one shared source instead of a
    // separately hardcoded `4` in this file/TradingStationPanel.tsx/
    // SponsorshipPanel.tsx.
    _jsxs("div", { ref: pinchPanelSize.ref, style: panelBoxStyle.stackScaled(PANEL_GAP, panelSize, pinchPanelSize.style), children: [_jsx(PanelGate, { panel: 'SEND_SELECT_PANEL', children: _jsx(TradeAmountRow, { label: "You Send", tokenIcon: sendTokenIcon, tokenSymbol: sendTokenSymbol, tokenAddress: sendTokenAddress, balanceText: balanceText, balanceTitle: balanceTitle, balanceLoading: balanceLoading, listOwnerId: "send", onTokenPillClick: onSendTokenClick, amount: sendAmount, onAmountChange: onSendAmountChange, amountDisabled: sendGate.disabled || submitBusy, amountTitle: sendGate.title }) }), _jsx(PanelGate, { panel: 'RECIPIENT_SELECT_PANEL', children: _jsx(TradeAmountRow, { label: "Recipient", assetKind: "recipient", tokenPanelId: 'SEND_SELECT_RECIPIENT_DROP_DOWN', amountTitle: amountGate({ side: 'recipient', hasRecipient: !!recipientAddress }).title, listOwnerId: "sendRecipient", emptyPillLabel: "Select Recipient", balanceText: recipientBalanceText, balanceTitle: recipientBalanceTitle, balanceLoading: recipientBalanceLoading, tokenIcon: recipientIcon, tokenSymbol: recipientSymbol, tokenAddress: recipientAddress, pickedRoleOverride: recipientPickedRole, onTokenPillClick: onRecipientClick }) }), _jsx(PanelGate, { panel: 'SEND_BUTTON', children: _jsx(SendButton, { id: "SEND_BUTTON_ACTION", amount: sendAmount ?? '', decimals: sendDecimals, balanceRaw: sendBalanceRaw, hasRecipient: sendHasRecipient, symbol: sendSymbol, isPending: submitBusy, onSend: () => onSubmit?.() }) })] }));
}
