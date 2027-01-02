import { AuthenticationType, MeritWalletType, useWalletRefresh, isNativePlaceholder, sendOutcomeToHostResult, sendFailureToHostResult, WalletDataProvider } from '@sponsorcoin/merit-wallet';
export type { WalletDataSource, HostTransactionResult } from '@sponsorcoin/merit-wallet';
export declare const meritWallet: {
    readonly AuthenticationType: typeof AuthenticationType;
    readonly MeritWalletType: typeof MeritWalletType;
    readonly MeritWalletHostView: (props: {
        host: import("@sponsorcoin/merit-wallet").MeritWalletHostSections;
    }) => React.ReactElement;
    readonly useWalletRefresh: typeof useWalletRefresh;
    readonly isNativePlaceholder: typeof isNativePlaceholder;
    readonly sendOutcomeToHostResult: typeof sendOutcomeToHostResult;
    readonly sendFailureToHostResult: typeof sendFailureToHostResult;
    readonly WalletDataProvider: typeof WalletDataProvider;
};
