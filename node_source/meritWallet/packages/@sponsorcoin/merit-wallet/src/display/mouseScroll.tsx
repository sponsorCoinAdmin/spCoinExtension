// File: display/mouseScroll.tsx
//
// 2026-11-29 (owner: the Mouse Scroll slider): the React side of the wheel speed. The wallet frame and the ladybug log (which draws in a portal, outside the frame) each attach one wheel listener through useWheelScroll; the percent comes from the wallet's saved Mouse Scroll size
// (walletFrameScale.tsx) and reaches the ladybug panel through this context. The rules are in wheelScroll.ts; everything that touches the browser (computed styles, measuring, the frame clock) is in platform/wheelDevice.ts, the wallet's adapter to the device.
import React, { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import { MOUSE_SCROLL_DEFAULT, createSmoothScroller, handleWheel, type ScrollBox } from './wheelScroll';
import { animationFrames, overflowOf, screenPixelsPerUnit } from '../platform/wheelDevice';

const MouseScrollContext = createContext<number>(100);

/** Provides the wallet's Mouse Scroll percent to everything below it (outside a provider: 100, the browser's own speed). */
export function MouseScrollProvider({ percent, children }: { percent: number; children?: React.ReactNode }): React.ReactElement {
  return React.createElement(MouseScrollContext.Provider, { value: percent }, children);
}

export function useMouseScrollPercent(): number {
  return useContext(MouseScrollContext);
}

/**
 * A ref callback for the element whose scrolling areas the Mouse Scroll size governs. The listener must not be passive: it cancels the browser's own scroll in the areas it takes over, and glides them instead.
 * It reads the latest percent each time, so the slider takes effect at once.
 */
export function useWheelScroll(percent: number): (element: HTMLElement | null) => void {
  const latest = useRef(percent);
  latest.current = percent;
  const cleanup = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => cleanup.current?.(), []);
  return useCallback((element: HTMLElement | null) => {
    cleanup.current?.();
    cleanup.current = undefined;
    if (!element) return;
    // one smooth mover per element: a wheel notch glides, it does not jump
    const frames = animationFrames();
    const smooth = createSmoothScroller(frames.schedule, frames.cancel);
    const onWheel = (event: WheelEvent) => {
      handleWheel(event, element as unknown as ScrollBox, latest.current, overflowOf, screenPixelsPerUnit, (box, axis, step) => smooth.scrollBy(box, axis, step));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    cleanup.current = () => {
      element.removeEventListener('wheel', onWheel);
      smooth.stop();
    };
  }, []);
}

export { MOUSE_SCROLL_DEFAULT };
