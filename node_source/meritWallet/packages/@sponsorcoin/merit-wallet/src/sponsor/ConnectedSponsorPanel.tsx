// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/sponsor/ConnectedSponsorPanel.tsx
//
// docs/re-architect_WIP/meritMigration.txt rows 15 / 20 -- the Sponsor tab, written once: spcoin-panels' SponsorPanelController with the four things the web app and the extension each used to build as React nodes (the recipient avatar, the recipient drop-down, the confirm popup and the
// recipient site link) drawn here. A host passes plain data and functions (SponsorPanelHost): the trading provider, the affiliate fee, a trace sink, how to open a recipient's site, and a hook that gives the confirm popup the host's own state (chain, router,
// the pending approval, the debug advance gate).
'use client';


import React from 'react';
import { usePlatform } from '../platform/platform';
import { useAccountForType, useHeldRecipientType } from '@sponsorcoin/spcoin-exchange-engine';
import type { spCoinAccount } from '@sponsorcoin/spcoin-common/context';
import { AccountAvatarWithOpen, AccountSelectDropDownHosted, SponsorPanelController, type SponsorPanelSlots } from '@sponsorcoin/spcoin-panels';
import { recipientAvatarStyle } from '@sponsorcoin/spcoin-common/styles';
import { ConfirmPopup, noConfirmHost, type StakeConfirmHostState, type TradeHost } from '../trade/tradeHost';

/** The Sponsor tab's host: the same data and functions the Swap tab uses (TradeHost). */
export type SponsorPanelHost = TradeHost;
export type { StakeConfirmHostState };

// 2026-12-25 (owner: "You are Sponsoring" takes the same account and type as the Sponsor Recipient dropdown, so the tiger shows, not Anonymous): the avatar reads the account by address, as a recipient, exactly as the dropdown does
function SponsoringAvatar({ account }: { account: spCoinAccount }) {
  const type = useHeldRecipientType(account);
  const shown = useAccountForType(account?.address, type, account) ?? account;
  return <AccountAvatarWithOpen account={shown} mode={'RECIPIENT_ACCOUNT'} size="SM" style={recipientAvatarStyle} />; // 2026-12-26: 22 px slot, the small file the lists already hold
}

export default function ConnectedSponsorPanel({ host }: { host?: SponsorPanelHost }) {
  const useConfirmHost = host?.useConfirmHost ?? noConfirmHost;
  const platform = usePlatform();
  const slots = React.useMemo<SponsorPanelSlots>(
    () => ({
      renderRecipientAvatar: (account) => <SponsoringAvatar account={account} />,
      onRecipientSiteClick: (href) => {
        if (host?.onRecipientSiteClick) host.onRecipientSiteClick(href);
        else platform.openUrl(href);
      },
      confirmPopup: (popupProps) => <ConfirmPopup popupProps={popupProps} useConfirmHost={useConfirmHost} />,
      recipientDropDown: (collapseKey) => (
        // 2026-12-25 (owner): the Sponsor Recipient is the account select dropdown, its default type recipient (an account panel choice can change it)
        <AccountSelectDropDownHosted
          panelGateId={'STAKED_RECIPIENT_SELECT_DROP_DOWN'}
          collapseKey={collapseKey}
          defaultType={'recipient'}
          heldFrom={'recipientAccount'}
          validateAs={'RECIPIENT'}
          label="Select Recipient"
          showSymbol
          showName
        />
      ),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [host?.onRecipientSiteClick, useConfirmHost, platform],
  );
  return <SponsorPanelController slots={slots} apiProvider={host?.apiProvider} trace={host?.trace} />;
}
