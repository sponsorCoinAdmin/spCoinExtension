// File: src/page/router.ts
//
// 2026-11-29 (docs/design/embeddedWalletSecurity.txt section 8): the popup's request table. One handler per provider method; a method with no handler is answered 4200, and an error thrown inside a handler is answered with a generic message (internals never cross the window).
// The skeleton registers NO signing, connecting or sending handler. Those come only with the confirmation policy (section 8), each one asking the user inside the popup.
import { MeritProviderError, PROVIDER_ERRORS, validateMethod, type Json, type ProviderErrorBody } from '../protocol.js';

export type Handler = (params: Json | undefined) => Json | undefined | Promise<Json | undefined>;
export type Handlers = Record<string, Handler>;

export type RouteResult = { ok: true; result?: Json } | { ok: false; error: ProviderErrorBody };

export async function routeRequest(handlers: Handlers, method: unknown, params: unknown): Promise<RouteResult> {
  const problem = validateMethod(method, params);
  if (problem) return { ok: false, error: new MeritProviderError(PROVIDER_ERRORS.INVALID_PARAMS, problem).toBody() };
  const handler = Object.prototype.hasOwnProperty.call(handlers, method as string) ? handlers[method as string] : undefined;
  if (!handler) return { ok: false, error: new MeritProviderError(PROVIDER_ERRORS.UNSUPPORTED_METHOD, `The wallet does not support ${String(method)}`).toBody() };
  try {
    const result = await handler(params as Json | undefined);
    return { ok: true, ...(result !== undefined ? { result } : {}) };
  } catch (error) {
    if (error instanceof MeritProviderError) return { ok: false, error: error.toBody() };
    return { ok: false, error: new MeritProviderError(PROVIDER_ERRORS.INTERNAL, 'The wallet could not complete the request').toBody() };
  }
}
