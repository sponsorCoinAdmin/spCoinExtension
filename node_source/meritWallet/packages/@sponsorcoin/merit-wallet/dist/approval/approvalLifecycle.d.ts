import { type MeritApprovalRequest } from './meritApproval';
/** How long a settled request may wait for a message panel before it is cleared anyway. */
export declare const SETTLING_FALLBACK_MS = 60000;
/** True when a request that is settling has had its outcome shown, so it can be cleared now. */
export declare function shouldClearSettled(request: Pick<MeritApprovalRequest, 'phase'> | null | undefined, messagePanelVisible: boolean): boolean;
/** True when `request` is one the lifecycle has not yet seen (a different id from the previous one). */
export declare function isNewApprovalRequest(previousId: number | null, request: Pick<MeritApprovalRequest, 'id'> | null | undefined): boolean;
/** True when the request needs the person in front of the wallet: a password prompt (locked), the approve screen (the Mandatory Approval setting), or a step they advance by hand. Anything else resolves by itself the moment it is raised. */
export declare function needsPerson(request: Pick<MeritApprovalRequest, 'isLocked' | 'needsApproval' | 'manualAdvance'> | null | undefined): boolean;
export interface ApprovalLifecycleHost {
    /** Opens (or raises) this host's wallet window for a new request. */
    openWallet(): void;
    /**
     * 2026-12-18 (owner: the wallet popped up on every Remove / Deploy and closed itself): when true, a request that needs nobody (see needsPerson) does NOT open the wallet, because it resolves by itself. Only for a host whose approval handler runs while the wallet window is closed (the web app's does). Default false: the wallet opens for every real request, as before.
     */
    openOnlyWhenPersonNeeded?: boolean;
    /** Whether this host's message panel is showing right now. */
    messagePanelVisible: boolean;
}
/** Mount once per host. */
export declare function useMeritApprovalLifecycle({ openWallet, messagePanelVisible, openOnlyWhenPersonNeeded }: ApprovalLifecycleHost): void;
