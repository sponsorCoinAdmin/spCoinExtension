import type { RecoveryMethodInput } from './vault/vaultCrypto';
export interface WalletOnboardingPanelProps {
    /** Create a new wallet under `password`; resolves with the Secret Recovery Phrase to show once. */
    /** `recoveryCode`: the one-time code the person chose (blank: the vault makes one). */
    createWallet(password: string, recoveryCode?: string): Promise<{
        recoveryPhrase: string;
        recoveryCode?: string;
    }>;
    /** 2026-12-03 (owner): called when the person presses Continue on the phrase page, before onDone: the host marks the wallet created (walletCreated). A wallet never marked is discarded at the next start. */
    completeSetup?(): Promise<void>;
    /** 2026-12-03 (owner: Back on the phrase page means creating the wallet again): remove the wallet that was just created, so the Create form can make it again. Omitted: the phrase page has no back arrow. */
    discardWallet?(password: string): Promise<void>;
    /** Restore a wallet from an existing phrase under `password`. */
    importWallet(recoveryPhrase: string, password: string): Promise<{
        recoveryCode?: string;
    } | void>;
    /** 2026-10-12 (accountAuthDesign V8): restore the wallet from an encrypted backup file (its text) and the password it was made with. Omitted: the option is not shown. */
    restoreBackup?(file: string, password: string): Promise<void>;
    /** 2026-12-28: restore a backup file whose password is forgotten, with its recovery methods, under a new password. Omitted: the link is not shown. */
    recoverBackup?(file: string, methods: RecoveryMethodInput[], newPassword: string): Promise<void>;
    /** The device's passkey store, injected so this shared component never touches the device; used by recoverBackup for a recovery passkey. */
    credentials?: CredentialsContainer;
    /** Setup is finished and the wallet is unlocked. */
    onDone(): void;
}
export default function WalletOnboardingPanel({ createWallet, discardWallet, completeSetup, importWallet, restoreBackup, recoverBackup, credentials, onDone }: WalletOnboardingPanelProps): import("react").JSX.Element;
