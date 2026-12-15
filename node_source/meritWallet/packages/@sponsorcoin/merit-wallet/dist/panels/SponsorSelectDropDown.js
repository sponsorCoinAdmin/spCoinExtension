import { jsx as _jsx } from "react/jsx-runtime";
import { addPageMapping } from '@sponsorcoin/spcoin-common/panels';
import { usePanelTree } from '@sponsorcoin/spcoin-exchange-engine';
import ActiveAccountSelectDropDown from './ActiveAccountSelectDropDown';
addPageMapping('SPONSOR_SELECT_DROP_DOWN', { parent: 'WALLET_ACCOUNT_HEADER', defaultVisible: true });
export default function SponsorSelectDropDown(props) {
    const { openPanel } = usePanelTree();
    const openSponsor = () => openPanel('SPONSOR_PANEL', 'SponsorSelectDropDown:open');
    return (_jsx(ActiveAccountSelectDropDown, { ...props, onSelectClick: openSponsor, onIconClick: openSponsor, onIconContextMenu: openSponsor, onIconOpened: undefined }));
}
