// File: node_source/spCoinPanels/packages/@sponsorcoin/spcoin-panels/src/NetworkSelectDropDown.tsx
// Portable placeholder for the network-selector pill WalletHeader's own
// leftSlot carries in the real app (components/views/MeritWalletComponent.tsx
// — WALLET_NETWORK_HEADER's actual content IS WalletHeader with this pill
// as leftSlot, not a separate row; see extensionPlan.txt/handoff notes).
// Same reasoning as WalletAccountHeader.tsx: the real
// components/views/Buttons/Connect/NetworkSelectDropDown.tsx reads wagmi's
// useAccount/useChainId, ExchangeContext's useAppChainId, a real network
// list, and opens a real NETWORK_PANEL — none of which exist yet in a
// consumer with no wallet/chain connection at all. Inert placeholder.
//
// 2026-09-16, on request ("the AccountSelectDropDown should be like the
// NetworkSelectDropDown in the grey header bar") — while fixing that,
// found THIS file was itself stale: it hand-rolled its own pill (a
// translucent-white rgba(255,255,255,0.14) rounded box) from before the
// real app's own 2026-09-15 change ("use that bgColor in all dropDown
// Addresses... this should be the default for all selectDropDowns
// everywhere") dropped that exact translucent/frosted look app-wide in
// favor of one solid `bg-[#243056]` ADDR_COMP pill — see the real
// components/views/Buttons/Connect/NetworkSelectDropDown.tsx's own
// matching 2026-09-15 comment. Rewritten to delegate to this package's
// own AssetSelectDropDown (same component the real trigger-mode file
// already uses) instead of duplicating a now-outdated look by hand —
// gets the solid pill, a real copy button, and the same chevron
// behavior for free, and can't drift out of sync with it again the same
// way.

'use client';

import React from 'react';
import { AssetSelectDropDown, ASSET_SELECT_DISPLAY } from '@sponsorcoin/spcoin-panels';

export interface NetworkSelectDropDownProps {
  /** Rendered in the icon slot — omit for no icon (the honest default:
   *  there's no real network to show a logo for yet). */
  icon?: React.ReactNode;
  /** Defaults to "Not Connected" — the real component's own default label
   *  for this exact state (disconnected, showConnect true). */
  label?: string;
  /** Omit for an inert pill with nothing to open yet. */
  onSelectClick?: () => void;
  // 2026-09-16, on request ("the network png in the WALLET_NETWORK_HEADER
  // does not [open network details]... above is the working account panel
  // selected from WALLET_ACCOUNT_HEADER") — same icon-vs-row split
  // WalletAccountHeader.tsx's own onIconClick already has (added same
  // session): the icon opens a details view, the rest of the pill still
  // opens the picker via onSelectClick above. AssetSelectDropDown already
  // supports this split, this file just never exposed it — the exact same
  // gap WalletAccountHeader had before its own fix.
  onIconClick?: () => void;
  /** 2026-11-24 (owner): a right click / press and hold on the image (it opens NETWORK_PANEL by default); a host that must know about it passes this instead. */
  onIconContextMenu?: () => void;
  /** Called after the image opened NETWORK_PANEL (the shared default). */
  onIconOpened?: () => void;
  /** Flips the chevron to point up while the panel this opens is already
   *  showing — same chevronUp convention the real trigger-mode file uses.
   *  Defaults false (closed). */
  chevronUp?: boolean;
  /** 2026-11-03 (owner request): the chain's symbol, name and id. With an id the pill reads like the account pill: "$symbol | $name" over the id (31337), instead of the name alone in the pill. */
  symbol?: string;
  name?: string;
  id?: string | number;
  /** 2026-11-30 (owner: the Settings pane's Network row is this dropdown): the element id of this pill (the header's is the default; a second one on the page names its own). */
  rootId?: string;
  /** Only the chevron opens the list; the address (here the chain id, which has nothing to expand) does not. Default false: the whole pill opens it, as in the header. */
  restrictRowClickToChevron?: boolean;
  /** The icon is as tall as the text beside it (see AssetSelectDropDown's iconFitsText). Default false. */
  iconFitsText?: boolean;
  /** 2026-12-14 (owner: it works like AccountSelectDropDown): a left click on the image opens the network's own panel (NETWORK_PANEL, Network Details) and does NOT fall through to the row (the network list; only the chevron / the pill opens that). Default false, as AccountSelectDropDown's. */
  iconReturnsToRow?: boolean;
}

export default function NetworkSelectDropDown({
  icon,
  label = 'Not Connected',
  onSelectClick,
  onIconClick,
  onIconContextMenu,
  onIconOpened,
  chevronUp = false,
  symbol,
  name,
  id,
  rootId = 'WALLET_NETWORK_HEADER',
  restrictRowClickToChevron = false,
  iconFitsText = false,
  iconReturnsToRow = false,
}: NetworkSelectDropDownProps) {
  const twoLines = id !== undefined && id !== '';
  return (
    <AssetSelectDropDown
      rootId={rootId}
      hasEntity
      icon={icon}
      // Fed into the address slot (not symbol/name), same as the real
      // trigger-mode file — renders inside the solid pill together with
      // the icon, copy button, and chevron.
      address={twoLines ? String(id) : label}
      symbol={twoLines ? symbol || 'N/A' : undefined}
      name={twoLines ? name || label : undefined}
      copyLabel="Copy network"
      showDisplay={
        ASSET_SELECT_DISPLAY.ICON |
        (twoLines ? ASSET_SELECT_DISPLAY.SYMBOL | ASSET_SELECT_DISPLAY.NAME : 0) |
        ASSET_SELECT_DISPLAY.ADDRESS |
        // the two-line pill has no copy button (nobody copies a chain id): its centre is then the pill itself, so a click anywhere on it opens the network list (a click on a copy icon at the centre only copied)
        (twoLines ? 0 : ASSET_SELECT_DISPLAY.COPY) |
        (chevronUp ? ASSET_SELECT_DISPLAY.CHEVRON_UP : ASSET_SELECT_DISPLAY.CHEVRON_DN) |
        ASSET_SELECT_DISPLAY.ADDR_COMP
      }
      onRowClick={onSelectClick}
      // 2026-09-16, on live report ("the select dropdown ... is so
      // different, why?") — root cause: the "address" slot here holds the
      // trigger LABEL (e.g. "HardHat"), not a real address to truncate.
      // AssetSelectDropDown's own address span always calls
      // e.stopPropagation() on click (see its handleAddressClick) — with
      // no onAddressClick and no addrPrePostSize (canToggleAddress false),
      // that click became a genuine no-op instead of falling through to
      // onRowClick, so clicking the label text (the majority of this
      // pill's visible area) silently did nothing. Passing the same
      // handler here — there's nothing real to toggle in this slot, so
      // clicking it should just open the picker like the rest of the pill.
      onAddressClick={restrictRowClickToChevron ? undefined : onSelectClick}
      restrictRowClickToChevron={restrictRowClickToChevron}
      iconFitsText={iconFitsText}
      iconReturnsToRow={iconReturnsToRow}
      onIconClick={onIconClick ? () => onIconClick() : undefined}
      onIconContextMenu={onIconContextMenu ? () => onIconContextMenu() : undefined}
      assetKind="network"
      onIconOpened={onIconOpened}
      assetId={twoLines ? id : undefined}
    />
  );
}
