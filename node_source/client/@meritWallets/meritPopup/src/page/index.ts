// File: src/page/index.ts
// The popup page's entry: what runs on the wallet origin we host.
export { mountMeritPopupPage } from './mount.js';
export type { MountPopupOptions } from './mount.js';
export { awaitOpenerInit } from './opener.js';
export type { Session, InitResult, PageEnv, AwaitOptions } from './opener.js';
export { routeRequest } from './router.js';
export type { Handler, Handlers, RouteResult } from './router.js';
export { applyTheme } from './theme.js';
export { parseRect, outerFrameFor } from './placement.js';
export type { ScreenRect } from './placement.js';
export type { StyleTarget } from './theme.js';
export { verifyClientRecord, loadClientRecord, parseClientRecord, checkRecordUsable } from '../registry.js';
export type { ClientRecord } from '../registry.js';
export { validateConfig, mergeConfig } from '../config.js';
