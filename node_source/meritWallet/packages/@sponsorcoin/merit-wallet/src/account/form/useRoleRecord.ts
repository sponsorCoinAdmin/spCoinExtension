// File: src/account/form/useRoleRecord.ts
//
// 2026-12-19 (owner: the Agent / Recipient registry) -- the record of one registered Recipient or Agent, and its picture.
//   useRoleRecord(role, address)             the role's record for an address: whether it is registered, its fields, and whether the role has a picture of its own. One read answers all three (the server says
//                                            `hasLogo` with the record), so no picture is ever probed for. Reads are shared and kept by the engine (loadRoleRecord) until a save or `reload()`.
//                                            `registered` is true for a record OR an address in the role's list: the 10 agents and 34 recipients listed before records existed have no record but ARE registered.
//   useRoleAvatar(role, address, fallback)   the picture to show for that role: the role's own avatar.png when it has one, else the fallback (the account's own picture). 'sponsor' has no role record: it is the fallback.
'use client';

import { useCallback, useEffect, useState } from 'react';
import { clearAccountRoleListCache, fetchAccountRoleAddresses } from '@sponsorcoin/spcoin-feeds/accounts';
import { clearRoleRecordCache, loadRoleRecord, peekRoleRecord, type RegistryRole, type RoleRecord } from '@sponsorcoin/spcoin-exchange-engine';
import type { AccountRoleView } from './formTypes';

export const EMPTY_ROLE_RECORD: RoleRecord = { exists: false, data: { name: '', symbol: '', email: '', website: '', phone: '', websiteAlias: '', emailAlias: '', emailVisibility: '', phoneAlias: '', phoneVisibility: '', websiteTarget: '', description: '' }, hasLogo: false };

/** The registry a group is kept in ('sponsor' has none). */
export function registryRoleOf(role: AccountRoleView): RegistryRole | undefined {
  return role === 'recipient' ? 'recipients' : role === 'agent' ? 'agents' : undefined;
}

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

const readListed = (role: RegistryRole, key: string): Promise<boolean> =>
  fetchAccountRoleAddresses(role, 0).then((list) => list.some((entry) => entry.toLowerCase() === key)).catch(() => false);

export function useRoleRecord(role: RegistryRole, address: string | undefined): RoleRecordState {
  const key = address ? address.toLowerCase() : '';
  // 2026-12-26 (owner: the panel opens on the account's small avatar, never Anonymous): a REGISTERED record already read (the start-up bundle seeds them) is the first render's record; a record that does not exist is never taken from here, so "not registered" is only shown after the read has finished
  const [state, setState] = useState<{ key: string; record: RoleRecord; listed: boolean }>(() => { const held = key ? peekRoleRecord(role, key) : undefined; return held?.exists ? { key, record: held, listed: false } : { key: '', record: EMPTY_ROLE_RECORD, listed: false }; });

  useEffect(() => {
    if (!key) return undefined;
    const controller = new AbortController();
    // a read that failed leaves the group as unregistered: nothing is shown wrongly as saved
    Promise.all([loadRoleRecord(role, key, { signal: controller.signal }).catch(() => EMPTY_ROLE_RECORD), readListed(role, key)])
      .then(([record, listed]) => { if (!controller.signal.aborted) setState({ key, record, listed }); });
    return () => controller.abort();
  }, [role, key]);

  const reload = useCallback(async (): Promise<RoleRecord> => {
    if (!key) return EMPTY_ROLE_RECORD;
    clearRoleRecordCache(role, key);
    clearAccountRoleListCache();
    const [record, listed] = await Promise.all([loadRoleRecord(role, key, { forceRefresh: true }).catch(() => EMPTY_ROLE_RECORD), readListed(role, key)]);
    setState({ key, record, listed });
    return record;
  }, [role, key]);

  const current = state.key === key;
  const record = current ? state.record : EMPTY_ROLE_RECORD;
  const listed = current ? state.listed : false;
  return { record, listed, registered: record.exists || listed, loaded: current, reload };
}

/** The picture for an account in a group: the group's own avatar when the record says it has one, else `fallback` (the account's own picture). */
export function useRoleAvatar(role: AccountRoleView, address: string | undefined, fallback: string): string {
  const registry = registryRoleOf(role);
  // both hooks always run (the rules of hooks); the 'sponsor' view reads nothing of its own
  const recipients = useRoleRecord('recipients', registry === 'recipients' ? address : undefined);
  const agents = useRoleRecord('agents', registry === 'agents' ? address : undefined);
  const own = registry === 'recipients' ? recipients.record : registry === 'agents' ? agents.record : undefined;
  return own?.hasLogo && own.logoURL ? own.logoURL : fallback;
}
