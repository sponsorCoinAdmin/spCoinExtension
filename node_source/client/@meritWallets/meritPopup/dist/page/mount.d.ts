import { type ClientRecord } from '../registry.js';
import { type InitResult, type PageEnv } from './opener.js';
import { type StyleTarget } from './theme.js';
import { type ScreenRect } from './placement.js';
import type { Handlers } from './router.js';
export interface MountPopupResult {
    init: InitResult;
    record?: ClientRecord;
    error?: string;
}
export interface MountPopupOptions {
    /** Mounts the wallet into the page. Called once, immediately. */
    mountWallet: () => void;
    /** Where the validated theme is applied as CSS variables (--merit-accent ...). Usually document.documentElement. */
    themeTarget: StyleTarget;
    recordUrl: string;
    signatureUrl: string;
    /** Our public key (ECDSA P-256 JWK). It must come from this page's own build, never from a file fetched from the same origin. */
    publicKey: JsonWebKey;
    handlers?: Handlers;
    env?: PageEnv;
    /** Told what happened, for the page's own log. */
    onResult?: (result: MountPopupResult) => void;
}
/** Moves and resizes THIS window so its content sits at `rect` (screen coordinates). A window may move itself; nothing else can. Measured from the live window, so it is exact on any screen. */
export declare function placeThisWindow(rect: ScreenRect): void;
export declare function mountMeritPopupPage(options: MountPopupOptions): Promise<MountPopupResult>;
