import React from 'react';
import { MOUSE_SCROLL_DEFAULT } from './wheelScroll';
/** Provides the wallet's Mouse Scroll percent to everything below it (outside a provider: 100, the browser's own speed). */
export declare function MouseScrollProvider({ percent, children }: {
    percent: number;
    children?: React.ReactNode;
}): React.ReactElement;
export declare function useMouseScrollPercent(): number;
/**
 * A ref callback for the element whose scrolling areas the Mouse Scroll size governs. The listener must not be passive: it cancels the browser's own scroll in the areas it takes over, and glides them instead.
 * It reads the latest percent each time, so the slider takes effect at once.
 */
export declare function useWheelScroll(percent: number): (element: HTMLElement | null) => void;
export { MOUSE_SCROLL_DEFAULT };
