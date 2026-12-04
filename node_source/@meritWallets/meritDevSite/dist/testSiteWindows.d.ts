import { type TestSiteForm } from './testSites';
/** The last values used in the Test Sites form (this browser only); anything unreadable falls back to the defaults. */
export declare function readSavedTestSiteForm(): TestSiteForm;
export declare function saveTestSiteForm(form: TestSiteForm): void;
export declare function installTestSiteListener(): void;
/**
 * TEMPORARY (2026-11-29 bridge): the old way to open a test site, a plain window.open with a calibrated size. Replaced by meritPopup (testSiteOpen.ts); delete this function and the calibration when nothing uses via: 'window'.
 * Opens the test site the form describes, once, at the best-estimated size.
 * The window opened last for the same port is closed first and every window gets its own name (a window.open with the name of a window still open reuses that window and keeps its size).
 * Returns null when the fields are not valid or the browser blocked the window.
 */
export declare function openLegacyTestSiteWindow(form: TestSiteForm): Window | null;
