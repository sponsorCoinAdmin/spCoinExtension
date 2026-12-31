import { jsx as _jsx } from "react/jsx-runtime";
import { addPageMapping, setEntryData } from '@sponsorcoin/spcoin-common/panels';
import { usePanelTree, engineTrace } from '@sponsorcoin/spcoin-exchange-engine';
import ActiveAccountSelectDropDown from './ActiveAccountSelectDropDown';
addPageMapping('WALLET_SELECT_DROP_DOWN', { parent: 'WALLET_ACCOUNT_HEADER', defaultVisible: true });
export default function WalletSelectDropDown(props) {
    const { openPanel } = usePanelTree();
    // 2026-12-24 (owner: the header's picture opened another account, the one last picked in a list): the pill's own account is handed to the panel it opens, so the shared 'picked account' left over from an earlier list click can never replace it
    const openSponsor = (address) => {
        const own = String(address || props.address || '').trim();
        engineTrace('headerPicture:open', { fromPill: address ?? '(none)', propsAddress: props.address ?? '(none)', opens: own || '(nothing)' });
        // 2026-12-31 (owner): opened from the header, the screen is titled "Wallet Account"
        setEntryData('SPONSOR_PANEL', { ...(own ? { address: own } : {}), walletAccount: true });
        openPanel('SPONSOR_PANEL', 'WalletSelectDropDown:open');
    };
    return (_jsx(ActiveAccountSelectDropDown, { ...props, onIconClick: (address) => openSponsor(address), onIconContextMenu: (address) => openSponsor(address), onIconOpened: undefined }));
}
