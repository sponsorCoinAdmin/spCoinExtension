// File: src/panels/WalletSelectDropDown.tsx
//
// 2026-12-15 (owner): the wallet header's pill is its own panel, WALLET_SELECT_DROP_DOWN (it replaces ACCOUNT_SELECT_DROP_DOWN under WALLET_ACCOUNT_HEADER).
// It draws the same pill as ActiveAccountSelectDropDown. The avatar (left or right click) opens SPONSOR_PANEL. The chevron keeps the host's own onSelectClick, which
// opens/closes LOCAL_ACCOUNT_WALLET_LIST (the chevron is the only part of the pill that runs onSelectClick). (ACCOUNT_SELECT_DROP_DOWN is the one that opens ACCOUNT_PANEL.)
import React from 'react';
import { addPageMapping } from '@sponsorcoin/spcoin-common/panels';
import { usePanelTree } from '@sponsorcoin/spcoin-exchange-engine';
import ActiveAccountSelectDropDown, { type ActiveAccountSelectDropDownProps } from './ActiveAccountSelectDropDown';

addPageMapping('WALLET_SELECT_DROP_DOWN', { parent: 'WALLET_ACCOUNT_HEADER', defaultVisible: true });

export default function WalletSelectDropDown(props: ActiveAccountSelectDropDownProps) {
  const { openPanel } = usePanelTree();
  const openSponsor = () => openPanel('SPONSOR_PANEL', 'WalletSelectDropDown:open');
  return (
    <ActiveAccountSelectDropDown
      {...props}
      onIconClick={openSponsor}
      onIconContextMenu={openSponsor}
      onIconOpened={undefined}
    />
  );
}
