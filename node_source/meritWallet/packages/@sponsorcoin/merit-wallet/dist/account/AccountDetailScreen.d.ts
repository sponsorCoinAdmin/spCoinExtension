import { type PanelName } from '@sponsorcoin/spcoin-common/panels';
import type { spCoinAccount } from '@sponsorcoin/spcoin-common/context';
import { type AccountFormHost } from './form/useAccountForm';
import { type AccountRoleView } from './AccountRolesRow';
import type { AccountSource } from './accountSource';
export interface AccountDetailHost {
    /** How a save is signed, who may edit whom, and how the picked avatar is processed. */
    form: AccountFormHost;
    /** May the wallet edit now (the web app: a wallet is connected or the keystore session is on). When false the table is read-only and offers the connect button. */
    connected: boolean;
    /** The wallet edits exactly the accounts this answers yes for (the extension: its vault's accounts); the account itself then signs. When given it replaces `connected` and `activeAddress`. */
    canEdit?(address: string): boolean;
    /** Called once after a save finishes, so the host can refresh its cached copy of the profile. */
    /** The connected account, if any (the signer of a save). */
    activeAddress?: string;
    /** A keystore session exists without a connected wallet (the web app's own keystore); the loaded selection is then kept when no address is set. */
    sessionWithoutConnection?: boolean;
    /** Reveal this account's private key; omitted = the row is not offered. With no password it may succeed from an approved cached one, else it throws PasswordRequiredError. */
    revealPrivateKey?(address: string, password?: string): Promise<string>;
    /** Which accounts may show the Private Key row (the ones this app holds keys for); omitted = all when revealPrivateKey exists. */
    canReveal?(address: string): boolean;
    /** Connect a wallet (the connect button shown while nothing is connected); omitted = no button. */
    connectWallet?(): void;
    /** 2026-11-08 (docs/design/meritWalletDesign.txt appendix A rows 5 to 7): who holds this account and whether it can be removed. An account another wallet holds: the Private Key row says "Held by <wallet>" and, when that wallet can remove accounts, a Remove button is shown. Omitted: nothing changes. */
    accountSource?(address: string, symbol?: string): Promise<AccountSource | undefined>;
    /** The account's balance as a line of words ("Balance: 1.5"), or undefined when it is zero or cannot be read: shown in the local delete dialog (rule X5). */
    accountBalance?(address: string): Promise<string | undefined>;
    /** Called after an account was removed from here: the host leaves the screen (the account is gone from the list) and may show `message` ("Removed X from Merit"). */
    onAccountRemoved?(address: string, message?: string): void;
}
export type AccountDetailRole = 'ACTIVE_ACCOUNT' | 'SPONSOR_ACCOUNT' | 'RECIPIENT_ACCOUNT' | 'AGENT_ACCOUNT';
/** The avatar and table flags of a role: each role has its own pair, so toggling one in the panel tree does not affect the others. */
export declare function flagsForRole(role: AccountDetailRole | undefined): [PanelName, PanelName];
export default function AccountDetailScreen({ account, role, host, keptType, onKeepType }: {
    account: spCoinAccount | undefined;
    role?: AccountDetailRole;
    host: AccountDetailHost;
    keptType?: AccountRoleView;
    onKeepType?: (type: AccountRoleView) => void;
}): import("react").JSX.Element | null;
