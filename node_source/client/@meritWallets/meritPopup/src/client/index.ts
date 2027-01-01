// File: src/client/index.ts
//
// 2026-11-29 (docs/design/embeddedWalletSecurity.txt sections 5.3 and 7): the CLIENT SCRIPT, the only code a third party's page loads. It opens the wallet in a popup on an origin we host, answers the popup's hello with the config, and gives the page a standard EIP-1193 provider.
// It holds no keys and no wallet code, and imports neither meritWeb nor React. A hostile page can change this file as it likes and gain nothing: the protection is the wallet's origin (the browser keeps it separate), not this script.
// It accepts a message only from the popup window it opened AND from the wallet's origin. open() must be called from a click: browsers block a popup opened any other way.
import { isPopupMessage, MeritProviderError, PROVIDER_ERRORS, stamp, validateMethod, type EventName, type Json, type PopupMessage, type Rejection } from '../protocol.js';
import { normalizeOrigin } from '../origin.js';
import { mergeConfig, type ClientConfig } from '../config.js';
import { popupPlacement, type Rect } from './popupFeatures.js';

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
  popup?: { width?: number; height?: number; name?: string };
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
export const FIT_MIN_HEIGHT = 200;

/** The height a fitted frame takes: what the wallet reports, within the page's own limits. Anything that is not a sane number is ignored (undefined). */
export function fitHeight(reported: unknown, max: number | undefined): number | undefined {
  if (typeof reported !== 'number' || !Number.isFinite(reported) || reported <= 0) return undefined;
  return Math.round(Math.min(Math.max(reported, FIT_MIN_HEIGHT), max ?? 1000));
}

export interface MeritWallet {
  readonly provider: MeritProvider;
  /** EMBEDDED mode: put the wallet in a frame inside `container` (it fills it) and do the handshake. It is a page of the wallet's own origin, so the page still cannot read it; it needs no click. Use open() for steps that need the browser's address bar (creating a password, approving a send). */
  embed(container: HTMLElement): Promise<void>;
  // With `fit`: the frame sizes itself to the wallet. The wallet reports its own height (a 'size' event) and the frame follows, never above `config.size.height` (the page's own maximum, changed with update({ size: { height } })) and never below FIT_MIN_HEIGHT.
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

function browserEnv(): ClientEnv {
  const w = window;
  const screenRect = (): Rect => {
    const s = w.screen as Screen & { availLeft?: number; availTop?: number };
    return { left: s.availLeft ?? 0, top: s.availTop ?? 0, width: s.availWidth, height: s.availHeight };
  };
  return {
    open: (url, target, features) => w.open(url, target, features) as PopupHandle | null,
    createFrame: (container, url) => {
      const frame = document.createElement('iframe');
      frame.src = url;
      frame.title = 'Merit Wallet';
      // no navigation of the page that holds it; its own origin kept (allow-same-origin) so its vault works; links and wallets (Trezor) may open windows that are not sandboxed
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
      frame.setAttribute('allow', 'clipboard-write');
      frame.setAttribute('referrerpolicy', 'strict-origin');
      frame.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#0b1020';
      (container as HTMLElement).appendChild(frame);
      return { get closed() { return !frame.isConnected; }, source: frame.contentWindow, resize: (height) => { frame.style.height = `${height}px`; }, postMessage: (data, origin) => frame.contentWindow?.postMessage(data, origin), focus: () => frame.focus(), close: () => frame.remove() };
    },
    addEventListener: (type, listener) => w.addEventListener(type, listener as unknown as EventListener),
    removeEventListener: (type, listener) => w.removeEventListener(type, listener as unknown as EventListener),
    setInterval: (handler, ms) => w.setInterval(handler, ms),
    clearInterval: (handle) => w.clearInterval(handle as number),
    setTimeout: (handler, ms) => w.setTimeout(handler, ms),
    clearTimeout: (handle) => w.clearTimeout(handle as number),
    origin: w.location.origin,
    get opener() { return { left: w.screenX, top: w.screenY, width: w.outerWidth, height: w.outerHeight }; },
    get screen() { return screenRect(); },
  };
}

/** The place of an element in SCREEN coordinates, for open(anchor). An estimate: it assumes the browser's toolbar is above the page. */
export function anchorFromElement(element: Element): Rect {
  const box = element.getBoundingClientRect();
  const w = window;
  return { left: w.screenX + box.left + (w.outerWidth - w.innerWidth) / 2, top: w.screenY + (w.outerHeight - w.innerHeight) + box.top, width: box.width, height: box.height };
}

export function createMeritWallet(options: MeritWalletOptions): MeritWallet {
  const walletOrigin = normalizeOrigin(options.walletUrl);
  if (!walletOrigin) throw new TypeError('walletUrl must be an https address (http only for localhost)');
  if (typeof options.clientId !== 'string' || options.clientId.length === 0) throw new TypeError('clientId is required');
  const env = options.env ?? browserEnv();
  const popupName = options.popup?.name ?? 'merit-wallet';
  const handshakeMs = options.handshakeTimeoutMs ?? 15000;
  let config: ClientConfig = { ...(options.config ?? {}) };

  let popup: PopupHandle | undefined;
  // the window messages must come from, and how to size an embedded frame. Read ONLY from a frame this script made: a real cross-origin popup window throws on any property it does not allow.
  let popupSource: unknown;
  let popupResize: ((height: number) => void) | undefined;
  let ready = false;
  let readyWaiters: { resolve: () => void; reject: (e: Error) => void; timer: unknown } | undefined;
  let watcher: unknown;
  let rejected: Rejection[] = [];
  let nextId = 1;
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (e: Error) => void }>();
  const listeners = new Map<string, Set<Listener>>();

