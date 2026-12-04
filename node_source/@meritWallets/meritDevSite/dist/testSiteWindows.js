// File: src/testSiteWindows.ts
//
// 2026-11-26 (owner: "make the spCoin logo open the panel with these exact specs"): opening a Test Sites window, the window log and the size calibration, kept in ONE place so the Config -> Test Sites section and the web app's spCoin logo open windows the same way, from the same saved settings.
import { DEFAULT_TEST_SITE, buildTestSiteUrl, calibrationFromMessage, requestedWindowWidth, testSiteOpenUrl, testSiteProblem, testSiteWindowFeatures } from './testSites';
const FORM_KEY = 'merit.testSites.v2';
// the window log that used to be kept here was removed (2026-11-30, owner); its saved copy is dropped on first use
const OLD_LOG_KEY = 'merit.popupLog.v1';
const CALIBRATION_KEY = 'merit.testSiteWindowCalibration.v4';
/** The last values used in the Test Sites form (this browser only); anything unreadable falls back to the defaults. */
export function readSavedTestSiteForm() {
    try {
        const raw = window.localStorage.getItem(FORM_KEY);
        if (!raw)
            return DEFAULT_TEST_SITE;
        return { ...DEFAULT_TEST_SITE, ...JSON.parse(raw) };
    }
    catch {
        return DEFAULT_TEST_SITE;
    }
}
export function saveTestSiteForm(form) {
    try {
        window.localStorage.setItem(FORM_KEY, JSON.stringify(form));
    }
    catch {
        /* storage unavailable: the values last for this page only */
    }
}
let calibration;
let calibrationRead = false;
const opened = {};
function loadCalibration() {
    if (!calibrationRead) {
        calibrationRead = true;
        try {
            const saved = window.localStorage.getItem(CALIBRATION_KEY);
            if (saved)
                calibration = JSON.parse(saved);
        }
        catch {
            /* measured again */
        }
    }
    return calibration;
}
/** Listens (once per page) for what a window we opened reports: where it landed (the size calibration). */
let installed = false;
export function installTestSiteListener() {
    if (installed || typeof window === 'undefined')
        return;
    installed = true;
    try {
        window.localStorage.removeItem(OLD_LOG_KEY);
    }
    catch { /* storage unavailable */ }
    window.addEventListener('message', (event) => {
        const measured = calibrationFromMessage(event.data);
        if (!measured)
            return;
        calibration = measured;
        calibrationRead = true;
        try {
            window.localStorage.setItem(CALIBRATION_KEY, JSON.stringify(measured));
        }
        catch {
            /* kept for this page only */
        }
    });
}
/**
 * TEMPORARY (2026-11-29 bridge): the old way to open a test site, a plain window.open with a calibrated size. Replaced by meritPopup (testSiteOpen.ts); delete this function and the calibration when nothing uses via: 'window'.
 * Opens the test site the form describes, once, at the best-estimated size.
 * The window opened last for the same port is closed first and every window gets its own name (a window.open with the name of a window still open reuses that window and keeps its size).
 * Returns null when the fields are not valid or the browser blocked the window.
 */
export function openLegacyTestSiteWindow(form) {
    installTestSiteListener();
    const url = buildTestSiteUrl(form);
    if (!url || testSiteProblem(form))
        return null;
    const ratio = window.devicePixelRatio || 1;
    const known = loadCalibration();
    const requested = requestedWindowWidth(Number(form.width), ratio, known);
    const features = testSiteWindowFeatures(form, window.screen.availHeight, ratio, known);
    const oid = String(Date.now());
    const link = testSiteOpenUrl(form, requested, oid) ?? url;
    try {
        const previous = opened[form.port || 'default'];
        if (previous && !previous.closed)
            previous.close();
    }
    catch {
        /* a window that cannot be closed is left alone */
    }
    const win = window.open(link, `merit-test-site-${form.port || 'default'}-${oid}`, features);
    opened[form.port || 'default'] = win;
    return win;
}
