// File: src/protocol.ts
//
// 2026-11-29 (docs/design/embeddedWalletSecurity.txt sections 5 and 7): the messages between a CLIENT page (a third party's site) and the wallet's POPUP page (an origin we host). Plain data only: no objects, functions or components cross a window.
// Every message is a small object tagged with the protocol name and version. The receiver checks the sender's window AND origin before it looks at a message (client/index.ts, page/opener.ts); this file only says what a message is and which requests are worth passing on.
//
// Step 1, the handshake:   popup -> client: hello     client -> popup: init (the config)     popup -> client: ready
// Step 2, the requests:    client -> popup: request { id, method, params }     popup -> client: response { id, ok, result | error }
// Step 3, while it runs:   client -> popup: update (a config patch), place (where on the screen the wallet's content should sit)     popup -> client: applied, and events (accountsChanged, chainChanged, locked, size, closed ...)
// No dependencies: the client script must stay tiny and carry no wallet code.
export const POPUP_PROTOCOL = 'merit-popup';
export const POPUP_VERSION = 1;
/** What the popup may tell the client page. */
export const EVENT_NAMES = ['connect', 'disconnect', 'accountsChanged', 'chainChanged', 'locked', 'unlocked', 'size', 'closed'];
export const PROVIDER_ERRORS = {
    /** The user rejected the request (EIP-1193). */
    USER_REJECTED: 4001,
    /** The wallet has not authorized the requested method or account (EIP-1193). */
    UNAUTHORIZED: 4100,
    /** The wallet does not support the method (EIP-1193). */
    UNSUPPORTED_METHOD: 4200,
    /** The wallet window is closed or gone (EIP-1193). */
    DISCONNECTED: 4900,
    /** JSON-RPC: the parameters are not valid. */
    INVALID_PARAMS: -32602,
    /** JSON-RPC: an internal error (the message never carries internals). */
    INTERNAL: -32603,
    /** Implementation: the browser blocked the popup (it must be opened from a click). */
    POPUP_BLOCKED: -32000,
    /** Implementation: the popup did not finish its handshake in time. */
    HANDSHAKE_TIMEOUT: -32001,
};
/** An error that carries a provider code: what request() rejects with. */
export class MeritProviderError extends Error {
    constructor(code, message, data) {
        super(message);
        this.name = 'MeritProviderError';
        this.code = code;
        this.data = data;
    }
    toBody() {
        return { code: this.code, message: this.message, ...(this.data !== undefined ? { data: this.data } : {}) };
    }
}
const CLIENT_KINDS = ['init', 'update', 'request', 'place', 'bye'];
const POPUP_KINDS = ['hello', 'ready', 'applied', 'response', 'event'];
/** Stamp a message with the protocol name and version. */
export function stamp(body) {
    return { protocol: POPUP_PROTOCOL, version: POPUP_VERSION, ...body };
}
function hasEnvelope(data) {
    const d = data;
    return !!d && typeof d === 'object' && d.protocol === POPUP_PROTOCOL && d.version === POPUP_VERSION && typeof d.kind === 'string';
}
/** True when `data` is a message the CLIENT sends (the shape only; the receiver has already checked who sent it). */
export function isClientMessage(data) {
    return hasEnvelope(data) && CLIENT_KINDS.includes(data.kind);
}
/** True when `data` is a message the POPUP sends (the shape only). */
export function isPopupMessage(data) {
    return hasEnvelope(data) && POPUP_KINDS.includes(data.kind);
}
const METHOD = /^(eth|wallet|personal|net|web3)_[A-Za-z0-9_]{1,60}$/;
export const MAX_PARAMS_JSON = 100000;
/** Is this request worth passing on? Returns the reason it is not, or undefined when it is fine. Pure: the same check runs on the client and in the popup. */
export function validateMethod(method, params) {
    if (typeof method !== 'string' || !METHOD.test(method))
        return 'the method must be a provider method name such as eth_chainId';
    if (params === undefined)
        return undefined;
    if (params === null || typeof params !== 'object')
        return 'the params must be a list or an object';
    let size = 0;
    try {
        size = JSON.stringify(params).length;
    }
    catch {
        return 'the params are not plain data';
    }
    if (size > MAX_PARAMS_JSON)
        return `the params are limited to ${MAX_PARAMS_JSON} characters`;
    return undefined;
}
/** Narrow an event name received over the wire. */
export function isEventName(name) {
    return typeof name === 'string' && EVENT_NAMES.includes(name);
}
