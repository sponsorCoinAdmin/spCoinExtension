// File: display/wheelScroll.ts
//
// 2026-11-29 (owner: "the mouse sensitivity is too aggressive on scrolling the panels ... add a mouse scroll sensitivity scale at the bottom of the config display panel"): the mouse wheel's speed inside the wallet.
// A wheel notch moves a browser's scroll by about 100 px, which is far for the wallet's short panels. The wallet takes over the wheel ONLY where one of its own scrolling areas would use it: it scrolls that area by the wheel's distance times the Mouse Scroll percent. Anywhere else (the page around the wallet, an area that is already at its end, a pinch-zoom with Ctrl) the browser does what it always did.
// No imports: the DOM work is passed in, so the rules are tested without a browser.

/** The Mouse Scroll slider: percent of the browser's own wheel distance. 100 = the browser's own speed (the wallet takes nothing over). */
export const MOUSE_SCROLL_MIN = 10;
export const MOUSE_SCROLL_MAX = 200;
/** The wheel was too fast, so the wallet starts at half speed. */
export const MOUSE_SCROLL_DEFAULT = 50;

/** One wheel event's distance in pixels. deltaMode: 0 pixels, 1 lines, 2 pages. */
export function wheelPixels(delta: number, deltaMode: number, pageSize: number): number {
  if (deltaMode === 1) return delta * 40;
  if (deltaMode === 2) return delta * pageSize;
  return delta;
}

/** How far to scroll for a wheel distance at a Mouse Scroll percent. */
export function scaledWheelPixels(pixels: number, percent: number): number {
  return (pixels * percent) / 100;
}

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
export function canMove(box: ScrollBox, axis: 'y' | 'x', delta: number): boolean {
  if (delta === 0) return false;
  const position = axis === 'y' ? box.scrollTop : box.scrollLeft;
  const room = (axis === 'y' ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth);
  if (room <= 1) return false;
  return delta < 0 ? position > 0 : position < room - 1;
}

/**
 * The nearest box, from `start` up to (and including) `root`, that scrolls on the axis and can still move in the direction of `delta`. A box that scrolls but is at its end is skipped, so the wheel goes on to the next one, as it does in a browser.
 * `overflowOf` reads the box's computed overflow for the axis.
 */
export function scrollableFrom(start: ScrollBox | null, root: ScrollBox, axis: 'y' | 'x', delta: number, overflowOf: (box: ScrollBox, axis: 'y' | 'x') => string): ScrollBox | null {
  for (let box: ScrollBox | null = start; box; box = box === root ? null : box.parentElement) {
    const overflow = overflowOf(box, axis);
    if ((overflow === 'auto' || overflow === 'scroll') && canMove(box, axis, delta)) return box;
  }
  return null;
}

/** Moves a box at once (the default, and what the older tests use). The wallet passes a smooth mover instead (createSmoothScroller). */
export function directScroll(box: ScrollBox, axis: 'y' | 'x', step: number): void {
  if (axis === 'y') box.scrollTop += step;
  else box.scrollLeft += step;
}

type Frame = (now: number) => void;

/**
 * Smooth wheel scrolling (owner: "the mouse scrolls in chunks while the scroll bar is smooth"): setting a scroll position in one jump per wheel notch looks like steps. Instead each notch moves a TARGET, and every frame the box eases a fraction of the way to it,
 * so a notch glides over a fraction of a second and several notches in a row run together. `schedule` and `cancel` are requestAnimationFrame and cancelAnimationFrame (passed in, so this is tested with a fake clock).
 * If something else moved the box meanwhile (the scroll bar, a keyboard), the glide starts again from where the box is. A target is kept inside the box's own range.
 */
export function createSmoothScroller(schedule: (frame: Frame) => number, cancel: (id: number) => void, tauMs = 70): { scrollBy(box: ScrollBox, axis: 'y' | 'x', step: number): void; stop(): void } {
  type Axis = { pos: number; target: number | null };
  const states = new Map<ScrollBox, { y: Axis; x: Axis; last: number | null }>();
  let id: number | null = null;
  const range = (box: ScrollBox, axis: 'y' | 'x') => Math.max(0, axis === 'y' ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth);
  const read = (box: ScrollBox, axis: 'y' | 'x') => (axis === 'y' ? box.scrollTop : box.scrollLeft);
  const write = (box: ScrollBox, axis: 'y' | 'x', value: number) => {
    if (axis === 'y') box.scrollTop = value;
    else box.scrollLeft = value;
  };

  const frame: Frame = (now) => {
    id = null;
    for (const [box, state] of states) {
      const dt = state.last === null ? 16 : Math.min(50, Math.max(1, now - state.last));
      state.last = now;
      for (const axis of ['y', 'x'] as const) {
        const a = state[axis];
        if (a.target === null) continue;
        const diff = a.target - a.pos;
        if (Math.abs(diff) < 0.4) {
          a.pos = a.target;
          a.target = null;
        } else {
          a.pos += diff * (1 - Math.exp(-dt / tauMs));
        }
        write(box, axis, a.pos);
      }
      if (state.y.target === null && state.x.target === null) states.delete(box);
    }
    if (states.size > 0) id = schedule(frame);
  };

  return {
    scrollBy(box, axis, step) {
      let state = states.get(box);
      if (!state) {
        state = { y: { pos: box.scrollTop, target: null }, x: { pos: box.scrollLeft, target: null }, last: null };
        states.set(box, state);
      }
      const a = state[axis];
      const here = read(box, axis);
      // another mover (the scroll bar, the keyboard) has moved the box: start from where it is now. A small difference is the browser rounding the position.
      if (a.target === null || Math.abs(here - a.pos) > 1.5) {
        a.pos = here;
        a.target = here;
      }
      a.target = Math.min(range(box, axis), Math.max(0, a.target + step));
      if (id === null) {
        state.last = null;
        id = schedule(frame);
      }
    },
    stop() {
      if (id !== null) cancel(id);
      id = null;
      states.clear();
    },
  };
}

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
export function handleWheel(event: WheelLike, root: ScrollBox, percent: number, overflowOf: (box: ScrollBox, axis: 'y' | 'x') => string, screenPixelsPerUnit: (box: ScrollBox, axis: 'y' | 'x') => number = () => 1, apply: (box: ScrollBox, axis: 'y' | 'x', step: number) => void = directScroll): boolean {
  if (event.ctrlKey || event.metaKey || percent === 100) return false;
  const start = event.target as ScrollBox | null;
  let took = false;
  for (const axis of ['y', 'x'] as const) {
    const delta = axis === 'y' ? event.deltaY : event.deltaX;
    if (delta === 0) continue;
    const box = scrollableFrom(start, root, axis, delta, overflowOf);
    if (!box) continue;
    const pageSize = axis === 'y' ? box.clientHeight : box.clientWidth;
    // the wheel's distance is in SCREEN pixels, a box's scroll units are its own (a wallet drawn with CSS zoom has a different size for each): divide by how many screen pixels one unit is
    const unit = screenPixelsPerUnit(box, axis);
    const step = scaledWheelPixels(wheelPixels(delta, event.deltaMode, pageSize), percent) / (Number.isFinite(unit) && unit > 0 ? unit : 1);
    apply(box, axis, step);
    took = true;
  }
  if (took) event.preventDefault();
  return took;
}
