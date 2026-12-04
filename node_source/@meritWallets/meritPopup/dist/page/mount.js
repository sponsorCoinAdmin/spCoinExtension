// File: src/page/mount.ts
//
// 2026-11-29 (docs/design/embeddedWalletSecurity.txt section 11): the popup page's entry. The page that hosts it (meritWeb's popup page) passes in `mountWallet`, which mounts the wallet; this package imports no wallet code, so meritWeb knows nothing of meritPopup and meritPopup knows nothing of React.
// The wallet is mounted AT ONCE: a person who opens the address (or a window opened by a page that is not a registered client) sees the normal wallet with no delay. The client record is loaded and the opener's init awaited in parallel; a registered opener then gets its theme and its provider requests answered.
// The skeleton answers only eth_chainId and eth_accounts (empty list). Signing, connecting and sending are NOT here yet.
import { loadClientRecord } from '../registry.js';
import { awaitOpenerInit } from './opener.js';
import { applyTheme } from './theme.js';
import { outerFrameFor } from './placement.js';
/** Moves and resizes THIS window so its content sits at `rect` (screen coordinates). A window may move itself; nothing else can. Measured from the live window, so it is exact on any screen. */
export function placeThisWindow(rect) {
    try {
        const s = window.screen;
        const frame = outerFrameFor(rect, { outerWidth: window.outerWidth, outerHeight: window.outerHeight, innerWidth: window.innerWidth, innerHeight: window.innerHeight }, { left: s.availLeft ?? 0, top: s.availTop ?? 0, width: s.availWidth, height: s.availHeight });
        if (frame.width !== window.outerWidth || frame.height !== window.outerHeight)
            window.resizeTo(frame.width, frame.height);
        window.moveTo(frame.left, frame.top);
    }
    catch {
        /* a browser that does not allow it leaves the window where it is */
    }
}
function browserPageEnv() {
    const w = window;
    return {
        // opened by another page (a popup) or framed by one (embedded): the page to talk to is the opener, or else the parent frame
        opener: (w.opener ?? (w.parent !== w ? w.parent : null)),
        addEventListener: (t, l) => w.addEventListener(t, l),
        removeEventListener: (t, l) => w.removeEventListener(t, l),
        setInterval: (h, ms) => w.setInterval(h, ms),
        clearInterval: (h) => w.clearInterval(h),
        setTimeout: (h, ms) => w.setTimeout(h, ms),
        clearTimeout: (h) => w.clearTimeout(h),
    };
}
export async function mountMeritPopupPage(options) {
    options.mountWallet();
    const env = options.env ?? browserPageEnv();
    const finish = (result) => {
        options.onResult?.(result);
        return result;
    };
    // not opened by another page: nothing to identify, so the record is not even fetched
    if (!env.opener)
        return finish({ init: { mode: 'standalone', reason: 'not opened by another page' } });
    const { record, error } = await loadClientRecord({ recordUrl: options.recordUrl, signatureUrl: options.signatureUrl, publicKey: options.publicKey });
    if (!record)
        return finish({ init: { mode: 'standalone', reason: error ?? 'no client record' }, error });
    const defaults = { eth_chainId: () => null, eth_accounts: () => [] };
    const init = await awaitOpenerInit({
        record,
        handlers: { ...defaults, ...(options.handlers ?? {}) },
        env,
        onConfig: (config) => applyTheme(options.themeTarget, config.theme),
        onPlace: placeThisWindow,
    });
    return finish({ init, record });
}
