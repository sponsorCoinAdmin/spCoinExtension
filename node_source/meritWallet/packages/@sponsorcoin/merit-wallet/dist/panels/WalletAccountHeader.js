// File: node_source/spCoinPanels/packages/@sponsorcoin/spcoin-panels/src/WalletAccountHeader.tsx
// Portable shell for WALLET_ACCOUNT_HEADER (2026-09-12, reworked
// 2026-09-22). The real app version (components/views/Headers/
// PanelSubTitle.tsx) renders AccountSelectDropDown (a real account +
// avatar + panel-tree-driven picker, with its own collapseKey/hydration
// behavior) and RoleTableComponent (a LIVE server fetch against on-chain
// account-role data via /api/spCoin/run-script). Neither has anything
// real to show in a consumer with no account/chain connection at all
// (the extension, today).
//
// 2026-09-22, on direct request ("we are sharing WALLET_NETWORK_HEADER
// through NPM... let's do the exact same change for WALLET_ACCOUNT_HEADER
// so we can be sure they are the same") — this used to be a rigid,
// props-driven placeholder (icon/address/symbol/name/roles booleans in,
// AssetSelectDropDown + a hand-rolled role table out), which is exactly
// why its own padding silently drifted from PanelSubTitle.tsx's real
// 16px (this file had 10px until caught live, see WalletHeader.tsx's own
// matching comment on the exact same bug). Reworked to the SAME "opaque
// slot" pattern WalletHeader.tsx's own leftSlot already uses: this file
// now owns only the outer flex/padding/background shell — real content
// (the account pill, the role badges) is injected by the caller as plain
// ReactNode children, so there's nothing left for either app to
// duplicate or drift out of sync on except this one file. The old
// props-driven rendering (icon/address/symbol/name/roles/onIconClick/
// onRoleClick/chevronUp) still works exactly as before as the DEFAULT
// when pillSlot/roleSlot are omitted — MeritWallet.tsx (this package,
// the extension's real consumer) keeps using it unchanged; only
// PanelSubTitle.tsx (the web app) was moved onto the new slots, passing
// its own real AccountSelectDropDown/RoleTableComponent straight through.
//
// Inline styles, not Tailwind classes (same reasoning as WalletHeader.tsx
// — a component library shouldn't require every consumer to run a
// Tailwind pipeline just to render correctly).
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { accountHeaderStyle, mergeStyle } from '@sponsorcoin/spcoin-common/styles';
import { useState } from 'react';
import { addPageMapping, SP_COIN_DISPLAY } from '@sponsorcoin/spcoin-common/panels';
import { PanelGate, usePinchDisplay } from '@sponsorcoin/spcoin-panels';
import ActiveAccountSelectDropDown from './ActiveAccountSelectDropDown';
// 2026-12-14 (name-keyed panel system): this component's panels register themselves once, at module level. The meta carries each panel's rules (parent, tab, overlay, stack).
addPageMapping('WALLET_ACCOUNT_HEADER', { parent: 'MERIT_WALLET', defaultVisible: true });
addPageMapping('ACCOUNT_ROLE_COMPONENT', { parent: 'WALLET_ACCOUNT_HEADER', defaultVisible: true });
const DEFAULT_ROLES = { isSponsor: false, isRecipient: false, isAgent: false };
function RoleCell({ label, active, title, onClick, borderRight, }) {
    const [hovered, setHovered] = useState(false);
    return (_jsx("td", { title: title, onClick: onClick, onMouseEnter: () => onClick && setHovered(true), onMouseLeave: () => setHovered(false), style: accountHeaderStyle.roleCell({ borderRight, active, hovered, clickable: !!onClick }), children: _jsx("span", { style: accountHeaderStyle.roleLabel, children: label }) }));
}
/** This package's own inert default pill — used only when the caller
 *  doesn't pass pillSlot (e.g. the extension, via MeritWallet.tsx, which
 *  still calls this with the old icon/address/symbol/... props). */
function DefaultAccountPill(props) {
    // 2026-11-01: ActiveAccountSelectDropDown replaces AccountSelectDropDown here and decides its own chevron from the panel tree.
    return _jsx(ActiveAccountSelectDropDown, { ...props });
}
/** This package's own inert default role table — same "used only when the
 *  caller doesn't pass roleSlot" reasoning as DefaultAccountPill above. */
function DefaultRoleTable({ roles = DEFAULT_ROLES, onRoleClick, activeOnly = true, }) {
    const cells = [
        { show: roles.isSponsor, node: (last) => _jsx(RoleCell, { label: "S", active: roles.isSponsor, title: roles.isSponsor ? 'Sponsor Account — click to open Rewards' : 'Not a Sponsor Account', onClick: roles.isSponsor && onRoleClick ? () => onRoleClick('sponsor') : undefined, borderRight: !last }, "S") },
        { show: roles.isRecipient, node: (last) => _jsx(RoleCell, { label: "R", active: roles.isRecipient, title: roles.isRecipient ? 'Recipient Account — click to open Rewards' : 'Not a Recipient Account', onClick: roles.isRecipient && onRoleClick ? () => onRoleClick('recipient') : undefined, borderRight: !last }, "R") },
        { show: roles.isAgent, node: (last) => _jsx(RoleCell, { label: "A", active: roles.isAgent, title: roles.isAgent ? 'Agent Account — click to open Rewards' : 'Not an Agent Account', onClick: roles.isAgent && onRoleClick ? () => onRoleClick('agent') : undefined, borderRight: !last }, "A") },
    ];
    const shown = activeOnly ? cells.filter((c) => c.show) : cells;
    if (shown.length === 0)
        return null;
    return (_jsx("div", { style: accountHeaderStyle.roleBox, children: _jsx("table", { style: accountHeaderStyle.roleTable, children: _jsx("tbody", { children: _jsx("tr", { children: shown.map((c, i) => c.node(i === shown.length - 1)) }) }) }) }));
}
export default function WalletAccountHeader({ pillSlot, roleSlot, icon, address, symbol, name, placeholderLabel, roles, activeOnly, onSelectClick, onIconClick, onActivate, onIconContextMenu, onIconOpened, onRoleClick, walletName, }) {
    const resolvedPill = pillSlot ?? (_jsx(DefaultAccountPill, { icon: icon, address: address, symbol: symbol, name: name, placeholderLabel: placeholderLabel, onSelectClick: onSelectClick, onIconClick: onIconClick, onActivate: onActivate, onIconContextMenu: onIconContextMenu, onIconOpened: onIconOpened }));
    // roleSlot === null is an explicit "render nothing" — distinct from
    // undefined ("caller didn't pass one, use the default").
    const resolvedRole = roleSlot === null ? null : roleSlot ?? _jsx(DefaultRoleTable, { roles: roles, onRoleClick: onRoleClick, activeOnly: activeOnly });
    // 2026-11-24 (owner): a two-finger pinch on this bar changes the Display Size
    const pinch = usePinchDisplay();
    return (_jsxs("div", { ref: pinch.ref, title: walletName ? `Signs with ${walletName}` : undefined, style: mergeStyle(accountHeaderStyle.row, pinch.style), children: [_jsx("div", { style: accountHeaderStyle.pill, children: _jsx(PanelGate, { panel: SP_COIN_DISPLAY.ACCOUNT_SELECT_DROP_DOWN, children: resolvedPill }) }), resolvedRole && (_jsx("div", { style: accountHeaderStyle.role, children: _jsx(PanelGate, { panel: SP_COIN_DISPLAY.ACCOUNT_ROLE_COMPONENT, children: resolvedRole }) }))] }));
}
