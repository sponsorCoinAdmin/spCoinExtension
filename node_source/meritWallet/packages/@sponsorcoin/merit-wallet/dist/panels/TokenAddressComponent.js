// File: node_source/spCoinPanels/packages/@sponsorcoin/spcoin-panels/src/TokenAddressComponent.tsx
//
// 2026-09-22, real migration (opaque-slot split) — promoted from the web
// app's real components/views/Headers/TokenAddressComponent.tsx. Its real
// couplings were: useSellTokenContract/useBuyTokenContract/useNativeToken
// (live ExchangeContext token data — useNativeToken specifically does a
// real async API fetch keyed off the live chain id, not just a data read)
// and TokenLogo (a local component with its OWN always-on ExchangeContext-
// bound click-to-preview behavior, confirmed by reading it directly — no
// prop disables that, so it can't be ported as-is either). Neither is
// portable, so both stay local: `token` becomes a plain resolved-data
// prop (address/symbol/name/blockchainName, already-derived strings, not
// live handles) and `icon` becomes a slot the caller fills with the real
// `<TokenLogo>`, same shape TokenSelectDropDown's own portable/local split
// already established. usePanelVisible/the chevron's open/close mechanics
// stay here, genuinely portable — this component calls them directly
// (self-gating, same pattern as SwapArrowButton/ConfigSlippagePanel
// earlier this session) — only `onSelectClick` itself (what a chevron
// click actually opens) is a caller-supplied callback, since that's the
// one piece requiring the real openActiveListPanel/onCommit/peerAddress
// wiring TokenSelectDropDown's own web-app wrapper already owns.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { tokenAddressStyle, WALLET_CLASS } from '@sponsorcoin/spcoin-common/styles';
import { useState } from 'react';
import { useCopyFeedback } from '../platform/useCopyFeedback';
import { Copy, Check, ChevronDown } from 'lucide-react';
import { addPageMapping } from '@sponsorcoin/spcoin-common/panels';
import { usePanelVisible } from '@sponsorcoin/spcoin-exchange-engine';
// 2026-12-14 (name-keyed panel system): this component's panels register themselves once, at module level. The meta carries each panel's rules (parent, tab, overlay, stack).
addPageMapping('TOKEN_ADDRESS_COMPONENT', {});
addPageMapping('ACTIVE_LIST_PANEL', { parent: 'ASSET_SELECT_LIST_PANEL' });
addPageMapping('NETWORK_LIST', { parent: 'ACTIVE_LIST_PANEL', radioGroup: 'ACTIVE_LIST_PANEL_MODES', entryOf: 'NETWORK_SELECT_LIST_PANEL' });
export default function TokenAddressComponent({ panelId = 'TOKEN_ADDRESS_COMPONENT', address, symbol, name, blockchainName, icon, onSelectClick, }) {
    const visible = usePanelVisible(panelId);
    const tokenListVisible = usePanelVisible('ACTIVE_LIST_PANEL');
    const { copied, copy } = useCopyFeedback();
    const [headerVisible, setHeaderVisible] = useState(false);
    if (!visible)
        return null;
    const handleCopy = (e) => {
        e.stopPropagation();
        if (!address)
            return;
        copy(address);
    };
    return (_jsxs(_Fragment, { children: [headerVisible && (_jsxs("div", { style: tokenAddressStyle.header, children: [_jsx("span", { style: tokenAddressStyle.headerTitle, children: blockchainName ? `${blockchainName} Network` : 'Network' }), (symbol || name) && (_jsxs("span", { style: tokenAddressStyle.headerSub, children: [symbol, name ? `: ${name}` : ''] }))] })), _jsxs("div", { style: tokenAddressStyle.row, children: [_jsx("div", { style: tokenAddressStyle.iconBox, children: icon }), _jsxs("div", { style: tokenAddressStyle.pill, children: [_jsx("span", { style: tokenAddressStyle.address, title: headerVisible ? 'Hide token info' : 'Show token info', onClick: () => setHeaderVisible((v) => !v), children: address || '—' }), _jsx("button", { type: "button", onClick: onSelectClick, className: WALLET_CLASS.hoverBg, style: tokenAddressStyle.selectButton, "aria-label": tokenListVisible ? 'Close token list' : 'Select token', children: _jsx(ChevronDown, { style: tokenAddressStyle.chevron(tokenListVisible) }) })] }), _jsx("button", { type: "button", onClick: handleCopy, disabled: !address, className: WALLET_CLASS.hoverBg, style: tokenAddressStyle.copyButton(!address), "aria-label": "Copy token contract address", title: "Copy token contract address", children: copied
                            ? _jsx(Check, { style: tokenAddressStyle.copied })
                            : _jsx(Copy, { style: tokenAddressStyle.copy }) })] })] }));
}
