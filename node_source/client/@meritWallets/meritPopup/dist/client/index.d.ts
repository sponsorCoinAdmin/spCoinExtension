import { MeritProviderError, PROVIDER_ERRORS, type EventName, type Json, type Rejection } from '../protocol.js';
import { type ClientConfig } from '../config.js';
import { type Rect } from './popupFeatures.js';
export { MeritProviderError, PROVIDER_ERRORS };
export type { ClientConfig, EventName, Rejection };
/** The part of a popup window the client uses. A real WindowProxy fits; tests pass a fake. */
export interface PopupHandle {
    readonly closed: boolean;
    /** The window messages come from, when it is not the handle itself (an embedded frame's contentWindow). */
    readonly source?: unknown;
    /** Embedded frame only: set its height (px). */
    resize?(height: number): void;
    postMessage(data: unknown, targetOrigin: string): void;
    focus(): void;
    close(): void;
}
export interface MessageEventLike {
    data: unknown;
    origin: string;
    source: unknown;
}
/** The part of the page's window the client uses. The real window fits; tests pass a fake. */
export interface ClientEnv {
    open(url: string, target: string, features: string): PopupHandle | null;
    /** Puts the wallet page in a frame inside `container` (embedded mode). Browser only. */
    createFrame?(container: unknown, url: string): PopupHandle | null;
    addEventListener(type: 'message', listener: (event: MessageEventLike) => void): void;
    removeEventListener(type: 'message', listener: (event: MessageEventLike) => void): void;
    setInterval(handler: () => void, ms: number): unknown;
    clearInterval(handle: unknown): void;
    setTimeout(handler: () => void, ms: number): unknown;
    clearTimeout(handle: unknown): void;
    /** The page's own origin. */
    origin: string;
    /** The page's window and the usable screen, in screen coordinates. */
    opener: Rect;
    screen: Rect;
}
export interface MeritWalletOptions {
    /** The wallet's address on its own origin, for example https://client123.merit.example/ . Messages from any other origin are ignored. */
    walletUrl: string;
    /** The client's id (the one in its signed client record). */
    clientId: string;
    /** What the wallet may show or look like (see config.ts). The wallet checks it again; this is only what is asked. */
    config?: ClientConfig;
    popup?: {
        width?: number;
        height?: number;
        name?: string;
    };
    /** How long to wait for the popup's handshake (ms). Default 15000. */
    handshakeTimeoutMs?: number;
    /** For tests. */
    env?: ClientEnv;
}
export interface RequestArguments {
    method: string;
    params?: Json;
}
export type Listener = (data?: unknown) => void;
/** The standard provider shape (EIP-1193), so viem, ethers and wagmi work unchanged. */
export interface MeritProvider {
    readonly isMerit: true;
    request(args: RequestArguments): Promise<unknown>;
    on(event: string, listener: Listener): MeritProvider;
    removeListener(event: string, listener: Listener): MeritProvider;
}
export interface OpenCover {
    cover: Rect;
    /** The height of the popup window's own title and address bars (an estimate; default 80). */
    chrome?: number;
}
export interface PinOptions {
    /** How often the place is checked (ms). Default 120. */
    everyMs?: number;
    /** Raise the popup whenever the user clicks on this page, so it stays above it (a browser never lets a page hold another window on top any other way). A click on a text box is skipped so typing in the page keeps working. Default false. */
    raise?: boolean;
}
/** The smallest a fitted frame gets (px). */
export declare const FIT_MIN_HEIGHT = 200;
/** The height a fitted frame takes: what the wallet reports, within the page's own limits. Anything that is not a sane number is ignored (undefined). */
export declare function fitHeight(reported: unknown, max: number | undefined): number | undefined;
export interface MeritWallet {
    readonly provider: MeritProvider;
    /** EMBEDDED mode: put the wallet in a frame inside `container` (it fills it) and do the handshake. It is a page of the wallet's own origin, so the page still cannot read it; it needs no click. Use open() for steps that need the browser's address bar (creating a password, approving a send). */
    embed(container: HTMLElement): Promise<void>;
    /** Open the wallet popup (call it from a click). Resolves when the handshake is done. A Rect places the popup beside a button; `{ cover }` makes the window take the size of a placeholder on the page and sit over it, so it looks like a page component (all in screen coordinates). */
    open(target?: Rect | OpenCover): Promise<void>;
    /** Close the popup. */
    close(): void;
    readonly isOpen: boolean;
    /** Ask the popup to move and resize itself so its CONTENT sits at this place on the screen (screen coordinates). Ignored until the handshake is done. */
    place(rect: Rect): void;
    /** Keep the popup's content exactly over an element of this page, following the page as it scrolls, resizes or moves (checked a few times a second). Returns a function that stops following. It also stops when the popup closes. The popup keeps its title and address bars: they are the browser's, and they show the user which origin the wallet is on. */
    pin(element: Element, options?: PinOptions): () => void;
    /** Change what the wallet shows while it runs. The wallet answers with what it applied or rejected (the 'configRejected' event). */
    update(patch: ClientConfig): void;
    /** What the wallet did not accept in the last init or update. */
    readonly rejected: readonly Rejection[];
    on(event: string, listener: Listener): void;
    off(event: string, listener: Listener): void;
    /** Stop listening for messages (the page is going away). */
    destroy(): void;
}
/** The place of an element in SCREEN coordinates, for open(anchor). An estimate: it assumes the browser's toolbar is above the page. */
export declare function anchorFromElement(element: Element): Rect;
export declare function createMeritWallet(options: MeritWalletOptions): MeritWallet;
