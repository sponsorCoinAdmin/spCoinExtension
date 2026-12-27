// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/TokenSlotPanels.tsx
//
// 2026-10-08 (docs/meritWalletNpmDesignToDo.txt, row 7 / S2b-4b) -- the five token detail panels (Buy, Sell, Buy-Swap, Sell-Swap, Send),
// moved from the web app's components/views/RadioOverlayPanels/{TokenBuyPanel,TokenSellPanel,TokenBuySwapPanel,TokenSellSwapPanel,
// TokenSendPanel}/index.tsx plus TokenSlotDetailPanel.tsx and TokenContractDetailPanel.tsx (all five panels were the only users of those two
// shared bodies). The logic and markup are the web app's, unchanged. What changed is where the inputs come from, so the panels run in any
// host that has an exchange context: the chain id and every token come from the engine's useExchangeContext (the same fields the web
// hooks read), and the record load goes through the host's WalletDataProvider instead of the web app's tokenStore. The web app's
// debug trace calls were dropped on the move (same convention as every earlier move into a package).
'use client';

import type { PanelName } from '@sponsorcoin/spcoin-common/panels';
import { useEffect, useState } from 'react';
import { useCopyFeedback } from './platform/useCopyFeedback';
import type { TokenContract } from '@sponsorcoin/spcoin-common/context';
import { useBuyTokenContract, useExchangeContext, usePanelVisible, defaultStaticImage, getTokenLogoURL } from '@sponsorcoin/spcoin-exchange-engine';
import { getTokenMetaData } from '@sponsorcoin/spcoin-panels';
import MetaDetailScreen from './account/MetaDetailScreen';
import { useWalletData } from './walletData';
import { loadTokenRecordFromFeed } from './tokenRecordFromFeed';
import { tokenRowPartStyle, tokenRowStyle, mergeStyles, WALLET_CLASS } from '@sponsorcoin/spcoin-common/styles';

export function CopyBtn({ text }: { text: string }) {
  const { copy } = useCopyFeedback();
  return (
    <button
      type="button"
      title="Copy to clipboard"
      onClick={() => copy(text)}
      className={WALLET_CLASS.hoverWhite} style={tokenRowPartStyle.copy}
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="17.6" height="17.6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
      </svg>
    </button>
  );
}

/** The rows of a token's detail table: the record's fields, addresses and urls with a copy button. */
export function tokenDetailRows(contract: TokenContract) {
  return getTokenMetaData(contract).map((f) => {
    if (!f.value) return { label: f.label, value: 'N/A' };

    if (f.kind === 'address') {
      return {
        label: f.label,
        value: (
          <span style={tokenRowPartStyle.cell}>
            <span style={mergeStyles(tokenRowPartStyle.address, tokenRowStyle.text)}>{f.value}</span>
            <CopyBtn text={f.value} />
          </span>
        ),
      };
    }

    if (f.kind === 'url') {
      return {
        label: f.label,
        value: (
          <span style={tokenRowPartStyle.cell}>
            <a href={f.value} target="_blank" rel="noopener noreferrer"
              className={WALLET_CLASS.link} style={tokenRowPartStyle.link}>
              {f.value}
            </a>
            <CopyBtn text={f.value} />
          </span>
        ),
      };
    }

    return { label: f.label, value: f.value };
  });
}

interface TokenContractDetailPanelProps {
  containerId: string;
  panelVisible: boolean;
  metaFlag: PanelName;
  logoFlag: PanelName;
  tokenContract: TokenContract | undefined;
  emptyTitle: string;
  emptySubtitle?: string;
}

