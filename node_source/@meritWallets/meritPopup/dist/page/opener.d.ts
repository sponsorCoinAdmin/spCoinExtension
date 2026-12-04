import { type EventName, type Json } from '../protocol.js';
import { type ClientConfig } from '../config.js';
import type { ClientRecord } from '../registry.js';
import { type Handlers } from './router.js';
import { type ScreenRect } from './placement.js';
export interface OpenerWindow {
    postMessage(data: unknown, targetOrigin: string): void;
    readonly closed: boolean;
}
export interface PageMessageEvent {
    data: unknown;
    origin: string;
    source: unknown;
}
export interface PageEnv {
    /** window.opener, or null when the page was not opened by another page. */
    opener: OpenerWindow | null;
    addEventListener(type: 'message', listener: (event: PageMessageEvent) => void): void;
    removeEventListener(type: 'message', listener: (event: PageMessageEvent) => void): void;
    setInterval(handler: () => void, ms: number): unknown;
    clearInterval(handle: unknown): void;
    setTimeout(handler: () => void, ms: number): unknown;
    clearTimeout(handle: unknown): void;
}
export interface Session {
    /** The page that opened the wallet (its origin is on the record's list). */
    readonly origin: string;
    readonly clientId: string;
    readonly config: () => ClientConfig;
    /** Tell the client page something happened. */
    emit(name: EventName, data?: Json): void;
    /** Stop listening. */
    end(): void;
}
export type InitResult = {
    mode: 'standalone';
    reason: string;
} | {
    mode: 'embedded';
    session: Session;
};
export interface AwaitOptions {
    record: ClientRecord;
    handlers: Handlers;
    timeoutMs?: number;
    env: PageEnv;
    /** Called with each accepted config (the first, then after every patch applied). */
    onConfig?: (config: ClientConfig) => void;
    /** The client asked the window to sit at a place on the screen (already checked to be a sane rectangle). */
    onPlace?: (rect: ScreenRect) => void;
    /** The client asked to end the session, or the opener went away. */
    onEnd?: () => void;
}
export declare function awaitOpenerInit({ record, handlers, timeoutMs, env, onConfig, onPlace, onEnd }: AwaitOptions): Promise<InitResult>;
