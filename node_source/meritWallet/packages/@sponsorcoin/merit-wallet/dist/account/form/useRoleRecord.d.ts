import { type RegistryRole, type RoleRecord } from '@sponsorcoin/spcoin-exchange-engine';
import type { AccountRoleView } from './formTypes';
export declare const EMPTY_ROLE_RECORD: RoleRecord;
/** The registry a group is kept in ('sponsor' has none). */
export declare function registryRoleOf(role: AccountRoleView): RegistryRole | undefined;
export interface RoleRecordState {
    record: RoleRecord;
    /** The address is in the role's list (whether or not it has a record yet). */
    listed: boolean;
    /** Registered for the role: it has a record or it is listed. */
    registered: boolean;
    /** The read for the address on show has finished (a registered or unregistered answer, not a wait). */
    loaded: boolean;
    /** Read the record and the list again from the server (after a save or an unregister); resolves with the record. */
    reload(): Promise<RoleRecord>;
}
export declare function useRoleRecord(role: RegistryRole, address: string | undefined): RoleRecordState;
/** The picture for an account in a group: the group's own avatar when the record says it has one, else `fallback` (the account's own picture). */
export declare function useRoleAvatar(role: AccountRoleView, address: string | undefined, fallback: string): string;
