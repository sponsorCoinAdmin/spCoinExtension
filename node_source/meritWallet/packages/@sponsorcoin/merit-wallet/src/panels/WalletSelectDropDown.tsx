// File: src/panels/WalletSelectDropDown.tsx
//
// 2026-12-15 (owner): the wallet header's pill is its own panel, WALLET_SELECT_DROP_DOWN (it replaces ACCOUNT_SELECT_DROP_DOWN under WALLET_ACCOUNT_HEADER).
// It draws the same pill as ActiveAccountSelectDropDown. The avatar (left or right click) opens SPONSOR_PANEL. The chevron keeps the host's own onSelectClick, which
// opens/closes ACCOUNT_WALLET_LIST (the chevron is the only part of the pill that runs onSelectClick). (ACCOUNT_SELECT_DROP_DOWN is the one that opens ACCOUNT_PANEL.)
import React from 'react';
import { addPageMapping, setEntryData } from '@sponsorcoin/spcoin-common/panels';
import { usePanelTree, engineTrace } from '@sponsorcoin/spcoin-exchange-engine';
import ActiveAccountSelectDropDown, { type ActiveAccountSelectDropDownProps } from './ActiveAccountSelectDropDown';

addPageMapping('WALLET_SELECT_DROP_DOWN', { parent: 'WALLET_ACCOUNT_HEADER', defaultVisible: true });

export default function WalletSelectDropDown(props: ActiveAccountSelectDropDownProps) {
  const { openPanel } = usePanelTree();
  // 2026-12-24 (owner: the header's picture opened another account, the one last picked in a list): the pill's own account is handed to the panel it opens, so the shared 'picked account' left over from an earlier list click can never replace it
  const openSponsor = (address?: string) => {
    const own = String(address || props.address || '').trim();
    engineTrace('headerPicture:open', { fromPill: address ?? '(none)', propsAddress: props.address ?? '(none)', opens: own || '(nothing)' });
    // 2026-12-31 (owner): opened from the header, the screen is titled "Wallet Account"
    setEntryData('SPONSOR_PANEL', { ...(own ? { address: own } : {}), walletAccount: true });
    openPanel('SPONSOR_PANEL', 'WalletSelectDropDown:open');
  };
  return (
    <ActiveAccountSelectDropDown
      {...props}
      onIconClick={(address) => openSponsor(address)}
      onIconContextMenu={(address) => openSponsor(address)}
      onIconOpened={undefined}
    />
  );
}