  const emit = (name: string, data?: unknown) => {
    for (const listener of Array.from(listeners.get(name) ?? [])) {
      try { listener(data); } catch { /* a listener's own error must not break the wallet */ }
    }
  };

  const post = (message: unknown) => {
    if (popup && !popup.closed) popup.postMessage(message, walletOrigin);
  };

  const failPending = (error: MeritProviderError) => {
    for (const entry of pending.values()) entry.reject(error);
    pending.clear();
    if (readyWaiters) {
      env.clearTimeout(readyWaiters.timer);
      readyWaiters.reject(error);
      readyWaiters = undefined;
    }
  };

  let pinTimer: unknown;
  let unraise: (() => void) | undefined;
  const stopPin = () => {
    if (pinTimer !== undefined) env.clearInterval(pinTimer);
    pinTimer = undefined;
    unraise?.();
    unraise = undefined;
  };

  const stopWatching = () => {
    if (watcher !== undefined) env.clearInterval(watcher);
    watcher = undefined;
  };

  const handleClosed = () => {
    if (!popup) return;
    popup = undefined;
    ready = false;
    stopWatching();
    stopPin();
    failPending(new MeritProviderError(PROVIDER_ERRORS.USER_REJECTED, 'The wallet window was closed'));
    emit('closed');
    emit('disconnect', { code: PROVIDER_ERRORS.DISCONNECTED, message: 'The wallet window was closed' });
  };

