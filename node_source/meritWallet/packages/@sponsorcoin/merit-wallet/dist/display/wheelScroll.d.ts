/** The Mouse Scroll slider: percent of the browser's own wheel distance. 100 = the browser's own speed (the wallet takes nothing over). */
export declare const MOUSE_SCROLL_MIN = 10;
export declare const MOUSE_SCROLL_MAX = 200;
/** The wheel was too fast, so the wallet starts at half speed. */
export declare const MOUSE_SCROLL_DEFAULT = 50;
/** One wheel event's distance in pixels. deltaMode: 0 pixels, 1 lines, 2 pages. */
export declare function wheelPixels(delta: number, deltaMode: number, pageSize: number): number;
/** How far to scroll for a wheel distance at a Mouse Scroll percent. */
export declare function scaledWheelPixels(pixels: number, percent: number): number;
export interface ScrollBox {
    scrollTop: number;
    scrollLeft: number;
    scrollHeight: number;
    scrollWidth: number;
    clientHeight: number;
    clientWidth: number;
    parentElement: ScrollBox | null;
}
/** Can this box move in the direction of `delta` along the axis (not already at that end)? */
export declare function canMove(box: ScrollBox, axis: 'y' | 'x', delta: number): boolean;
/**
 * The nearest box, from `start` up to (and including) `root`, that scrolls on the axis and can still move in the direction of `delta`. A box that scrolls but is at its end is skipped, so the wheel goes on to the next one, as it does in a browser.
 * `overflowOf` reads the box's computed overflow for the axis.
 */
export declare function scrollableFrom(start: ScrollBox | null, root: ScrollBox, axis: 'y' | 'x', delta: number, overflowOf: (box: ScrollBox, axis: 'y' | 'x') => string): ScrollBox | null;
/** Moves a box at once (the default, and what the older tests use). The wallet passes a smooth mover instead (createSmoothScroller). */
export declare function directScroll(box: ScrollBox, axis: 'y' | 'x', step: number): void;
type Frame = (now: number) => void;
/**
 * Smooth wheel scrolling (owner: "the mouse scrolls in chunks while the scroll bar is smooth"): setting a scroll position in one jump per wheel notch looks like steps. Instead each notch moves a TARGET, and every frame the box eases a fraction of the way to it,
 * so a notch glides over a fraction of a second and several notches in a row run together. `schedule` and `cancel` are requestAnimationFrame and cancelAnimationFrame (passed in, so this is tested with a fake clock).
 * If something else moved the box meanwhile (the scroll bar, a keyboard), the glide starts again from where the box is. A target is kept inside the box's own range.
 */
export declare function createSmoothScroller(schedule: (frame: Frame) => number, cancel: (id: number) => void, tauMs?: number): {
    scrollBy(box: ScrollBox, axis: 'y' | 'x', step: number): void;
    stop(): void;
};
export interface WheelLike {
    deltaX: number;
    deltaY: number;
    deltaMode: number;
    ctrlKey: boolean;
    metaKey: boolean;
    target: unknown;
    preventDefault(): void;
}
/**
 * The wheel rule for one event. Returns true when the wallet scrolled something itself (and the browser's own scroll was cancelled).
 * `screenPixelsPerUnit` says how many screen pixels one scroll unit of the box is (1 for a box that is not zoomed).
 * Left alone: a pinch (Ctrl or Meta), no movement, 100% (the browser's own speed), or nothing inside the wallet that can still move.
 */
export declare function handleWheel(event: WheelLike, root: ScrollBox, percent: number, overflowOf: (box: ScrollBox, axis: 'y' | 'x') => string, screenPixelsPerUnit?: (box: ScrollBox, axis: 'y' | 'x') => number, apply?: (box: ScrollBox, axis: 'y' | 'x', step: number) => void): boolean;
export {};
