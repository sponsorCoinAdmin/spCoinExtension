// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/account/DetailScreenLayout.tsx
//
// 2026-11-09 (owner: "a base component to extend, to ensure uniformity"): the ONE layout of every detail screen that has a logo and a table: Account, Agent, Sponsor, Recipient (AccountDetailScreen) and Token and
// Network (MetaDetailScreen). It owns what they share, so a spacing or sizing change is made here once:
//   - the stacked body (ACTIVE_ACCOUNT_BODY: the same gap, the same -mb-[10px] edge);
//   - two independent blocks, each with its own panel flag: the logo block and the meta block (<NAME>_LOGO, <NAME>_META_DATA);
//   - the scalable image (AccountAvatarPanel: same limits, same sizing boundary, the same 18px reserve) and the rounded button box under it, with the meta toggle;
//   - the bottom padding that keeps the buttons whole when the meta block is hidden (the logo block is then the last one) and the body is the active account's, which is pulled up 10px at its edge.
// A screen supplies only what differs: the avatar's own props (the image, the upload button or none, the words of the toggle) and the meta block's content.
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { accountScreenStyle, mergeStyles, metaTableScaleStyle } from '@sponsorcoin/spcoin-common/styles';
import { addPageMapping } from '@sponsorcoin/spcoin-common/panels';
import { usePanelVisible, useSetPanelVisible } from '@sponsorcoin/spcoin-exchange-engine';
import { useMetaTableScale, usePinchMetaTable } from '@sponsorcoin/spcoin-panels';
import DetailImageBlock from './DetailImageBlock';
import { RefreshBranch } from '../refresh/refreshReact';
// 2026-12-14 (name-keyed panel system): this component's panels register themselves once, at module level. The meta carries each panel's rules (parent, tab, overlay, stack).
addPageMapping('AFFILIATE_FEE', { parent: 'TRADING_STATION_PANEL' });
addPageMapping('EXCHANGE_TRADING_PAIR', { parent: 'TRADING_STATION_PANEL', defaultVisible: true });
addPageMapping('TRADING_STATION_PANEL', { parent: 'WALLET_RADIO_PANELS', defaultVisible: true, tabOrder: 0, overlay: true, stackComponent: true, radioGroup: 'MAIN_RADIO_OVERLAY_PANELS', radioFallback: true, entry: true });
addPageMapping('WALLET_CONFIG_PANEL', { parent: 'WALLET_RADIO_PANELS', tabOrder: 4, overlay: true, stackComponent: true, radioGroup: 'MAIN_RADIO_OVERLAY_PANELS', entry: true });
addPageMapping('WALLET_RADIO_PANELS', { parent: 'MERIT_WALLET', defaultVisible: true });
addPageMapping('SEND_PANEL', { parent: 'WALLET_RADIO_PANELS', tabOrder: 1, overlay: true, stackComponent: true, radioGroup: 'MAIN_RADIO_OVERLAY_PANELS', entry: true });
addPageMapping('SEND_SELECT_PANEL', { parent: 'SEND_PANEL', defaultVisible: true });
addPageMapping('SEND_ADDRESS_HEADER_BAR', { parent: 'SEND_PANEL', defaultVisible: true });
addPageMapping('SEND_BUTTON', { parent: 'SEND_PANEL', defaultVisible: true });
addPageMapping('ACTIVE_ACCOUNT_ADDRESS_EXPANDED', { parent: 'SEND_ADDRESS_HEADER_BAR', defaultVisible: true });
/** 2026-11-09 (owner): the space (px) kept clear around the image inside its box when a screen does not set its own: 20 above, 5 below, 20 left and right. */
/** 2026-11-24 (owner rule 1, changed from 2px to 0px; sides 20px to 2px): the box holds the picture edge to edge, top and bottom, with 2px at each side, on every detail screen. */
export const DEFAULT_IMAGE_BUFFER = { t: 0, b: 0, l: 2, r: 2 };
export default function DetailScreenLayout({ logoFlag, metaFlag, logoId, metaId, avatar, table, screenId, onSubmit, activeBody = true, resizeKey = '', belowImage, tightGap, metaOpen, toggleTrace, tBuffer, bBuffer, rBuffer, lBuffer }) {
    const menuTabHeaderOpen = usePanelVisible('MENU_TAB_HEADER_BAR');
    const activeAccountHeaderOpen = usePanelVisible('WALLET_RADIO_PANELS');
    const logoVisible = usePanelVisible(logoFlag);
    const metaFlagOn = usePanelVisible(metaFlag);
    const metaVisible = metaOpen ?? metaFlagOn;
    // 2026-11-24 (owner): the Meta Table Size slider zooms the meta table of every detail screen, here, the one place they share
    const metaTableScale = useMetaTableScale();
    // 2026-11-24 (owner): a two-finger pinch on the meta table changes the Meta Table Size
    const pinch = usePinchMetaTable();
    // the radio row under the picture pinches the same Meta Table Size as the table (its own listener: one hook serves one element)
    const pinchRow = usePinchMetaTable();
    const setPanelVisible = useSetPanelVisible();
    const resizeSignal = [menuTabHeaderOpen, activeAccountHeaderOpen, resizeKey, metaTableScale].join(':');
    // 2026-11-09 (owner: no unnecessary wrappers): screen -> body -> block -> picture box -> picture. The screen is the <form> itself when it submits; the body is the shared stacked column; the logo block is DetailImageBlock.
    const body = (_jsxs("div", { id: "ACTIVE_ACCOUNT_BODY", style: accountScreenStyle.body(activeBody, !!tightGap), children: [logoVisible ? (_jsx(DetailImageBlock, { id: logoId, last: !metaVisible && activeBody, ...avatar, compactStyle: metaTableScaleStyle.apply(metaTableScale), imageBuffer: { t: tBuffer ?? DEFAULT_IMAGE_BUFFER.t, b: bBuffer ?? DEFAULT_IMAGE_BUFFER.b, r: rBuffer ?? DEFAULT_IMAGE_BUFFER.r, l: lBuffer ?? DEFAULT_IMAGE_BUFFER.l }, toggleOn: metaVisible, onToggle: () => setPanelVisible(metaFlag, !metaVisible, toggleTrace), sectionBottomBuffer: activeBody ? 2 : 2, resizeSignal: resizeSignal })) : null, metaVisible && belowImage ? _jsx("div", { ref: pinchRow.ref, style: mergeStyles({ width: '100%' }, metaTableScaleStyle.apply(metaTableScale, pinchRow.style)), children: belowImage }) : null, metaVisible ? (_jsx("div", { id: metaId, ref: pinch.ref, style: mergeStyles(accountScreenStyle.metaBlock, metaTableScaleStyle.apply(metaTableScale, pinch.style)), children: table })) : null] }));
    // the screen is a branch of the refresh tree (named by its logo block: ACCOUNT_LOGO -> ACCOUNT_PANEL); the image and any table inside it are its children
    return (_jsx(RefreshBranch, { id: logoId.replace(/_LOGO$/, '_PANEL'), children: onSubmit ? (_jsx("form", { id: screenId, onSubmit: onSubmit, style: accountScreenStyle.screen, children: body })) : (_jsx("div", { id: screenId, style: accountScreenStyle.screen, children: body })) }));
}
