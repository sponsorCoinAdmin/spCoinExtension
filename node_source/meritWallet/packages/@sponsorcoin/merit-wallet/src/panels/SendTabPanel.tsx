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


import React from 'react';
import { PANEL_GAP, panelBoxStyle } from '@sponsorcoin/spcoin-common/styles';
import { addPageMapping } from '@sponsorcoin/spcoin-common/panels';
import { TradeAmountRow, PanelGate, SendButton, amountGate, usePanelSizeScale, usePinchPanelSize } from '@sponsorcoin/spcoin-panels';





addPageMapping('RECIPIENT_SELECT_PANEL', { parent: 'SEND_PANEL', defaultVisible: true });
addPageMapping('SEND_SELECT_RECIPIENT_DROP_DOWN', { parent: 'RECIPIENT_SELECT_PANEL', defaultVisible: true });

export interface SendTabPanelProps {
  sendTokenSymbol?: string;
  sendTokenAddress?: string;
  sendTokenIcon?: React.ReactNode;
  recipientSymbol?: string;
  recipientAddress?: string;
  recipientIcon?: React.ReactNode;
  /** the type of the picture the recipient pill shows: what a click on it opens */
  recipientPickedRole?: 'sponsor' | 'recipient' | 'agent';
  /** 2026-09-22 — the "You Send" row's real, editable amount. Omit onAmountChange to leave it inert (today's original look). */
  sendAmount?: string;
  onSendAmountChange?: (value: string) => void;
  onSubmit?: () => void;
  submitLabel?: string;
  /** True while a real send is in flight (the button says Sending… and cannot be clicked). */
  submitBusy?: boolean;
  /** What the shared Send button (spcoin-panels' SendButton) needs: the token's decimals, the sender's balance in base units (undefined while unknown), whether a recipient is picked, and the symbol. */
  sendDecimals?: number;
  sendBalanceRaw?: bigint;
  sendHasRecipient?: boolean;
  sendSymbol?: string;
  /** 2026-10-03 — "You Send" balance line (was hardcoded "Balance: 0"). The caller resolves it. */
  balanceText?: string;
  /** 2026-10-27 (owner report) — the "You Send" row's balance hover title,
   *  kept separate from `balanceText` (see TradeAmountRow's own doc
   *  comment for the full reasoning). */
  balanceTitle?: string;
  /** The Recipient row's balance line (the recipient's balance of the token being sent). */
  recipientBalanceText?: string;
  /** Same split as balanceTitle, for the Recipient row. */
  recipientBalanceTitle?: string;
  /** A real spinner next to the balance line while its read has not resolved (TradeAmountRow's balanceLoading). */
  balanceLoading?: boolean;
  recipientBalanceLoading?: boolean;
  /** 2026-09-15, on request ("the Token/Account/NetworkSelectListDropdown
   *  chevrons [need] to be linked to the required panels") — same shape as
   *  ExchangeTradingPair.tsx's own onSellTokenClick/onBuyTokenClick, just
   *  named for what these two rows actually are here (a token pill and a
   *  recipient-account pill, not a sell/buy pair). Threaded straight
   *  through to TradeAmountRow's existing onTokenPillClick — that prop
   *  already existed and was already wired to each row's own pill onClick;
   *  it just had no caller supplying a handler until now. */
  onSendTokenClick?: (e: React.SyntheticEvent) => void;
  onRecipientClick?: (e: React.SyntheticEvent) => void;
}

export default function SendTabPanel({
  sendTokenSymbol,
  sendTokenAddress,
  sendTokenIcon,
  recipientSymbol,
  recipientAddress,
  recipientIcon,
  recipientPickedRole,
  sendAmount,
  onSendAmountChange,
  onSubmit,
  submitBusy = false,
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
  balanceText = 'Balance: —',
  balanceTitle,
  recipientBalanceText,
  recipientBalanceTitle,
  balanceLoading,
  recipientBalanceLoading,
  sendDecimals = 18,
  sendBalanceRaw,
  sendHasRecipient = false,
  sendSymbol = '',
  onSendTokenClick,
  onRecipientClick,
}: SendTabPanelProps) {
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
    <div ref={pinchPanelSize.ref} style={panelBoxStyle.stackScaled(PANEL_GAP, panelSize, pinchPanelSize.style)}>
      {/* 2026-10-03 — gated on the same panel-tree flags as the web app's Send tab
          (SEND_SELECT_PANEL around the amount row, SEND_BUTTON around the submit
          button), so a flag toggle changes both apps the same way. */}
      <PanelGate panel={'SEND_SELECT_PANEL'}>
      <TradeAmountRow
        label="You Send"
        tokenIcon={sendTokenIcon}
        tokenSymbol={sendTokenSymbol}
        tokenAddress={sendTokenAddress}
        balanceText={balanceText}
        balanceTitle={balanceTitle}
        balanceLoading={balanceLoading}
        listOwnerId="send"
        onTokenPillClick={onSendTokenClick}
        amount={sendAmount}
        onAmountChange={onSendAmountChange}
        amountDisabled={sendGate.disabled || submitBusy}
        amountTitle={sendGate.title}
      />
      </PanelGate>
      <PanelGate panel={'RECIPIENT_SELECT_PANEL'}>
      <TradeAmountRow label="Recipient" assetKind="recipient" tokenPanelId={'SEND_SELECT_RECIPIENT_DROP_DOWN'} amountTitle={amountGate({ side: 'recipient', hasRecipient: !!recipientAddress }).title} listOwnerId="sendRecipient" emptyPillLabel="Select Recipient" balanceText={recipientBalanceText} balanceTitle={recipientBalanceTitle} balanceLoading={recipientBalanceLoading} tokenIcon={recipientIcon} tokenSymbol={recipientSymbol} tokenAddress={recipientAddress} pickedRoleOverride={recipientPickedRole} onTokenPillClick={onRecipientClick} />
      </PanelGate>
      <PanelGate panel={'SEND_BUTTON'}>
      {/* The shared SendButton (it turns into the Connect button while no account is active). */}
      <SendButton id="SEND_BUTTON_ACTION" amount={sendAmount ?? ''} decimals={sendDecimals} balanceRaw={sendBalanceRaw} hasRecipient={sendHasRecipient} symbol={sendSymbol} isPending={submitBusy} onSend={() => onSubmit?.()} />
      </PanelGate>
    </div>
  );
}
