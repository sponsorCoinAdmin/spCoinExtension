import React from 'react';
export interface NetworkSelectDropDownProps {
    /** Rendered in the icon slot — omit for no icon (the honest default:
     *  there's no real network to show a logo for yet). */
    icon?: React.ReactNode;
    /** Defaults to "Not Connected" — the real component's own default label
     *  for this exact state (disconnected, showConnect true). */
    label?: string;
    /** Omit for an inert pill with nothing to open yet. */
    onSelectClick?: () => void;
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
export default function NetworkSelectDropDown({ icon, label, onSelectClick, onIconClick, onIconContextMenu, onIconOpened, chevronUp, symbol, name, id, rootId, restrictRowClickToChevron, iconFitsText, iconReturnsToRow, }: NetworkSelectDropDownProps): React.JSX.Element;
