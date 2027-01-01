// File: node_source/client/@meritWallets/meritWeb/src/closeWindow.ts
//
// 2026-11-27 (owner: the X closed the popup but did nothing in a tab): what the wallet's X does when the host injects no close of its own. A page can only close a window it opened itself (window.open), so this is a fallback chain:
//   1. window.close()  -- works in a popup (the page was opened by script); browsers ignore it in a tab the user navigated to
//   2. still open after a moment: go back one page, when this tab has a page before it (history, or a referrer)
//   3. otherwise: START_PAGE (a browser's own home / new tab page cannot be reached from a page)
// No confirmation first: the X on the wallet loses nothing (the vault stays encrypted on the device; the auto-lock timer locks it).
const WAIT_MS = 150;
// 2026-11-27 (owner: "i want the browser's start page, not a blank page"): a web page cannot open the browser's own new-tab page (chrome://newtab is refused for pages), so the last step goes to the search page that looks the same.
const START_PAGE = 'https://www.google.com/';
export function closeWallet() {
    const startedAt = window.location.href;
    try {
        window.close();
    }
    catch {
        // a browser that refuses: the next step takes over
    }
    window.setTimeout(() => {
        if (window.location.href !== startedAt)
            return;
        if (window.history.length > 1 && document.referrer !== '') {
            window.history.back();
            return;
        }
        window.location.replace(START_PAGE);
    }, WAIT_MS);
}
