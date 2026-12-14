import React from 'react';
import type { spCoinAccount } from '@sponsorcoin/spcoin-common/context';
import { type PanelName } from '@sponsorcoin/spcoin-common/panels';
export interface ConnectedAgentSelectDropDownProps {
    panelGateId?: PanelName | null;
    label?: string;
    addrPrePostSize?: number;
    /** Host-specific avatar for a selected agent (the web app's opens the account panel on click). Default: the package's plain AccountAvatar. */
    renderAccountAvatar?: (account: spCoinAccount) => React.ReactNode;
}
export default function ConnectedAgentSelectDropDown({ panelGateId, label, addrPrePostSize, renderAccountAvatar, }: ConnectedAgentSelectDropDownProps): React.JSX.Element;
