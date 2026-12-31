// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/sponsor/ConnectedSponsorPanel.tsx
//
// docs/re-architect_WIP/meritMigration.txt rows 15 / 20 -- the Sponsor tab, written once: spcoin-panels' SponsorPanelController with the four things the web app and the extension each used to build as React nodes (the recipient avatar, the recipient drop-down, the confirm popup and the
// recipient site link) drawn here. A host passes plain data and functions (SponsorPanelHost): the trading provider, the affiliate fee, a trace sink, how to open a recipient's site, and a hook that gives the confirm popup the host's own state (chain, router,
// the pending approval, the debug advance gate).
'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import React from 'react';
import { usePlatform } from '../platform/platform';
import { useAccountForType, useHeldRecipientType } from '@sponsorcoin/spcoin-exchange-engine';
import { AccountAvatarWithOpen, AccountSelectDropDownHosted, SponsorPanelController } from '@sponsorcoin/spcoin-panels';
import { recipientAvatarStyle } from '@sponsorcoin/spcoin-common/styles';
import { ConfirmPopup, noConfirmHost } from '../trade/tradeHost';
// 2026-12-25 (owner: "You are Sponsoring" takes the same account and type as the Sponsor Recipient dropdown, so the tiger shows, not Anonymous): the avatar reads the account by address, as a recipient, exactly as the dropdown does
function SponsoringAvatar({ account }) {
    const type = useHeldRecipientType(account);
    const shown = useAccountForType(account?.address, type, account) ?? account;
    return _jsx(AccountAvatarWithOpen, { account: shown, mode: 'RECIPIENT_ACCOUNT', size: "SM", style: recipientAvatarStyle }); // 2026-12-26: 22 px slot, the small file the lists already hold
}
export default function ConnectedSponsorPanel({ host }) {
    const useConfirmHost = host?.useConfirmHost ?? noConfirmHost;
    const platform = usePlatform();
    const slots = React.useMemo(() => ({
        renderRecipientAvatar: (account) => _jsx(SponsoringAvatar, { account: account }),
        onRecipientSiteClick: (href) => {
            if (host?.onRecipientSiteClick)
                host.onRecipientSiteClick(href);
            else
                platform.openUrl(href);
        },
        confirmPopup: (popupProps) => _jsx(ConfirmPopup, { popupProps: popupProps, useConfirmHost: useConfirmHost }),
        recipientDropDown: (collapseKey) => (
        // 2026-12-25 (owner): the Sponsor Recipient is the account select dropdown, its default type recipient (an account panel choice can change it)
        _jsx(AccountSelectDropDownHosted, { panelGateId: 'STAKED_RECIPIENT_SELECT_DROP_DOWN', collapseKey: collapseKey, defaultType: 'recipient', heldFrom: 'recipientAccount', validateAs: 'RECIPIENT', label: "Select Recipient", showSymbol: true, showName: true })),
    }), 
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [host?.onRecipientSiteClick, useConfirmHost, platform]);
    return _jsx(SponsorPanelController, { slots: slots, apiProvider: host?.apiProvider, trace: host?.trace });
}
