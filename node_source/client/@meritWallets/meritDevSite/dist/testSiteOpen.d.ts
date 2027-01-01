import { type TestSiteForm } from './testSites';
/**
 * Opens the test site the form describes. Through meritPopup the window is opened by the client script and the call returns null (the wallet is the session's, not a Window to hold);
 * through the old path it returns the window, or null when the fields are not valid or the browser blocked it.
 */
export declare function openTestSiteWindow(form: TestSiteForm): Window | null;
/** Opens the window the Config -> Test Sites section is set to (its saved values), for a button that is not in that section (the web app's spCoin logo). */
export declare function openSavedTestSiteWindow(): Window | null;
