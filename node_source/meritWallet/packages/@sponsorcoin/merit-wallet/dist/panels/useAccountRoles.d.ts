import { type AccountTypesLiveSource } from '@sponsorcoin/spcoin-exchange-engine';
import type { WalletAccountHeaderRoles } from './WalletAccountHeader';
/** What a live determination reads with: the same inputs the Rewards panel reads the chain with (the host's RewardsHost). */
export type AccountRolesLiveSource = AccountTypesLiveSource;
export declare function useAccountRoles(address: string | undefined, chainId: number | undefined, contract: string | undefined, live?: AccountRolesLiveSource): WalletAccountHeaderRoles;
