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

import React from 'react';
import { accountScreenStyle, mergeStyles, metaTableScaleStyle } from '@sponsorcoin/spcoin-common/styles';
import { addPageMapping, type PanelName } from '@sponsorcoin/spcoin-common/panels';
import { usePanelVisible, useSetPanelVisible } from '@sponsorcoin/spcoin-exchange-engine';
import { useMetaTableScale, usePinchMetaTable } from '@sponsorcoin/spcoin-panels';
import DetailImageBlock, { type DetailAvatarProps } from './DetailImageBlock';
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


export type { DetailAvatarProps };

/** 2026-11-09 (owner): the space (px) kept clear around the image inside its box when a screen does not set its own: 20 above, 5 below, 20 left and right. */
/** 2026-11-24 (owner rule 1, changed from 2px to 0px; sides 20px to 2px): the box holds the picture edge to edge, top and bottom, with 2px at each side, on every detail screen. */
export const DEFAULT_IMAGE_BUFFER = { t: 0, b: 0, l: 2, r: 2 } as const;

export interface DetailScreenLayoutProps {
  /** The panel's own flags (ACCOUNT_LOGO / ACCOUNT_META_DATA, TOKEN_LOGO / TOKEN_META_DATA, ...). */
  logoFlag: PanelName;
  metaFlag: PanelName;
  /** The element ids of the two blocks (the panel tree and the tests find them by id). */
  logoId: string;
  metaId: string;
  avatar: DetailAvatarProps;
  /** 2026-11-09 (owner): the table, built by the screen and passed in. The base puts it in its table block (a flex column, shown when the meta flag is on); the table is a flex item of that block. */
  table: React.ReactNode;
  /** The id of the screen's outer box. */
  screenId?: string;
  /** Draw the screen as a <form> that submits here (the editable account screen); omitted: a plain box. */
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
  /** The body of the ACTIVE account is pulled to the panel's edge; the other roles' is not. */
  activeBody?: boolean;
  /** Anything that changes the room for the image (it is measured again when this changes), besides the two header flags the layout watches itself. */
  resizeKey?: string;
  /** 2026-12-08 (owner): drawn under the picture's button row and above the table, hidden with the meta block by the chevron (the Account screen's role boxes). */
  belowImage?: React.ReactNode;
  /** 2026-12-09 (owner): 2px (the button box's border and the controls' padding) between the picture's button row and the table, instead of the body's usual gap. */
  tightGap?: boolean;
  /** 2026-12-08 (owner): the screen decides whether its table is open (the Account screen starts closed; Edit Account / Close Account toggles it); omitted: the meta flag decides. */
  metaOpen?: boolean;
  /** The words the panel-tree trace shows for the toggle. */
  toggleTrace: string;
  /** Optional px kept clear between the image box's edges and the image: top, bottom, right, left. A screen that sets none gets DEFAULT_IMAGE_BUFFER (top 0, bottom 0, left 2, right 2); one that sets some gets the default for the rest. */
  tBuffer?: number;
  bBuffer?: number;
  rBuffer?: number;
  lBuffer?: number;
}

export default function DetailScreenLayout({ logoFlag, metaFlag, logoId, metaId, avatar, table, screenId, onSubmit, activeBody = true, resizeKey = '', belowImage, tightGap, metaOpen, toggleTrace, tBuffer, bBuffer, rBuffer, lBuffer }: DetailScreenLayoutProps) {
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
  const body = (
    <div id="ACTIVE_ACCOUNT_BODY" style={accountScreenStyle.body(activeBody, !!tightGap)}>
      {logoVisible ? (
        <DetailImageBlock
          id={logoId}
          last={!metaVisible && activeBody}
          {...avatar}
          compactStyle={metaTableScaleStyle.apply(metaTableScale)}
          imageBuffer={{ t: tBuffer ?? DEFAULT_IMAGE_BUFFER.t, b: bBuffer ?? DEFAULT_IMAGE_BUFFER.b, r: rBuffer ?? DEFAULT_IMAGE_BUFFER.r, l: lBuffer ?? DEFAULT_IMAGE_BUFFER.l }}
          toggleOn={metaVisible}
          onToggle={() => setPanelVisible(metaFlag, !metaVisible, toggleTrace)}
          sectionBottomBuffer={activeBody ? 2 : 2}
          resizeSignal={resizeSignal}
        />
      ) : null}
      {/* 2026-12-10 (owner: the radio buttons scroll in sync with the table, by the Meta Table Size): the row between the picture and the table is zoomed by the same percent as the table */}
      {metaVisible && belowImage ? <div ref={pinchRow.ref} style={mergeStyles({ width: '100%' }, metaTableScaleStyle.apply(metaTableScale, pinchRow.style))}>{belowImage}</div> : null}
      {metaVisible ? (
        <div id={metaId} ref={pinch.ref} style={mergeStyles(accountScreenStyle.metaBlock, metaTableScaleStyle.apply(metaTableScale, pinch.style))}>
          {table}
        </div>
      ) : null}
    </div>
  );
  // the screen is a branch of the refresh tree (named by its logo block: ACCOUNT_LOGO -> ACCOUNT_PANEL); the image and any table inside it are its children
  return (
    <RefreshBranch id={logoId.replace(/_LOGO$/, '_PANEL')}>
      {onSubmit ? (
        <form id={screenId} onSubmit={onSubmit} style={accountScreenStyle.screen}>
          {body}
        </form>
      ) : (
        <div id={screenId} style={accountScreenStyle.screen}>
          {body}
        </div>
      )}
    </RefreshBranch>
  );
}
