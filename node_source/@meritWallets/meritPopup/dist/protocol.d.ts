export declare const POPUP_PROTOCOL = "merit-popup";
export declare const POPUP_VERSION = 1;
/** Plain data: the only thing that crosses a window. */
export type Json = null | boolean | number | string | Json[] | {
    [key: string]: Json;
};
/** What the popup may tell the client page. */
export declare const EVENT_NAMES: readonly ['connect', 'disconnect', 'accountsChanged', 'chainChanged', 'locked', 'unlocked', 'size', 'closed'];
export type EventName = (typeof EVENT_NAMES)[number];
/** A value of the config the wallet did not accept, and why (for the client's own log). */
export interface Rejection {
    key: string;
    reason: string;
}
/** The error a provider request answers with (EIP-1193 codes, plus two implementation codes). */
export interface ProviderErrorBody {
    code: number;
    message: string;
    data?: Json;
}
export declare const PROVIDER_ERRORS: {
    /** The user rejected the request (EIP-1193). */
    readonly USER_REJECTED: 4001;
    /** The wallet has not authorized the requested method or account (EIP-1193). */
    readonly UNAUTHORIZED: 4100;
    /** The wallet does not support the method (EIP-1193). */
    readonly UNSUPPORTED_METHOD: 4200;
    /** The wallet window is closed or gone (EIP-1193). */
    readonly DISCONNECTED: 4900;
    /** JSON-RPC: the parameters are not valid. */
    readonly INVALID_PARAMS: -32602;
    /** JSON-RPC: an internal error (the message never carries internals). */
    readonly INTERNAL: -32603;
    /** Implementation: the browser blocked the popup (it must be opened from a click). */
    readonly POPUP_BLOCKED: -32000;
    /** Implementation: the popup did not finish its handshake in time. */
    readonly HANDSHAKE_TIMEOUT: -32001;
};
/** An error that carries a provider code: what request() rejects with. */
export declare class MeritProviderError extends Error {
    readonly code: number;
    readonly data?: Json;
    constructor(code: number, message: string, data?: Json);
    toBody(): ProviderErrorBody;
}
interface Envelope {
    protocol: typeof POPUP_PROTOCOL;
    version: number;
}
export type ClientMessage = (Envelope & {
    kind: 'init';
    clientId: string;
    config: Json;
}) | (Envelope & {
    kind: 'update';
    patch: Json;
}) | (Envelope & {
    kind: 'request';
    id: number;
    method: string;
    params?: Json;
}) | (Envelope & {
    kind: 'place';
    rect: {
        left: number;
        top: number;
        width: number;
        height: number;
    };
}) | (Envelope & {
    kind: 'bye';
});
export type PopupMessage = (Envelope & {
    kind: 'hello';
}) | (Envelope & {
    kind: 'ready';
    origin: string;
    clientId: string;
    rejected: Rejection[];
}) | (Envelope & {
    kind: 'applied';
    rejected: Rejection[];
}) | (Envelope & {
    kind: 'response';
    id: number;
    ok: true;
    result?: Json;
}) | (Envelope & {
    kind: 'response';
    id: number;
    ok: false;
    error: ProviderErrorBody;
}) | (Envelope & {
    kind: 'event';
    name: EventName;
    data?: Json;
});
/** Stamp a message with the protocol name and version. */
export declare function stamp<T extends {
    kind: string;
}>(body: T): Envelope & T;
/** True when `data` is a message the CLIENT sends (the shape only; the receiver has already checked who sent it). */
export declare function isClientMessage(data: unknown): data is ClientMessage;
/** True when `data` is a message the POPUP sends (the shape only). */
export declare function isPopupMessage(data: unknown): data is PopupMessage;
export declare const MAX_PARAMS_JSON = 100000;
/** Is this request worth passing on? Returns the reason it is not, or undefined when it is fine. Pure: the same check runs on the client and in the popup. */
export declare function validateMethod(method: unknown, params: unknown): string | undefined;
/** Narrow an event name received over the wire. */
export declare function isEventName(name: unknown): name is EventName;
export {};
