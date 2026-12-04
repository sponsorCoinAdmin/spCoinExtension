// File: src/page/index.ts
// The popup page's entry: what runs on the wallet origin we host.
export { mountMeritPopupPage } from './mount.js';
export { awaitOpenerInit } from './opener.js';
export { routeRequest } from './router.js';
export { applyTheme } from './theme.js';
export { parseRect, outerFrameFor } from './placement.js';
export { verifyClientRecord, loadClientRecord, parseClientRecord, checkRecordUsable } from '../registry.js';
export { validateConfig, mergeConfig } from '../config.js';
