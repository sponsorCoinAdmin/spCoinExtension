// File: src/panels/SponsorSelectDropDown.tsx
//
// 2026-12-15 (owner): the wallet header's pill is its own panel, SPONSOR_SELECT_DROP_DOWN (it replaces ACCOUNT_SELECT_DROP_DOWN under WALLET_ACCOUNT_HEADER).
// It draws the same pill as ActiveAccountSelectDropDown, but everything that opens a panel opens SPONSOR_PANEL: the pill, the avatar (left or right click).
// (ACCOUNT_SELECT_DROP_DOWN is the one that opens ACCOUNT_PANEL.) The host's own onSelectClick / onIconClick are not used here.
import React from 'react';
import { addPageMapping } from '@sponsorcoin/spcoin-common/panels';
import { usePanelTree } from '@sponsorcoin/spcoin-exchange-engine';
import ActiveAccountSelectDropDown, { type ActiveAccountSelectDropDownProps } from './ActiveAccountSelectDropDown';

addPageMapping('SPONSOR_SELECT_DROP_DOWN', { parent: 'WALLET_ACCOUNT_HEADER', defaultVisible: true });

export default function SponsorSelectDropDown(props: ActiveAccountSelectDropDownProps) {
  const { openPanel } = usePanelTree();
  const openSponsor = () => openPanel('SPONSOR_PANEL', 'SponsorSelectDropDown:open');
  return (
    <ActiveAccountSelectDropDown
      {...props}
      onSelectClick={openSponsor}
      onIconClick={openSponsor}
      onIconContextMenu={openSponsor}
      onIconOpened={undefined}
    />
  );
}
