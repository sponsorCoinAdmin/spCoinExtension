import { type HDAccount, type PrivateKeyAccount } from 'viem/accounts';
import type { VaultSession } from './vaultSession';
export type WalletAccountSource = 'generated' | 'imported';
export interface HdKeyring {
    mnemonic: string;
    /** How many accounts are derived so far (indexes 0 .. count-1). */
    count: number;
    devOrigin?: boolean;
}
export interface ImportedKey {
    privateKey: `0x${string}`;
    address: `0x${string}`;
    devOrigin?: boolean;
}
export interface WalletVaultContents {
    version: 1;
    hd?: HdKeyring;
    /** 2026-10-12 (docs/design/accountAuthDesign.txt section 17 item 2): further Secret Recovery Phrases added by importWallet, each with its own derived accounts (MetaMask keeps several phrases in one wallet). Absent in every vault made before. */
    hdExtra?: HdKeyring[];
    imported: ImportedKey[];
    /** Display names, by lower-case address. */
    names: Record<string, string>;
    /** Lower-case address of the active account, if one was chosen. */
    active?: string;
    /** 2026-11-10 (docs/design/meritWalletDesign.txt appendix A P2): phrase-derived accounts the person deleted. They are only hidden (the Secret Recovery Phrase still derives them); they are not listed, shown, or signed with. */
    hidden?: string[];
    /** 2026-12-03 (owner: Reveal Recovery Code / Email on the Config page): the one-time recovery code and the recovery email, kept inside the password-encrypted vault so they can be shown again after the password is asked. Absent in every vault made before. */
    recoveryCode?: string;
}
export interface WalletAccountRecord {
    address: `0x${string}`;
    name: string;
    source: WalletAccountSource;
    devOrigin: boolean;
    /** Derivation index for a generated account. */
    index?: number;
    /** Which phrase a generated account comes from: absent for the wallet's first phrase, 1 and up for the phrases added by importWallet. */
    wallet?: number;
}
export declare class WalletAccountError extends Error {
    constructor(message: string);
}
export declare const HARDHAT_DEV_MNEMONIC = "test test test test test test test test test test test junk";
/** Normalise: trim, lower-case, single spaces. */
export declare function normalizeMnemonic(mnemonic: string): string;
/** BIP39 check: 12, 15, 18, 21 or 24 English words, each in the list, with a valid checksum. */
export declare function isValidMnemonic(mnemonic: string): Promise<boolean>;
/** The first account (m/44'/60'/0'/0/0) of a Secret Recovery Phrase: what the Import a wallet screen shows before anything is imported. */
export declare function firstAddressOfMnemonic(mnemonic: string): `0x${string}`;
/** Is this one of Hardhat's 20 published dev addresses (their keys are public, so they must never sign on a real chain)? */
export declare function isHardhatDevAddress(address: string): boolean;
/**
 * Set the wallet up: a new Secret Recovery Phrase (or the one given, to import a wallet), the first account derived, the vault created under
 * `password` and left unlocked. Returns the phrase so the UI can show it ONCE for backup: it is not returned by anything else; reveal it
 * later only through WalletAccounts.revealMnemonic (which asks for the password again).
 */
export declare function createWallet(session: VaultSession<WalletVaultContents>, password: string, options?: {
    mnemonic?: string;
    recoveryCode?: string;
    pendingSetup?: boolean;
}): Promise<{
    address: `0x${string}`;
    mnemonic: string;
    recoveryCode?: string;
}>;
/** Build the phrase-derived part of a new vault, shared by setup and password recovery. */
export declare function walletContentsFromMnemonic(input: string): Promise<WalletVaultContents>;
export declare class WalletAccounts {
    private readonly session;
    constructor(session: VaultSession<WalletVaultContents>);
    private contents;
    list(): WalletAccountRecord[];
    activeAddress(): `0x${string}` | undefined;
    setActive(address: string): Promise<void>;
    /** Derive the next account from the Secret Recovery Phrase. */
    addDerived(name?: string): Promise<WalletAccountRecord>;
    /** Import an account by private key. A key whose address is already in the wallet is refused. */
    importPrivateKey(privateKey: string, name?: string): Promise<WalletAccountRecord>;
    /**
     * Import a whole wallet: another Secret Recovery Phrase, kept beside the first one (MetaMask: "Import a Secret Recovery Phrase"). Its first account is derived and added, with the name given or "Wallet N Account 1". A phrase that is already here,
     * or one whose first account is already in the wallet, is refused. The phrase is encrypted with the rest of the vault and is not returned by anything but revealMnemonic (password asked again).
     */
    importWallet(mnemonic: string, name?: string): Promise<WalletAccountRecord>;
    /** Remove an imported account. Derived accounts cannot be removed (they come back from the Secret Recovery Phrase), as in MetaMask. */
    remove(address: string): Promise<void>;
    /**
     * 2026-11-10 (docs/design/meritWalletDesign.txt appendix A rows 7 and 8, P2): DELETE an account from this wallet. An imported key is erased. A phrase-derived account cannot be erased (the phrase derives it again), so it is hidden: not listed, not shown, not signed with.
     * The ACTIVE account is refused (X2). The password is checked by the caller (the vault), never here.
     */
    removeAccount(address: string): Promise<{
        erased: boolean;
    }>;
    rename(address: string, name: string): Promise<void>;
    /** The Secret Recovery Phrase, only after the password is checked again (MetaMask asks for it every time). */
    revealMnemonic(password: string, wallet?: number): Promise<string>;
    /** The Secret Recovery Phrase of the first wallet WITHOUT a password check: only for re-locking a recovery record while the vault is unlocked (the owner's choice: no password box on the recovery pages). It never leaves the vault code. */
    phraseForRecovery(): string;
    /** The one-time recovery code the wallet kept (without a password check: for re-locking a recovery record while the vault is unlocked), or undefined when it never kept one. */
    recoveryCodeKept(): string | undefined;
    clearRecoveryCode(): Promise<void>;
    /** Keep the one-time recovery code in the vault (recovery set up for an older wallet). */
    setRecoveryCode(code: string): Promise<void>;
    /** The one-time recovery code, only after the password is checked again. A wallet made before the code was kept in the vault has none to show. */
    revealRecoveryCode(password: string): Promise<string>;
    /** How many of Hardhat's standard test accounts are in this wallet, however they got here. */
    hardhatTestAccountStatus(): {
        loaded: number;
        total: number;
    };
    /**
     * Add the standard Hardhat test accounts that are missing, as IMPORTED accounts (they never become part of the wallet's own phrase),
     * marked devOrigin so they can sign only on the local chain. Names are "Hardhat 0" to "Hardhat 19". One vault update for all of them.
     */
    loadHardhatTestAccounts(): Promise<{
        added: number;
        alreadyPresent: number;
        total: number;
    }>;
    /**
     * Remove the standard Hardhat test accounts that were imported. A test account that is part of the wallet's OWN phrase (the wallet was made from
     * Hardhat's phrase) cannot be removed, and is reported in `kept`. If the active account goes, the active choice resets.
     */
    unloadHardhatTestAccounts(): Promise<{
        removed: number;
        kept: number;
    }>;
    /** The private key of one account, only after the password is checked again (MetaMask: Account details -> Show private key). */
    revealPrivateKey(password: string, address: string): Promise<`0x${string}`>;
    /**
     * The viem account that can sign for `address`. For use INSIDE the host that owns the vault (the signing step); the result holds a key and
     * must never be returned to a UI page or logged.
     */
    getSigningAccount(address: string): {
        account: HDAccount | PrivateKeyAccount;
        devOrigin: boolean;
    };
}
