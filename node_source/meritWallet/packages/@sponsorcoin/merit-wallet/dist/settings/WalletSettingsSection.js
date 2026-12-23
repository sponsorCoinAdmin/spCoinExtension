import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { AccountSelectDropDown, AssetSelectDropDown, ASSET_SELECT_DISPLAY } from '@sponsorcoin/spcoin-panels';
import { fitImageStyle, walletSettingsStyle } from '@sponsorcoin/spcoin-common/styles';
import TokenSelectDropDown from '../panels/TokenSelectDropDown';
import NetworkSelectDropDown from '../panels/NetworkSelectDropDown';
import { DEFAULT_FIELDS, DEFAULT_FIELD_LABELS } from './walletDefaults';
/** What a row shows for a field's value: a token or an account as it is, a network as its own "NetworkId : n" label, the way the network list shows it. */
export function shownFor(field, view) {
    if (field === 'network') {
        const n = view.network;
        return n ? { symbol: n.symbol, name: n.name, address: `NetworkId : ${n.chainId}`, logoURL: n.logoURL } : undefined;
    }
    const e = view[field];
    return e ? { symbol: e.symbol, name: e.name, address: e.address, logoURL: e.logoURL } : undefined;
}
/** What a value with no symbol and no name is shown as. */
export const NO_SYMBOL_OR_NAME = 'NA';
const TOKEN_FIELDS = ['activeSpCoinAddress', 'swapSellTokenContract', 'swapBuyTokenContract'];
const ACCOUNT_FIELDS = ['activeAccount', 'recipientAccount', 'agentAccount'];
export default function WalletSettingsSection({ view, onOpen }) {
    return (_jsxs("div", { id: "WALLET_SETTINGS_SECTION", style: walletSettingsStyle.column, children: [_jsx("p", { style: walletSettingsStyle.note, children: "The wallet's defaults. The sell token starts as the network's native token and the buy token as its active spCoin; the others are empty until you set them. Press one to pick." }), DEFAULT_FIELDS.map((field) => {
                // 2026-11-30 (owner): a value with neither a symbol nor a name reads "NA | NA" (an empty row has no value, so nothing to fill)
                const raw = shownFor(field, view);
                const shown = raw && !raw.symbol && !raw.name ? { ...raw, symbol: NO_SYMBOL_OR_NAME, name: NO_SYMBOL_OR_NAME } : raw;
                const open = () => onOpen(field);
                return (_jsxs("div", { id: `WALLET_SETTING_${field}`, style: walletSettingsStyle.row, children: [_jsx("span", { style: walletSettingsStyle.label, title: field, children: DEFAULT_FIELD_LABELS[field] }), _jsx("div", { style: walletSettingsStyle.pill, children: field === 'network' ? (
                            // 2026-11-30 (owner): the Network row is the wallet's network dropdown (the header's), "$symbol | $name" over the chain id
                            _jsx(NetworkSelectDropDown, { rootId: "SETTINGS_NETWORK_DROP_DOWN", icon: shown?.logoURL ? _jsx("img", { src: shown.logoURL, alt: "", style: fitImageStyle }) : undefined, label: DEFAULT_FIELD_LABELS[field], id: view.network?.chainId, symbol: view.network?.symbol, name: view.network?.name, onSelectClick: open, restrictRowClickToChevron: true, iconFitsText: true })) : TOKEN_FIELDS.includes(field) ? (
                            // 2026-11-30 (owner): the token rows (Active spCoin, Swap Sell, Swap Buy) are the wallet's token dropdown; its wrapper's fixed top-right placement is put back in the flow
                            _jsx(TokenSelectDropDown, { icon: shown?.logoURL ? _jsx("img", { src: shown.logoURL, alt: "", style: fitImageStyle }) : undefined, hasEntity: !!shown, address: shown?.address, symbol: shown?.symbol, name: shown?.name, label: DEFAULT_FIELD_LABELS[field], showSymbol: true, showName: true, showChevron: true, onSelectClick: open, restrictRowClickToChevron: true, iconFitsText: true, style: walletSettingsStyle.tokenInFlow })) : ACCOUNT_FIELDS.includes(field) ? (
                            // 2026-11-29 (owner): the three account rows (Active, Recipient, Agent) are the shared account dropdown, with its own default sizes
                            _jsx(AccountSelectDropDown, { assetKind: "account", icon: shown?.logoURL ? _jsx("img", { src: shown.logoURL, alt: "", style: fitImageStyle }) : undefined, hasEntity: !!shown, address: shown?.address, symbol: shown?.symbol, name: shown?.name, label: DEFAULT_FIELD_LABELS[field], showSymbol: true, showName: true, onSelectClick: open, restrictRowClickToChevron: true, iconFitsText: true })) : (_jsx(AssetSelectDropDown, { icon: shown?.logoURL ? _jsx("img", { src: shown.logoURL, alt: "", style: fitImageStyle }) : undefined, symbol: shown?.symbol, name: shown?.name, address: shown?.address, hasEntity: !!shown, placeholderLabel: DEFAULT_FIELD_LABELS[field], showDisplay: ASSET_SELECT_DISPLAY.ICON |
                                    ASSET_SELECT_DISPLAY.ADDRESS |
                                    ASSET_SELECT_DISPLAY.SYMBOL |
                                    ASSET_SELECT_DISPLAY.NAME |
                                    ASSET_SELECT_DISPLAY.CHEVRON_DN |
                                    ASSET_SELECT_DISPLAY.ADDR_COMP, 
                                // the standard of every dropdown: ONLY the chevron opens the list; a click on the address expands or collapses it (a network's "NetworkId : n" label has no compact form)
                                onRowClick: open, restrictRowClickToChevron: true, iconFitsText: true, addrPrePostSize: 4 })) })] }, field));
            })] }));
}
