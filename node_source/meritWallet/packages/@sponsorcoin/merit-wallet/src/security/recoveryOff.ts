// File: src/security/recoveryOff.ts
//
// 2026-12-28 (owner: a set-up recovery option's check box just switches it): the options switched OFF. The saved item stays in the vault; the recovery screen simply does not offer it. Kept in the small preference storage because
// the recovery screen runs while the wallet is locked. This hides an option, it is not a security barrier. Anything unreadable reads as "nothing is off", so a fault can never lock the owner out.
const KEY = 'merit.recoveryOff.v1';
type Store = { get(key: string): string | null | undefined; set(key: string, value: string): void };

export function readRecoveryOff(storage: Store): string[] {
  try {
    const list: unknown = JSON.parse(storage.get(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function writeRecoveryOff(storage: Store, off: string[]): void {
  storage.set(KEY, JSON.stringify(off));
}