/** Shared body of the fixed-source token detail panels: self-heal a token that arrived without name / symbol / logo, then show its record. */
function TokenContractDetailPanel({
  containerId,
  panelVisible,
  metaFlag,
  logoFlag,
  tokenContract,
  emptyTitle,
  emptySubtitle = 'Select a token to view its details.',
}: TokenContractDetailPanelProps) {
  const [hydratedRecord, setHydratedRecord] = useState<TokenContract | undefined>(undefined);
  const { exchangeContext } = useExchangeContext();
  // 2026-12-10 (owner): a host with no loader of its own (the stand-alone wallet) falls back to the token feed, so a bare record is filled in the same way everywhere
  const { loadTokenRecord: hostLoadTokenRecord } = useWalletData();
  const loadTokenRecord = hostLoadTokenRecord ?? loadTokenRecordFromFeed;
  const appChainId = exchangeContext?.apiCoreSyncedMembers?.network?.appChainId ?? 0;
  const needsHydration =
    !!tokenContract?.address && (!tokenContract.name || !tokenContract.symbol || !tokenContract.logoURL);

  useEffect(() => {
    if (!panelVisible || !needsHydration || !tokenContract?.address) {
      setHydratedRecord(undefined);
      return;
    }
    const chainId = tokenContract.chainId || appChainId;
    if (!chainId || !loadTokenRecord) return;

    let cancelled = false;
    void loadTokenRecord(chainId, tokenContract.address)
      .then((record) => {
        if (!cancelled) setHydratedRecord(record);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [panelVisible, needsHydration, tokenContract?.address, tokenContract?.chainId, appChainId, loadTokenRecord]);

  if (!panelVisible) return null;

  if (!tokenContract) {
    return (
      <div id={containerId}>
        <div style={mergeStyles(tokenRowPartStyle.empty, tokenRowStyle.text)}>
          <p style={tokenRowPartStyle.emptyTitle}>{emptyTitle}</p>
          <p style={tokenRowPartStyle.emptyText}>{emptySubtitle}</p>
        </div>
      </div>
    );
  }

  const displayContract: TokenContract =
    hydratedRecord && hydratedRecord.address?.toLowerCase() === tokenContract.address?.toLowerCase()
      ? { ...tokenContract, ...hydratedRecord }
      : tokenContract;

  // 2026-12-27 (owner): same as TOKEN_PANEL: a record not loaded yet still names its picture by its address, so the small file shows at once and the large one follows
  const derivedChainId = Number(displayContract.chainId || appChainId || 0);
  const logoURL = (displayContract.logoURL ?? '').toString().trim() || (displayContract.address && derivedChainId ? String(getTokenLogoURL({ address: displayContract.address, chainId: derivedChainId }) ?? '') : '');
  const name = (displayContract.name ?? '').toString().trim();

  // 2026-11-24 (owner): drawn by the same shared screen as TOKEN_PANEL, ACCOUNT_PANEL and NETWORK_PANEL (MetaDetailScreen), so every panel under ASSET_RADIO_PANELS has one look; its LOGO / META_DATA flags are the panel's own
  return (
    <MetaDetailScreen
      screenId={containerId}
      logoFlag={logoFlag}
      metaFlag={metaFlag}
      logoId={containerId.replace(/_PANEL$/, '_LOGO')}
      metaId={containerId.replace(/_PANEL$/, '_META_DATA')}
      logoSrc={logoURL || defaultStaticImage}
      logoAlt={name}
      toggleLabel="Token Meta"
      imageKind="token"
      rows={tokenDetailRows(displayContract)}
    />
  );
}

interface TokenSlotDetailPanelProps {
  panelEnum: PanelName;
  metaDataEnum: PanelName;
  logoEnum: PanelName;
  containerId: string;
  tokenContract: TokenContract | undefined;
  emptyTitle: string;
}

function TokenSlotDetailPanel({ panelEnum, metaDataEnum, logoEnum, containerId, tokenContract, emptyTitle }: TokenSlotDetailPanelProps) {
  const panelVisible = usePanelVisible(panelEnum);
  return (
    <TokenContractDetailPanel
      containerId={containerId}
      panelVisible={panelVisible}
      metaFlag={metaDataEnum}
      logoFlag={logoEnum}
      tokenContract={tokenContract}
      emptyTitle={emptyTitle}
    />
  );
}

/** Detail view for the Sponsor tab's buy token: always the active spCoin (sponsoring stakes into the currently active spCoin contract). */
export function TokenBuyPanel() {
  const { exchangeContext } = useExchangeContext();
  const tokenContract = exchangeContext?.apiCoreSyncedMembers?.activeTokens?.activeSpCoinAddress;
  return (
    <TokenSlotDetailPanel
      panelEnum={'TOKEN_BUY_PANEL'}
      metaDataEnum={'TOKEN_BUY_META_DATA'}
      logoEnum={'TOKEN_BUY_LOGO'}
      containerId="TOKEN_BUY_PANEL"
      tokenContract={tokenContract}
      emptyTitle="No buy token selected."
    />
  );
}

export function TokenSellPanel() {
  const { exchangeContext } = useExchangeContext();
  const tokenContract = exchangeContext?.apiCoreSyncedMembers?.activeTokens?.sponsorSellTokenContract ?? exchangeContext?.apiCoreSyncedMembers?.tradeData?.sellTokenContract; // 2026-11-23: the row shows tradeData's token before the tab sync has mirrored it into activeTokens
  return (
    <TokenSlotDetailPanel
      panelEnum={'TOKEN_SELL_PANEL'}
      metaDataEnum={'TOKEN_SELL_META_DATA'}
      logoEnum={'TOKEN_SELL_LOGO'}
      containerId="TOKEN_SELL_PANEL"
      tokenContract={tokenContract}
      emptyTitle="No sell token selected."
    />
  );
}

export function TokenBuySwapPanel() {
  const { exchangeContext } = useExchangeContext();
  const [buyTokenContract] = useBuyTokenContract();
  const tokenContract = exchangeContext?.apiCoreSyncedMembers?.activeTokens?.swapBuyTokenContract ?? buyTokenContract;
  return (
    <TokenSlotDetailPanel
      panelEnum={'TOKEN_BUY_SWAP_PANEL'}
      metaDataEnum={'TOKEN_BUY_SWAP_META_DATA'}
      logoEnum={'TOKEN_BUY_SWAP_LOGO'}
      containerId="TOKEN_BUY_SWAP_PANEL"
      tokenContract={tokenContract}
      emptyTitle="No buy token selected."
    />
  );
}

export function TokenSellSwapPanel() {
  const { exchangeContext } = useExchangeContext();
  const tokenContract = exchangeContext?.apiCoreSyncedMembers?.activeTokens?.swapSellTokenContract ?? exchangeContext?.apiCoreSyncedMembers?.tradeData?.sellTokenContract;
  return (
    <TokenSlotDetailPanel
      panelEnum={'TOKEN_SELL_SWAP_PANEL'}
      metaDataEnum={'TOKEN_SELL_SWAP_META_DATA'}
      logoEnum={'TOKEN_SELL_SWAP_LOGO'}
      containerId="TOKEN_SELL_SWAP_PANEL"
      tokenContract={tokenContract}
      emptyTitle="No sell token selected."
    />
  );
}

/** Read from activeTokens.sendTokenContract, the field the web app's useSendTokenContract reads. */
export function TokenSendPanel() {
  const { exchangeContext } = useExchangeContext();
  const tokenContract = exchangeContext?.apiCoreSyncedMembers?.activeTokens?.sendTokenContract;
  return (
    <TokenSlotDetailPanel
      panelEnum={'TOKEN_SEND_PANEL'}
      metaDataEnum={'TOKEN_SEND_META_DATA'}
      logoEnum={'TOKEN_SEND_LOGO'}
      containerId="TOKEN_SEND_PANEL"
      tokenContract={tokenContract}
      emptyTitle="No send token selected."
    />
  );
}
