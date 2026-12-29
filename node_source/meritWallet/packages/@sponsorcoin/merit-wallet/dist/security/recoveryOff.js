// File: src/security/recoveryOff.ts
//
// 2026-12-28 (owner: a set-up recovery option's check box just switches it): the options switched OFF. The saved item stays in the vault; the recovery screen simply does not offer it. Kept in the small preference storage because
// the recovery screen runs while the wallet is locked. This hides an option, it is not a security barrier. Anything unreadable reads as "nothing is off", so a fault can never lock the owner out.
const KEY = 'merit.recoveryOff.v1';
export function readRecoveryOff(storage) {
    try {
        const list = JSON.parse(storage.get(KEY) ?? '[]');
        return Array.isArray(list) ? list.filter((item) => typeof item === 'string') : [];
    }
    catch {
        return [];
    }
}
export function writeRecoveryOff(storage, off) {
    storage.set(KEY, JSON.stringify(off));
}
