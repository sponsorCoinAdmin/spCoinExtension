// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/TokenPanel.tsx
//
// 2026-10-08 (docs/meritWalletNpmDesignToDo.txt, table row 21) -- the preview-aware Token detail panel (TOKEN_PANEL), moved from the web app's
// components/views/RadioOverlayPanels/TokenPanel/index.tsx. Logic and markup are the web app's. It shows the token that was clicked
// (the engine's preview token, set before the panel opens), with the buy / sell token as a fallback for stale persisted state, self-heals a record that
// arrived without name / symbol / logo through the host's WalletDataProvider, clears the preview when the panel closes, and closes itself when it has
// nothing to show. Inputs that came from web-only hooks now come from the engine: the chain id from the exchange context (as TokenSlotPanels does),
// the token hooks and panel-tree hooks from @sponsorcoin/spcoin-exchange-engine. The web app's debug traces were dropped on the move.
'use client';

import { panelPartsStyle } from '@sponsorcoin/spcoin-common/styles';
import { tokenRowPartStyle, tokenRowStyle, mergeStyles } from '@sponsorcoin/spcoin-common/styles';
import React, { useEffect, useState } from 'react';
import { addPageMapping } from '@sponsorcoin/spcoin-common/panels';
import type { TokenContract } from '@sponsorcoin/spcoin-common/context';
import {
  defaultStaticImage,
  getTokenLogoURL,
  panelTreeOpenSourceStore,
  panelTreeTrace,
  useBuyTokenContract,
  useExchangeContext,
  usePanelTree,
  usePanelTreeOpenSource,
  usePanelVisible,

  usePreviewTokenSource,
  useSellTokenContract,
} from '@sponsorcoin/spcoin-exchange-engine';
import { useEntryPreviewToken } from './useEntryPreviewToken';
import MetaDetailScreen from './account/MetaDetailScreen';
import { tokenDetailRows } from './TokenSlotPanels';
import { useWalletData } from './walletData';
import { loadTokenRecordFromFeed } from './tokenRecordFromFeed';

// 2026-12-14 (name-keyed panel system): this component's panels register themselves once, at module level. The meta carries each panel's rules (parent, tab, overlay, stack).
addPageMapping('TOKEN_META_DATA', { parent: 'TOKEN_PANEL', defaultVisible: true });
addPageMapping('TOKEN_LIST', { parent: 'ACTIVE_LIST_PANEL', radioGroup: 'ACTIVE_LIST_PANEL_MODES', entryOf: 'TOKEN_SELECT_LIST_PANEL' });


/**
 * TokenPanel
 * - Single gate: TOKEN_PANEL
 * - Displays info for the currently previewed token contract (a token logo's click handler always sets a preview token before opening this panel,
 *   so preview mode is the real path; buy / sell token are a defensive fallback for stale persisted state with no preview set).
 */
