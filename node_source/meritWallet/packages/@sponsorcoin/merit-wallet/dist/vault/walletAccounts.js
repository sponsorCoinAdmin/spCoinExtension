// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/vault/walletAccounts.ts
//
// 2026-10-08 (docs/meritWalletNpmDesignToDo.txt, E2) -- the accounts the vault holds, the MetaMask way: one HD keyring made from a Secret Recovery
// Phrase (SRP), accounts derived from it at m/44'/60'/0'/0/<index>, plus accounts imported by private key. MetaMask rules kept: derived accounts
// cannot be removed (only imported ones can), the SRP is shown only behind the password, and nothing secret ever leaves this module except through
// getSigningAccount (used inside the host that owns the vault, never sent to a UI page).
//
// Built on viem (the extension forbids ethers). The vault session (vaultSession.ts) is the only storage: everything here reads and updates the
// decrypted contents while the wallet is unlocked.
//
// Dev accounts: MetaMask has no auto-seeding; the Hardhat accounts are IMPORTED (the well-known mnemonic or its keys). Anything made from them
// is flagged devOrigin, which the signer step uses to refuse them on any chain except 31337 (their keys are public).
import { english, generateMnemonic, mnemonicToAccount, privateKeyToAccount } from 'viem/accounts';
import { VaultLockedError } from './vaultSession';
export class WalletAccountError extends Error {
    constructor(message) {
        super(message);
        this.name = 'WalletAccountError';
    }
}
export const HARDHAT_DEV_MNEMONIC = 'test test test test test test test test test test test junk';
const lower = (a) => a.toLowerCase();
/** Every Secret Recovery Phrase of the wallet, the first one first; `wallet` is its position (0 for the first). */
function keyrings(c) {
    return [...(c.hd ? [{ hd: c.hd, wallet: 0 }] : []), ...(c.hdExtra ?? []).map((hd, i) => ({ hd, wallet: i + 1 }))];
}
// ---- BIP39 validation (viem's mnemonicToAccount does not check the checksum) ---------------------------------------------------------
const WORDLIST = english;
const WORD_INDEX = new Map(WORDLIST.map((w, i) => [w, i]));
/** Normalise: trim, lower-case, single spaces. */
export function normalizeMnemonic(mnemonic) {
    return String(mnemonic ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean).join(' ');
}
/** BIP39 check: 12, 15, 18, 21 or 24 English words, each in the list, with a valid checksum. */
export async function isValidMnemonic(mnemonic) {
    const words = normalizeMnemonic(mnemonic).split(' ').filter(Boolean);
    if (![12, 15, 18, 21, 24].includes(words.length))
        return false;
    const indexes = [];
    for (const w of words) {
        const i = WORD_INDEX.get(w);
        if (i === undefined)
            return false;
        indexes.push(i);
    }
    const totalBits = words.length * 11;
    const checksumBits = totalBits / 33;
    const entropyBits = totalBits - checksumBits;
    const bits = indexes.map((i) => i.toString(2).padStart(11, '0')).join('');
    const entropy = new Uint8Array(entropyBits / 8);
    for (let i = 0; i < entropy.length; i++)
        entropy[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', entropy));
    const hashBits = Array.from(hash).map((b) => b.toString(2).padStart(8, '0')).join('');
    return hashBits.slice(0, checksumBits) === bits.slice(entropyBits);
}
/** The first account (m/44'/60'/0'/0/0) of a Secret Recovery Phrase: what the Import a wallet screen shows before anything is imported. */
export function firstAddressOfMnemonic(mnemonic) {
    return deriveAddress(normalizeMnemonic(mnemonic), 0);
}
function deriveAddress(mnemonic, index) {
    return mnemonicToAccount(mnemonic, { addressIndex: index }).address;
}
const HARDHAT_DEV_ADDRESSES = (() => {
    const s = new Set();
    for (let i = 0; i < 20; i++)
        s.add(lower(deriveAddress(HARDHAT_DEV_MNEMONIC, i)));
    return s;
})();
/** Is this one of Hardhat's 20 published dev addresses (their keys are public, so they must never sign on a real chain)? */
export function isHardhatDevAddress(address) {
    return HARDHAT_DEV_ADDRESSES.has(lower(address));
}
// ---- wallet setup --------------------------------------------------------------------------------------------------------------------
/**
 * Set the wallet up: a new Secret Recovery Phrase (or the one given, to import a wallet), the first account derived, the vault created under
 * `password` and left unlocked. Returns the phrase so the UI can show it ONCE for backup: it is not returned by anything else; reveal it
 * later only through WalletAccounts.revealMnemonic (which asks for the password again).
 */
export async function createWallet(session, password, options = {}) {
    let mnemonic;
    if (options.mnemonic !== undefined) {
        mnemonic = normalizeMnemonic(options.mnemonic);
        if (!(await isValidMnemonic(mnemonic)))
            throw new WalletAccountError('That Secret Recovery Phrase is not valid.');
    }
    else {
        mnemonic = generateMnemonic(english);
    }
    const contents = { ...(await walletContentsFromMnemonic(mnemonic)), ...(options.recoveryCode ? { recoveryCode: options.recoveryCode } : {}) };
    const address = deriveAddress(mnemonic, 0);
    const recoveryMethods = options.recoveryCode
        ? [
            { id: 'phrase', type: 'phrase', secret: mnemonic },
            { id: 'recovery-code', type: 'recovery-code', secret: options.recoveryCode },
        ]
        : undefined;
    await session.create(password, contents, recoveryMethods, { pendingSetup: options.pendingSetup });
    return { address, mnemonic, ...(options.recoveryCode ? { recoveryCode: options.recoveryCode } : {}) };
}
/** Build the phrase-derived part of a new vault, shared by setup and password recovery. */
export async function walletContentsFromMnemonic(input) {
    const mnemonic = normalizeMnemonic(input);
    if (!(await isValidMnemonic(mnemonic)))
        throw new WalletAccountError('That Secret Recovery Phrase is not valid.');
    const devOrigin = mnemonic === HARDHAT_DEV_MNEMONIC;
    const address = deriveAddress(mnemonic, 0);
    return {
        version: 1,
        hd: { mnemonic, count: 1, ...(devOrigin ? { devOrigin: true } : {}) },
        imported: [],
        names: { [lower(address)]: 'Account 1' },
        active: lower(address),
    };
}
// ---- the accounts of an unlocked vault -----------------------------------------------------------------------------------------------
export class WalletAccounts {
    constructor(session) {
        this.session = session;
    }
    contents() {
        if (!this.session.isUnlocked())
            throw new VaultLockedError();
        return this.session.getData();
    }
    list() {
        const c = this.contents();
        const out = [];
        for (const { hd, wallet } of keyrings(c)) {
            for (let i = 0; i < hd.count; i++) {
                const address = deriveAddress(hd.mnemonic, i);
                if (c.hidden?.includes(lower(address)))
                    continue;
                const fallbackName = wallet === 0 ? `Account ${i + 1}` : `Wallet ${wallet + 1} Account ${i + 1}`;
                out.push({ address, name: c.names[lower(address)] ?? fallbackName, source: 'generated', devOrigin: !!hd.devOrigin || isHardhatDevAddress(address), index: i, ...(wallet > 0 ? { wallet } : {}) });
            }
        }
        for (const k of c.imported) {
            out.push({ address: k.address, name: c.names[lower(k.address)] ?? 'Imported account', source: 'imported', devOrigin: !!k.devOrigin || isHardhatDevAddress(k.address) });
        }
        return out;
    }
    activeAddress() {
        const c = this.contents();
        const all = this.list();
        return all.find((a) => lower(a.address) === c.active)?.address ?? all[0]?.address;
    }
    async setActive(address) {
        if (!this.list().some((a) => lower(a.address) === lower(address)))
            throw new WalletAccountError('That account is not in this wallet.');
        await this.session.update((c) => ({ ...c, active: lower(address) }));
    }
    /** Derive the next account from the Secret Recovery Phrase. */
    async addDerived(name) {
        const c = this.contents();
        if (!c.hd)
            throw new WalletAccountError('This wallet has no Secret Recovery Phrase to derive from.');
        const index = c.hd.count;
        const address = deriveAddress(c.hd.mnemonic, index);
        await this.session.update((cur) => ({
            ...cur,
            hd: { ...(cur.hd), count: index + 1 },
            names: { ...cur.names, [lower(address)]: name?.trim() || `Account ${index + 1}` },
        }));
        return this.list().find((a) => lower(a.address) === lower(address));
    }
    /** Import an account by private key. A key whose address is already in the wallet is refused. */
    async importPrivateKey(privateKey, name) {
        const key = String(privateKey ?? '').trim();
        const normalized = (key.startsWith('0x') ? key : `0x${key}`);
        if (!/^0x[0-9a-fA-F]{64}$/.test(normalized))
            throw new WalletAccountError('A private key is 64 hexadecimal characters.');
        const address = privateKeyToAccount(normalized).address;
        if (this.list().some((a) => lower(a.address) === lower(address)))
            throw new WalletAccountError('That account is already in this wallet.');
        await this.session.update((cur) => ({
            ...cur,
            imported: [...cur.imported, { privateKey: normalized, address, ...(isHardhatDevAddress(address) ? { devOrigin: true } : {}) }],
            names: { ...cur.names, [lower(address)]: name?.trim() || 'Imported account' },
        }));
        return this.list().find((a) => lower(a.address) === lower(address));
    }
    /**
     * Import a whole wallet: another Secret Recovery Phrase, kept beside the first one (MetaMask: "Import a Secret Recovery Phrase"). Its first account is derived and added, with the name given or "Wallet N Account 1". A phrase that is already here,
     * or one whose first account is already in the wallet, is refused. The phrase is encrypted with the rest of the vault and is not returned by anything but revealMnemonic (password asked again).
     */
    async importWallet(mnemonic, name) {
        const c = this.contents();
        const phrase = normalizeMnemonic(mnemonic);
        if (!(await isValidMnemonic(phrase)))
            throw new WalletAccountError('That Secret Recovery Phrase is not valid.');
        if (keyrings(c).some((k) => k.hd.mnemonic === phrase))
            throw new WalletAccountError('That wallet is already in this app.');
        const address = deriveAddress(phrase, 0);
        if (this.list().some((a) => lower(a.address) === lower(address)))
            throw new WalletAccountError('The first account of that wallet is already in this wallet.');
        const wallet = keyrings(c).length;
        const ring = { mnemonic: phrase, count: 1, ...(phrase === HARDHAT_DEV_MNEMONIC ? { devOrigin: true } : {}) };
        await this.session.update((cur) => ({
            ...cur,
            ...(cur.hd ? { hdExtra: [...(cur.hdExtra ?? []), ring] } : { hd: ring }),
            names: { ...cur.names, [lower(address)]: name?.trim() || (wallet === 0 ? 'Account 1' : `Wallet ${wallet + 1} Account 1`) },
        }));
        return this.list().find((a) => lower(a.address) === lower(address));
    }
    /** Remove an imported account. Derived accounts cannot be removed (they come back from the Secret Recovery Phrase), as in MetaMask. */
    async remove(address) {
        const record = this.list().find((a) => lower(a.address) === lower(address));
        if (!record)
            throw new WalletAccountError('That account is not in this wallet.');
        if (record.source !== 'imported')
            throw new WalletAccountError('Accounts made from the Secret Recovery Phrase cannot be removed.');
        await this.session.update((cur) => {
            const names = { ...cur.names };
            delete names[lower(address)];
            return { ...cur, imported: cur.imported.filter((k) => lower(k.address) !== lower(address)), names, active: cur.active === lower(address) ? undefined : cur.active };
        });
    }
    /**
     * 2026-11-10 (docs/design/meritWalletDesign.txt appendix A rows 7 and 8, P2): DELETE an account from this wallet. An imported key is erased. A phrase-derived account cannot be erased (the phrase derives it again), so it is hidden: not listed, not shown, not signed with.
     * The ACTIVE account is refused (X2). The password is checked by the caller (the vault), never here.
     */
    async removeAccount(address) {
        const record = this.list().find((a) => lower(a.address) === lower(address));
        if (!record)
            throw new WalletAccountError('That account is not in this wallet.');
        if (this.activeAddress() && lower(this.activeAddress()) === lower(address))
            throw new WalletAccountError('Make another account active first.');
        if (record.source === 'imported') {
            await this.remove(address);
            return { erased: true };
        }
        await this.session.update((cur) => {
            const names = { ...cur.names };
            delete names[lower(address)];
            return { ...cur, names, hidden: [...(cur.hidden ?? []), lower(address)] };
        });
        return { erased: false };
    }
    async rename(address, name) {
        if (!this.list().some((a) => lower(a.address) === lower(address)))
            throw new WalletAccountError('That account is not in this wallet.');
        const trimmed = String(name ?? '').trim();
        if (!trimmed)
            throw new WalletAccountError('A name is required.');
        await this.session.update((cur) => ({ ...cur, names: { ...cur.names, [lower(address)]: trimmed } }));
    }
    /** The Secret Recovery Phrase, only after the password is checked again (MetaMask asks for it every time). */
    async revealMnemonic(password, wallet = 0) {
        await this.session.verifyPassword(password);
        const ring = keyrings(this.contents()).find((k) => k.wallet === wallet);
        if (!ring)
            throw new WalletAccountError('This wallet has no Secret Recovery Phrase.');
        return ring.hd.mnemonic;
    }
    /** The Secret Recovery Phrase of the first wallet WITHOUT a password check: only for re-locking a recovery record while the vault is unlocked (the owner's choice: no password box on the recovery pages). It never leaves the vault code. */
    phraseForRecovery() {
        const ring = keyrings(this.contents()).find((k) => k.wallet === 0);
        if (!ring)
            throw new WalletAccountError('This wallet has no Secret Recovery Phrase.');
        return ring.hd.mnemonic;
    }
    /** The one-time recovery code the wallet kept (without a password check: for re-locking a recovery record while the vault is unlocked), or undefined when it never kept one. */
    recoveryCodeKept() {
        return this.contents().recoveryCode;
    }
    async clearRecoveryCode() {
        await this.session.update((cur) => {
            const { recoveryCode: _code, ...rest } = cur;
            return rest;
        });
    }
    /** Keep the one-time recovery code in the vault (recovery set up for an older wallet). */
    async setRecoveryCode(code) {
        await this.session.update((cur) => ({ ...cur, recoveryCode: code }));
    }
    /** The one-time recovery code, only after the password is checked again. A wallet made before the code was kept in the vault has none to show. */
    async revealRecoveryCode(password) {
        await this.session.verifyPassword(password);
        const code = this.contents().recoveryCode;
        if (!code)
            throw new WalletAccountError('This wallet did not keep its one-time recovery code: it was shown only once when the wallet was made.');
        return code;
    }
    // ---- Test accounts (Config tab: Load / Unload) --------------------------------------------------------------------------------------
    /** How many of Hardhat's standard test accounts are in this wallet, however they got here. */
    hardhatTestAccountStatus() {
        const present = new Set(this.list().map((a) => lower(a.address)));
        let loaded = 0;
        for (const address of HARDHAT_DEV_ADDRESSES)
            if (present.has(address))
                loaded += 1;
        return { loaded, total: HARDHAT_DEV_ADDRESSES.size };
    }
    /**
     * Add the standard Hardhat test accounts that are missing, as IMPORTED accounts (they never become part of the wallet's own phrase),
     * marked devOrigin so they can sign only on the local chain. Names are "Hardhat 0" to "Hardhat 19". One vault update for all of them.
     */
    async loadHardhatTestAccounts() {
        const present = new Set(this.list().map((a) => lower(a.address)));
        const fresh = [];
        const names = {};
        for (let i = 0; i < HARDHAT_DEV_ADDRESSES.size; i++) {
            const account = mnemonicToAccount(HARDHAT_DEV_MNEMONIC, { addressIndex: i });
            if (present.has(lower(account.address)))
                continue;
            const key = account.getHdKey().privateKey;
            if (!key)
                continue;
            const privateKey = `0x${Array.from(key, (b) => b.toString(16).padStart(2, '0')).join('')}`;
            fresh.push({ privateKey, address: account.address, devOrigin: true });
            names[lower(account.address)] = `Hardhat ${i}`;
        }
        if (fresh.length) {
            await this.session.update((cur) => ({ ...cur, imported: [...cur.imported, ...fresh], names: { ...cur.names, ...names } }));
        }
        return { added: fresh.length, alreadyPresent: HARDHAT_DEV_ADDRESSES.size - fresh.length, total: HARDHAT_DEV_ADDRESSES.size };
    }
    /**
     * Remove the standard Hardhat test accounts that were imported. A test account that is part of the wallet's OWN phrase (the wallet was made from
     * Hardhat's phrase) cannot be removed, and is reported in `kept`. If the active account goes, the active choice resets.
     */
    async unloadHardhatTestAccounts() {
        const all = this.list();
        const isTest = (a) => HARDHAT_DEV_ADDRESSES.has(lower(a.address));
        const kept = all.filter((a) => isTest(a) && a.source !== 'imported').length;
        const goners = new Set(all.filter((a) => isTest(a) && a.source === 'imported').map((a) => lower(a.address)));
        if (goners.size) {
            await this.session.update((cur) => {
                const names = { ...cur.names };
                for (const address of goners)
                    delete names[address];
                return { ...cur, imported: cur.imported.filter((k) => !goners.has(lower(k.address))), names, active: cur.active && goners.has(cur.active) ? undefined : cur.active };
            });
        }
        return { removed: goners.size, kept };
    }
    /** The private key of one account, only after the password is checked again (MetaMask: Account details -> Show private key). */
    async revealPrivateKey(password, address) {
        await this.session.verifyPassword(password);
        const c = this.contents();
        const target = lower(address);
        if (c.hidden?.includes(target))
            throw new WalletAccountError('That account is not in this wallet.');
        for (const { hd } of keyrings(c)) {
            for (let i = 0; i < hd.count; i++) {
                if (lower(deriveAddress(hd.mnemonic, i)) === target) {
                    const key = mnemonicToAccount(hd.mnemonic, { addressIndex: i }).getHdKey().privateKey;
                    if (!key)
                        throw new WalletAccountError('That account has no private key.');
                    return `0x${Array.from(key, (b) => b.toString(16).padStart(2, '0')).join('')}`;
                }
            }
        }
        const imported = c.imported.find((k) => lower(k.address) === target);
        if (imported)
            return imported.privateKey;
        throw new WalletAccountError('That account is not in this wallet.');
    }
    /**
     * The viem account that can sign for `address`. For use INSIDE the host that owns the vault (the signing step); the result holds a key and
     * must never be returned to a UI page or logged.
     */
    getSigningAccount(address) {
        const c = this.contents();
        const target = lower(address);
        if (c.hidden?.includes(target))
            throw new WalletAccountError('That account is not in this wallet.');
        for (const { hd } of keyrings(c)) {
            for (let i = 0; i < hd.count; i++) {
                if (lower(deriveAddress(hd.mnemonic, i)) === target)
                    return { account: mnemonicToAccount(hd.mnemonic, { addressIndex: i }), devOrigin: !!hd.devOrigin || isHardhatDevAddress(target) };
            }
        }
        const imported = c.imported.find((k) => lower(k.address) === target);
        if (imported)
            return { account: privateKeyToAccount(imported.privateKey), devOrigin: !!imported.devOrigin || isHardhatDevAddress(target) };
        throw new WalletAccountError('That account is not in this wallet.');
    }
}
