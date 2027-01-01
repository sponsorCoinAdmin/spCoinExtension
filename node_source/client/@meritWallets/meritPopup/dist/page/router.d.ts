import { type Json, type ProviderErrorBody } from '../protocol.js';
export type Handler = (params: Json | undefined) => Json | undefined | Promise<Json | undefined>;
export type Handlers = Record<string, Handler>;
export type RouteResult = {
    ok: true;
    result?: Json;
} | {
    ok: false;
    error: ProviderErrorBody;
};
export declare function routeRequest(handlers: Handlers, method: unknown, params: unknown): Promise<RouteResult>;
