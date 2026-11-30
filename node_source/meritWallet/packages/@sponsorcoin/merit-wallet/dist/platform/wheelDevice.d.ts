import type { ScrollBox } from '../display/wheelScroll';
/** The computed overflow of a box on an axis ('auto' and 'scroll' scroll). */
export declare function overflowOf(box: ScrollBox, axis: 'y' | 'x'): string;
/** How many SCREEN pixels one scroll unit of the box is: 1 normally, but a wallet drawn with CSS zoom has units smaller or larger than a screen pixel. */
export declare function screenPixelsPerUnit(box: ScrollBox, axis: 'y' | 'x'): number;
/** The animation frame clock (requestAnimationFrame and cancelAnimationFrame). */
export declare function animationFrames(): {
    schedule: (frame: (now: number) => void) => number;
    cancel: (id: number) => void;
};
