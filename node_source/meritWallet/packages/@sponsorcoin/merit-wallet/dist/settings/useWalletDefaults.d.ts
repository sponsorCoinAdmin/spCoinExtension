import { type DefaultEntity, type DefaultField, type DefaultNetwork, type FoundDefaults, type WalletDefaults } from './walletDefaults';
export interface WalletDefaultsApi {
    defaults: WalletDefaults;
    /** Fill every EMPTY default from what the network and the wallet can tell now (see populateDefaults). Saves only when something was filled. */
    populate(chainId: number | undefined, found: FoundDefaults): void;
    /** Set one default (or clear it with undefined). A token default is kept for `chainId`. Saved at once. */
    setField(chainId: number | undefined, field: DefaultField, value: DefaultEntity | DefaultNetwork | undefined): void;
}
export declare function useWalletDefaults(): WalletDefaultsApi;
