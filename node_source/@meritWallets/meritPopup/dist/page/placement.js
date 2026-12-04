// File: src/page/placement.ts
//
// 2026-11-29 (owner: "open the popup, center it, fix it to a location in the window, make it look like part of the page"): where the popup window sits. The client says where on the SCREEN the wallet's content should be (the placeholder on its page); the popup measures its own title and address bars and moves and resizes ITSELF so the content lands exactly there. A window may move itself; no page can move a window on another origin.
// Pure: no window access here (the caller passes the measurements), so it is tested without a browser.
export const PLACE_LIMITS = { minWidth: 320, maxWidth: 520, minHeight: 480, maxHeight: 1000 };
const finite = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 100000;
/** A rectangle from a message, or undefined when it is not four sane numbers. Width and height are limited to the sizes the wallet allows. */
export function parseRect(value) {
    const r = value;
    if (!r || typeof r !== 'object')
        return undefined;
    if (!finite(r.left) || !finite(r.top) || !finite(r.width) || !finite(r.height) || r.width <= 0 || r.height <= 0)
        return undefined;
    const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
    return { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(clamp(r.width, PLACE_LIMITS.minWidth, PLACE_LIMITS.maxWidth)), height: Math.round(clamp(r.height, PLACE_LIMITS.minHeight, PLACE_LIMITS.maxHeight)) };
}
/**
 * The OUTER window frame that puts the window's content at `rect`. The side and bottom borders are half of (outerWidth - innerWidth) each; everything else of (outerHeight - innerHeight) is the title and address bars above the content.
 * The frame is kept on the screen.
 */
export function outerFrameFor(rect, measure, screen) {
    const dx = Math.max(0, measure.outerWidth - measure.innerWidth);
    const dy = Math.max(0, measure.outerHeight - measure.innerHeight);
    const border = dx / 2;
    const width = rect.width + dx;
    const height = rect.height + dy;
    const left = Math.min(Math.max(rect.left - border, screen.left), Math.max(screen.left, screen.left + screen.width - width));
    const top = Math.min(Math.max(rect.top - (dy - border), screen.top), Math.max(screen.top, screen.top + screen.height - height));
    return { left: Math.round(left), top: Math.round(top), width: Math.round(width), height: Math.round(height) };
}
