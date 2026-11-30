// File: platform/wheelDevice.ts
//
// 2026-11-29: the browser-facing parts of the Mouse Scroll size. The platform folder is the wallet's adapter to the device (the platform boundary test allows window and the like here and nowhere else in src/), so the three things the wheel code needs from the browser live here:
// a box's computed overflow, how many screen pixels one scroll unit of a box is (the wallet is drawn with CSS zoom), and the animation frame clock. display/mouseScroll.tsx and display/wheelScroll.ts hold no device access of their own.
import type { ScrollBox } from '../display/wheelScroll';

/** The computed overflow of a box on an axis ('auto' and 'scroll' scroll). */
export function overflowOf(box: ScrollBox, axis: 'y' | 'x'): string {
  const style = getComputedStyle(box as unknown as Element);
  return axis === 'y' ? style.overflowY : style.overflowX;
}

/** How many SCREEN pixels one scroll unit of the box is: 1 normally, but a wallet drawn with CSS zoom has units smaller or larger than a screen pixel. */
export function screenPixelsPerUnit(box: ScrollBox, axis: 'y' | 'x'): number {
  const el = box as unknown as HTMLElement;
  const size = axis === 'y' ? el.offsetHeight : el.offsetWidth;
  const rect = el.getBoundingClientRect();
  return size > 0 ? (axis === 'y' ? rect.height : rect.width) / size : 1;
}

/** The animation frame clock (requestAnimationFrame and cancelAnimationFrame). */
export function animationFrames(): { schedule: (frame: (now: number) => void) => number; cancel: (id: number) => void } {
  return {
    schedule: (frame) => window.requestAnimationFrame(frame),
    cancel: (id) => window.cancelAnimationFrame(id),
  };
}
