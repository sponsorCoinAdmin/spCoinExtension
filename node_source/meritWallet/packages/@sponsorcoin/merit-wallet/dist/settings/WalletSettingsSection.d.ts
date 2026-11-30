import React from 'react';
import { type DefaultField, type DefaultsView } from './walletDefaults';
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
export declare function shownFor(field: DefaultField, view: DefaultsView): Shown | undefined;
/** What a value with no symbol and no name is shown as. */
export declare const NO_SYMBOL_OR_NAME = "NA";
export default function WalletSettingsSection({ view, onOpen }: WalletSettingsSectionProps): React.ReactElement;
export {};
