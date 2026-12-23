// File: settings/WalletSettingsSection.tsx
//
// 2026-11-29 (owner: "add these values to a new pane under config called Settings ... all entries should be dropDownSelections based on AssetSelectDropDown"): the Settings section of the Config tab. Seven rows, each a label over an AssetSelectDropDown pill showing the default (its image, symbol, name and address). Pressing a pill asks the wallet to open the list for that default; the pick comes back through the wallet's list slot and is saved as the new default (not applied to the trading screen: these are the defaults the wallet starts from).
import React from 'react';
import { AccountSelectDropDown, AssetSelectDropDown, ASSET_SELECT_DISPLAY } from '@sponsorcoin/spcoin-panels';
import { fitImageStyle, walletSettingsStyle } from '@sponsorcoin/spcoin-common/styles';
import TokenSelectDropDown from '../panels/TokenSelectDropDown';
import NetworkSelectDropDown from '../panels/NetworkSelectDropDown';
import { DEFAULT_FIELDS, DEFAULT_FIELD_LABELS, type DefaultEntity, type DefaultField, type DefaultsView } from './walletDefaults';

export interface WalletSettingsSectionProps {
  view: DefaultsView;
  onOpen: (field: DefaultField) => void;
}

interface Shown {
  symbol?: string;
  name?: string;
  address: string;
  logoURL?: string;
}

/** What a row shows for a field's value: a token or an account as it is, a network as its own "NetworkId : n" label, the way the network list shows it. */
export function shownFor(field: DefaultField, view: DefaultsView): Shown | undefined {
  if (field === 'network') {
    const n = view.network;
    return n ? { symbol: n.symbol, name: n.name, address: `NetworkId : ${n.chainId}`, logoURL: n.logoURL } : undefined;
  }
  const e: DefaultEntity | undefined = view[field];
  return e ? { symbol: e.symbol, name: e.name, address: e.address, logoURL: e.logoURL } : undefined;
}

/** What a value with no symbol and no name is shown as. */
export const NO_SYMBOL_OR_NAME = 'NA';

const TOKEN_FIELDS: readonly DefaultField[] = ['activeSpCoinAddress', 'swapSellTokenContract', 'swapBuyTokenContract'];
const ACCOUNT_FIELDS: readonly DefaultField[] = ['activeAccount', 'recipientAccount', 'agentAccount'];

export default function WalletSettingsSection({ view, onOpen }: WalletSettingsSectionProps): React.ReactElement {
  return (
    <div id="WALLET_SETTINGS_SECTION" style={walletSettingsStyle.column}>
      <p style={walletSettingsStyle.note}>The wallet's defaults. The sell token starts as the network's native token and the buy token as its active spCoin; the others are empty until you set them. Press one to pick.</p>
      {DEFAULT_FIELDS.map((field) => {
        // 2026-11-30 (owner): a value with neither a symbol nor a name reads "NA | NA" (an empty row has no value, so nothing to fill)
        const raw = shownFor(field, view);
        const shown = raw && !raw.symbol && !raw.name ? { ...raw, symbol: NO_SYMBOL_OR_NAME, name: NO_SYMBOL_OR_NAME } : raw;
        const open = () => onOpen(field);
        return (
          <div key={field} id={`WALLET_SETTING_${field}`} style={walletSettingsStyle.row}>
            <span style={walletSettingsStyle.label} title={field}>{DEFAULT_FIELD_LABELS[field]}</span>
            <div style={walletSettingsStyle.pill}>
              {field === 'network' ? (
                // 2026-11-30 (owner): the Network row is the wallet's network dropdown (the header's), "$symbol | $name" over the chain id
                <NetworkSelectDropDown
                  rootId="SETTINGS_NETWORK_DROP_DOWN"
                  icon={shown?.logoURL ? <img src={shown.logoURL} alt="" style={fitImageStyle} /> : undefined}
                  label={DEFAULT_FIELD_LABELS[field]}
                  id={view.network?.chainId}
                  symbol={view.network?.symbol}
                  name={view.network?.name}
                  onSelectClick={open}
                  restrictRowClickToChevron
                  iconFitsText
                />
              ) : TOKEN_FIELDS.includes(field) ? (
                // 2026-11-30 (owner): the token rows (Active spCoin, Swap Sell, Swap Buy) are the wallet's token dropdown; its wrapper's fixed top-right placement is put back in the flow
                <TokenSelectDropDown
                  icon={shown?.logoURL ? <img src={shown.logoURL} alt="" style={fitImageStyle} /> : undefined}
                  hasEntity={!!shown}
                  address={shown?.address}
                  symbol={shown?.symbol}
                  name={shown?.name}
                  label={DEFAULT_FIELD_LABELS[field]}
                  showSymbol
                  showName
                  showChevron
                  onSelectClick={open}
                  restrictRowClickToChevron
                  iconFitsText
                  style={walletSettingsStyle.tokenInFlow}
                />
              ) : ACCOUNT_FIELDS.includes(field) ? (
                // 2026-11-29 (owner): the three account rows (Active, Recipient, Agent) are the shared account dropdown, with its own default sizes
                <AccountSelectDropDown
                  assetKind="account"
                  icon={shown?.logoURL ? <img src={shown.logoURL} alt="" style={fitImageStyle} /> : undefined}
                  hasEntity={!!shown}
                  address={shown?.address}
                  symbol={shown?.symbol}
                  name={shown?.name}
                  label={DEFAULT_FIELD_LABELS[field]}
                  showSymbol
                  showName
                  onSelectClick={open}
                  restrictRowClickToChevron
                  iconFitsText
                />
              ) : (
              <AssetSelectDropDown
                icon={shown?.logoURL ? <img src={shown.logoURL} alt="" style={fitImageStyle} /> : undefined}
                symbol={shown?.symbol}
                name={shown?.name}
                address={shown?.address}
                hasEntity={!!shown}
                placeholderLabel={DEFAULT_FIELD_LABELS[field]}
                showDisplay={
                  ASSET_SELECT_DISPLAY.ICON |
                  ASSET_SELECT_DISPLAY.ADDRESS |
                  ASSET_SELECT_DISPLAY.SYMBOL |
                  ASSET_SELECT_DISPLAY.NAME |
                  ASSET_SELECT_DISPLAY.CHEVRON_DN |
                  ASSET_SELECT_DISPLAY.ADDR_COMP
                }
                // the standard of every dropdown: ONLY the chevron opens the list; a click on the address expands or collapses it (a network's "NetworkId : n" label has no compact form)
                onRowClick={open}
                restrictRowClickToChevron
                iconFitsText
                addrPrePostSize={4}
              />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