export default function TokenPanel(_props: { onClose?: () => void }) {
  const vTokenPanel = usePanelVisible('TOKEN_PANEL');
  const vTokenMetaData = usePanelVisible('TOKEN_META_DATA');
  // Specifically "is TOKEN_PANEL's own nested token picker open on top of it", not the shared ASSET_SELECT_LIST_PANEL (the list container every
  // list renders through). isTopOfStack tells a stacked picker apart from a list merely left open behind this panel.
  const vTokenList = usePanelVisible('TOKEN_LIST');

  const { closePanel, isTopOfStack } = usePanelTree();
  const fromPanelTree = usePanelTreeOpenSource('TOKEN_PANEL');

  const [sellToken] = useSellTokenContract();
  const [buyToken] = useBuyTokenContract();
  const { previewToken, globalPreviewToken, setPreviewTokenContract } = useEntryPreviewToken();
  const [, setPreviewTokenSource] = usePreviewTokenSource();

  const isPreviewMode = previewToken != null;
  // A directly clicked preview is an unambiguous "show this" signal and is never blocked by a sibling list flag that may have been left stuck true.
  const tokenListCoversThisPanel = !isPreviewMode && vTokenList && !isTopOfStack('TOKEN_PANEL');
  const tokenContract: TokenContract | undefined = previewToken ?? buyToken ?? sellToken;

  // Self-heal incomplete records (e.g. the bare {address, chainId, balance} shape sellToken / buyToken can hold mid-hydration): the address is
  // known, so look the rest up instead of showing "N/A" for fields that can be resolved.
  const [hydratedRecord, setHydratedRecord] = useState<TokenContract | undefined>(undefined);
  const { exchangeContext } = useExchangeContext();
  // 2026-12-10 (owner): a host with no loader of its own (the stand-alone wallet) falls back to the token feed, so a bare record is filled in the same way everywhere
  const { loadTokenRecord: hostLoadTokenRecord } = useWalletData();
  const loadTokenRecord = hostLoadTokenRecord ?? loadTokenRecordFromFeed;
  const appChainId = exchangeContext?.apiCoreSyncedMembers?.network?.appChainId ?? 0;
  const needsHydration = !!tokenContract?.address && (!tokenContract.name || !tokenContract.symbol || !tokenContract.logoURL);

  useEffect(() => {
    if (!needsHydration || !tokenContract?.address) {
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
      .catch(() => undefined); // leave hydratedRecord unset: the "N/A" fallback already handles this
    return () => {
      cancelled = true;
    };
  }, [needsHydration, tokenContract?.address, tokenContract?.chainId, appChainId, loadTokenRecord]);

  const displayContract: TokenContract | undefined =
    hydratedRecord && hydratedRecord.address?.toLowerCase() === tokenContract?.address?.toLowerCase() ? { ...tokenContract, ...hydratedRecord } : tokenContract;

  // Clear preview state once TOKEN_PANEL closes, so a stale preview doesn't linger for the next time it opens.
  const prevVisibleRef = React.useRef<boolean>(false);
  useEffect(() => {
    const wasVisible = prevVisibleRef.current;
    prevVisibleRef.current = vTokenPanel;
    if (!wasVisible || vTokenPanel) return;
    if (globalPreviewToken) setPreviewTokenContract(undefined);
    setPreviewTokenSource(null);
  }, [vTokenPanel, globalPreviewToken, setPreviewTokenContract, setPreviewTokenSource]);

  // Auto-close when TOKEN_PANEL is open but has nothing to display (the persisted-state case: previewToken is never persisted, so after a refresh it
  // would show an empty panel forever). Skipped when opened from the debug panel tree, which is a deliberate manual force-open.
  useEffect(() => {
    if (!vTokenPanel) return;
    if (vTokenList) return;
    if (isPreviewMode) return;
    if (fromPanelTree) return;
    closePanel('TOKEN_PANEL', 'TokenPanel:noContent->autoClose');
  }, [vTokenPanel, isPreviewMode, vTokenList, fromPanelTree, closePanel]);

  // Once real content arrives the debug-tree signal has served its purpose; clear it so a later, genuinely empty stale open isn't also skipped.
  useEffect(() => {
    if (!fromPanelTree) return;
    if (isPreviewMode || vTokenList) panelTreeOpenSourceStore.mark('TOKEN_PANEL', false);
  }, [fromPanelTree, isPreviewMode, vTokenList]);

  // 2026-10-26 (diagnostic, owner report: right-clicking a token row opens
  // TOKEN_PANEL -- the title bar updates and it's correctly pushed onto the
  // displayStack, but the content area stays blank). This file had zero
  // trace instrumentation of its own ("the web app's debug traces were
  // dropped on the move," this file's own header comment), so a captured
  // log couldn't show which of the two render-gating conditions below
  // (tokenListCoversThisPanel, or no tokenContract at all) is actually
  // firing. Logged every render, right before both gates run.
  panelTreeTrace('TokenPanel:render', {
    vTokenPanel,
    vTokenMetaData,
    vTokenList,
    isTopOfStack: isTopOfStack('TOKEN_PANEL'),
    isPreviewMode,
    tokenListCoversThisPanel,
    hasPreviewToken: previewToken != null,
    hasSellToken: sellToken != null,
    hasBuyToken: buyToken != null,
    hasTokenContract: tokenContract != null,
    tokenContractAddress: tokenContract?.address ?? null,
  });

  // early return AFTER hooks
  if (!vTokenPanel || tokenListCoversThisPanel) return null;

  if (!tokenContract) {
    return (
      <div id="TOKEN_PANEL">
        <div style={mergeStyles(tokenRowPartStyle.empty, tokenRowStyle.text)}>
          <p style={tokenRowPartStyle.emptyTitle}>No token contract selected.</p>
          <p style={tokenRowPartStyle.emptyText}>Select a token to view its details.</p>
        </div>
      </div>
    );
  }

  const resolvedContract = displayContract ?? tokenContract;
  // 2026-12-27 (owner: the ETH token showed the red "?" before its large picture; it must do what the avatar does: small file from the cache at once, then the large one): a record that has not loaded yet still names its picture by its address, as an account's picture is named, so the small file shows at once and the large one follows (DetailImageBlock)
  const derivedChainId = Number(resolvedContract.chainId || appChainId || 0);
  const logoURL = (resolvedContract.logoURL ?? '').toString().trim() || (resolvedContract.address && derivedChainId ? String(getTokenLogoURL({ address: resolvedContract.address, chainId: derivedChainId }) ?? '') : '');
  const name = (resolvedContract.name ?? '').toString().trim();

  return (
    <>
      {isPreviewMode && <div id="TOKEN_META_DATA_PREVIEW" style={panelPartsStyle.hidden} aria-hidden="true" />}
      {/* 2026-11-09 (owner): drawn by the shared read-only screen, the twin of the Account Details screen (scalable image, "Token Meta" toggle, same table and spacing). TOKEN_LOGO and TOKEN_META_DATA stay two independent flags, as before. */}
      <MetaDetailScreen
        screenId="TOKEN_PANEL"
        logoFlag={'TOKEN_LOGO'}
        metaFlag={'TOKEN_META_DATA'}
        logoId="TOKEN_LOGO"
        metaId="TOKEN_META_DATA"
        logoSrc={logoURL || defaultStaticImage}
        logoAlt={name}
        toggleLabel="Token Meta"
        imageKind="token"
        rows={tokenDetailRows(resolvedContract)}
      />
    </>
  );
}
