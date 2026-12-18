// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/approval/approvalLifecycle.ts
//
// docs/re-architect_WIP/meritMigration.txt row 28. What happens to a write-approval request around the wallet window, written once for every host (it was the web app's MeritApprovalOrchestrator): a NEW request opens the wallet; a request that has
// moved on to "settling" is cleared as soon as the message panel shows the outcome, or after SETTLING_FALLBACK_MS if no message panel ever does (a silent background push never opens it, so without the timer the wallet title stays
// on "Signing ..." for good). The store itself (request, subscribe, clear) is ./meritApproval; the host passes only how to open its wallet and whether its message panel is showing.
import { useEffect, useRef, useState } from 'react';
import { clearSettledMeritApproval, getPendingMeritApproval, subscribeMeritApproval } from './meritApproval';
/** How long a settled request may wait for a message panel before it is cleared anyway. */
export const SETTLING_FALLBACK_MS = 60000;
/** True when a request that is settling has had its outcome shown, so it can be cleared now. */
export function shouldClearSettled(request, messagePanelVisible) {
    return request?.phase === 'settling' && messagePanelVisible;
}
/** True when `request` is one the lifecycle has not yet seen (a different id from the previous one). */
export function isNewApprovalRequest(previousId, request) {
    return !!request && previousId !== request.id;
}
/** True when the request needs the person in front of the wallet: a password prompt (locked), the approve screen (the Mandatory Approval setting), or a step they advance by hand. Anything else resolves by itself the moment it is raised. */
export function needsPerson(request) {
    return !!request && !!(request.isLocked || request.needsApproval || request.manualAdvance);
}
/** Mount once per host. */
export function useMeritApprovalLifecycle({ openWallet, messagePanelVisible, openOnlyWhenPersonNeeded = false }) {
    const [request, setRequest] = useState(getPendingMeritApproval());
    const previousRequestIdRef = useRef(request?.id ?? null);
    useEffect(() => subscribeMeritApproval(setRequest), []);
    // the outcome is on screen: the request is done
    // 2026-10-28 — no longer the only thing standing between a settled
    // request and a new one: requestMeritWriteApproval in ./meritApproval
    // now supersedes a 'settling' request outright (see its own comment), so
    // a slow message-panel reveal here can no longer block the next write.
    useEffect(() => {
        if (shouldClearSettled(request, messagePanelVisible))
            clearSettledMeritApproval();
    }, [request?.phase, messagePanelVisible]);
    // a settled request no message panel ever shows (a silent background push) is cleared after the fallback time
    useEffect(() => {
        if (request?.phase !== 'settling')
            return;
        const timer = setTimeout(() => clearSettledMeritApproval(), SETTLING_FALLBACK_MS);
        return () => clearTimeout(timer);
    }, [request?.phase, request?.id]);
    // a new REAL request brings the wallet up (a background one does not)
    useEffect(() => {
        if (!request) {
            previousRequestIdRef.current = null;
            return;
        }
        const isNew = isNewApprovalRequest(previousRequestIdRef.current, request);
        previousRequestIdRef.current = request.id;
        if (!isNew)
            return;
        // 2026-12-17 (owner: the wallet must not pop up on its own at page load): a request marked background (the silent sync-token push, see syncToken.ts) is one the person never asked for and must not interrupt them; only a real request brings the wallet up.
        if (request.background)
            return;
        if (openOnlyWhenPersonNeeded && !needsPerson(request))
            return;
        openWallet();
    }, [request, openWallet, openOnlyWhenPersonNeeded]);
}