  const onMessage = (event: MessageEventLike) => {
    if (!popup || event.source !== popupSource || event.origin !== walletOrigin) return;
    if (!isPopupMessage(event.data)) return;
    const message: PopupMessage = event.data;
    if (message.kind === 'hello') {
      post(stamp({ kind: 'init' as const, clientId: options.clientId, config: config as Json }));
    } else if (message.kind === 'ready') {
      if (message.origin !== env.origin || message.clientId !== options.clientId) return; // the popup is talking about some other page or client
      ready = true;
      rejected = message.rejected;
      if (readyWaiters) {
        env.clearTimeout(readyWaiters.timer);
        readyWaiters.resolve();
        readyWaiters = undefined;
      }
      if (rejected.length > 0) emit('configRejected', rejected);
    } else if (message.kind === 'applied') {
      rejected = message.rejected;
      if (rejected.length > 0) emit('configRejected', rejected);
    } else if (message.kind === 'response') {
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.ok) entry.resolve(message.result);
      else entry.reject(new MeritProviderError(message.error.code, message.error.message, message.error.data));
    } else if (message.kind === 'event') {
      if (message.name === 'size' && popupResize) {
        // the embedded wallet's own height, clamped by the page's limit; the wallet cannot grow its frame past what the page allows
        const data = message.data as { height?: unknown } | undefined;
        const h = fitHeight(data?.height, config.size?.height);
        if (h !== undefined) popupResize(h);
      }
      emit(message.name, message.data);
    }
  };
  env.addEventListener('message', onMessage);

  // the handshake with a window or frame that was just made (shared by open and embed)
  const begin = (handle: PopupHandle, isFrame = false): Promise<void> => {
    popup = handle;
    popupSource = isFrame ? (handle.source ?? handle) : handle;
    popupResize = isFrame ? handle.resize : undefined;
    ready = false;
    watcher = env.setInterval(() => { if (popup && popup.closed) handleClosed(); }, 400);
    return new Promise<void>((resolve, reject) => {
      const timer = env.setTimeout(() => {
        readyWaiters = undefined;
        reject(new MeritProviderError(PROVIDER_ERRORS.HANDSHAKE_TIMEOUT, 'The wallet did not answer'));
      }, handshakeMs);
      readyWaiters = { resolve, reject, timer };
    });
  };

  const open = (target?: Rect | OpenCover): Promise<void> => {
    const cover = target && 'cover' in target ? target : undefined;
    const anchor = target && !('cover' in target) ? target : undefined;
    if (popup && !popup.closed) {
      popup.focus();
      if (ready) return Promise.resolve();
      return new Promise<void>((resolve, reject) => {
        const previous = readyWaiters;
        const timer = previous?.timer ?? env.setTimeout(() => reject(new MeritProviderError(PROVIDER_ERRORS.HANDSHAKE_TIMEOUT, 'The wallet did not answer')), handshakeMs);
        readyWaiters = { resolve: () => { previous?.resolve(); resolve(); }, reject: (e) => { previous?.reject(e); reject(e); }, timer };
      });
    }
    const placement = popupPlacement({ width: options.popup?.width ?? config.size?.width, height: options.popup?.height ?? config.size?.height, anchor, cover: cover?.cover, chrome: cover?.chrome, opener: env.opener, screen: env.screen });
    const handle = env.open(options.walletUrl, popupName, placement.features);
    if (!handle) return Promise.reject(new MeritProviderError(PROVIDER_ERRORS.POPUP_BLOCKED, 'The wallet popup was blocked. Open the wallet from a click.'));
    return begin(handle);
  };

  const embed = (container: HTMLElement): Promise<void> => {
    if (popup && !popup.closed) return open();
    const handle = env.createFrame?.(container, options.walletUrl);
    if (!handle) return Promise.reject(new MeritProviderError(PROVIDER_ERRORS.INTERNAL, 'Embedding is not available here'));
    return begin(handle, true);
  };

  const request = async ({ method, params }: RequestArguments): Promise<unknown> => {
    const problem = validateMethod(method, params);
    if (problem) throw new MeritProviderError(PROVIDER_ERRORS.INVALID_PARAMS, problem);
    if (!popup || popup.closed || !ready) await open();
    return new Promise<unknown>((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      post(stamp({ kind: 'request' as const, id, method, ...(params !== undefined ? { params } : {}) }));
    });
  };

  const on = (event: string, listener: Listener) => {
    let set = listeners.get(event);
    if (!set) { set = new Set(); listeners.set(event, set); }
    set.add(listener);
  };
  const off = (event: string, listener: Listener) => { listeners.get(event)?.delete(listener); };

  const provider: MeritProvider = {
    isMerit: true,
    request,
    on(event, listener) { on(event, listener); return provider; },
    removeListener(event, listener) { off(event, listener); return provider; },
  };

  return {
    provider,
    open,
    embed,
    close() {
      if (!popup) return;
      post(stamp({ kind: 'bye' as const }));
      const handle = popup;
      handleClosed();
      try { handle.close(); } catch { /* already gone */ }
    },
    get isOpen() { return !!popup && !popup.closed && ready; },
    place(rect) {
      if (ready) post(stamp({ kind: 'place' as const, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } }));
    },
    pin(element, { everyMs = 120, raise = false }: PinOptions = {}) {
      stopPin();
      let last = '';
      if (raise && typeof window !== 'undefined') {
        // capture phase, on the user's own click: the one moment a browser lets a page raise a window it opened
        const raiseOnClick = (event: Event) => {
          const t = event.target as HTMLElement | null;
          if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
          if (popup && !popup.closed && ready) popup.focus();
        };
        window.addEventListener('pointerdown', raiseOnClick, true);
        unraise = () => window.removeEventListener('pointerdown', raiseOnClick, true);
      }
      pinTimer = env.setInterval(() => {
        if (!ready || !popup || popup.closed) return;
        const r = anchorFromElement(element);
        const key = [r.left, r.top, r.width, r.height].map(Math.round).join(',');
        if (key === last) return;
        last = key;
        post(stamp({ kind: 'place' as const, rect: { left: r.left, top: r.top, width: r.width, height: r.height } }));
      }, everyMs);
      return stopPin;
    },
    update(patch) {
      config = mergeConfig(config, patch);
      if (ready) post(stamp({ kind: 'update' as const, patch: patch as Json }));
    },
    get rejected() { return rejected; },
    on,
    off,
    destroy() {
      stopWatching();
      stopPin();
      env.removeEventListener('message', onMessage);
      failPending(new MeritProviderError(PROVIDER_ERRORS.DISCONNECTED, 'The wallet was destroyed'));
    },
  };
}
