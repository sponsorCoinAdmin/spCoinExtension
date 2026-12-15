import { jsx as _jsx } from "react/jsx-runtime";
import { addPageMapping } from '@sponsorcoin/spcoin-common/panels';
import { usePanelTree } from '@sponsorcoin/spcoin-exchange-engine';
import ActiveAccountSelectDropDown from './ActiveAccountSelectDropDown';
addPageMapping('WALLET_SELECT_DROP_DOWN', { parent: 'WALLET_ACCOUNT_HEADER', defaultVisible: true });
export default function WalletSelectDropDown(props) {
    const { openPanel } = usePanelTree();
    const openSponsor = () => openPanel('SPONSOR_PANEL', 'WalletSelectDropDown:open');
    return (_jsx(ActiveAccountSelectDropDown, { ...props, onIconClick: openSponsor, onIconContextMenu: openSponsor, onIconOpened: undefined }));
}
