// File: src/client/popupFeatures.ts
//
// 2026-11-29 (docs/design/embeddedWalletSecurity.txt section 5.3): where and how big the wallet popup opens, so that on a desktop it feels like a page component.
// The rule: the wallet's own width (380 px), as tall as the screen allows (up to 720); beside the button that opened it when there is room (to its right, else to its left); otherwise centred over the page; always kept inside the screen. Pure: no imports.
// Note: the features never include noopener or noreferrer. The popup needs its opener to talk to the page.

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PlacementInput {
  /** Wanted size; clamped to a sensible range. */
  width?: number;
  height?: number;
  /** The button that opened the popup, in SCREEN coordinates. Omitted: centred over the page. */
  anchor?: Rect;
  /** The place the popup should COVER (a placeholder on the page, in SCREEN coordinates): the window takes its size and sits over it, so the wallet looks like part of the page. Wins over `anchor`. */
  cover?: Rect;
  /** The height of the popup window's own title and address bars, which sit above its content (an estimate; default 80). Only used with `cover`. */
  chrome?: number;
  /** The page's own window, in screen coordinates. */
  opener: Rect;
  /** The usable screen area. */
  screen: Rect;
}

export const DEFAULT_POPUP_WIDTH = 380;
export const DEFAULT_POPUP_HEIGHT = 720;
const MIN_WIDTH = 320;
const MAX_WIDTH = 520;
const MIN_HEIGHT = 480;
const MARGIN = 8;
export const DEFAULT_POPUP_CHROME = 80;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

export function popupPlacement({ width, height, anchor, cover, chrome, opener, screen }: PlacementInput): { width: number; height: number; left: number; top: number; features: string } {
  if (cover) {
    // content size = the placeholder's; the window sits `chrome` above it so its CONTENT lands on the placeholder
    const cw = Math.round(clamp(cover.width, MIN_WIDTH, Math.min(MAX_WIDTH, screen.width)));
    const ch = Math.round(clamp(cover.height, MIN_HEIGHT, Math.max(MIN_HEIGHT, screen.height - 2 * MARGIN)));
    const cl = Math.round(clamp(cover.left, screen.left + MARGIN, screen.left + screen.width - cw - MARGIN));
    const ct = Math.round(clamp(cover.top - (chrome ?? DEFAULT_POPUP_CHROME), screen.top + MARGIN, screen.top + screen.height - ch - MARGIN));
    return { width: cw, height: ch, left: cl, top: ct, features: `popup=yes,width=${cw},height=${ch},left=${cl},top=${ct},resizable=yes,scrollbars=yes` };
  }
  const w = Math.round(clamp(width ?? DEFAULT_POPUP_WIDTH, MIN_WIDTH, Math.min(MAX_WIDTH, screen.width)));
  const h = Math.round(clamp(height ?? DEFAULT_POPUP_HEIGHT, MIN_HEIGHT, Math.max(MIN_HEIGHT, screen.height - 2 * MARGIN)));
  let left: number;
  let top: number;
  if (anchor) {
    const right = anchor.left + anchor.width + MARGIN;
    const fitsRight = right + w <= screen.left + screen.width - MARGIN;
    left = fitsRight ? right : anchor.left - w - MARGIN;
    top = anchor.top - MARGIN;
  } else {
    left = opener.left + (opener.width - w) / 2;
    top = opener.top + (opener.height - h) / 2;
  }
  left = Math.round(clamp(left, screen.left + MARGIN, screen.left + screen.width - w - MARGIN));
  top = Math.round(clamp(top, screen.top + MARGIN, screen.top + screen.height - h - MARGIN));
  return { width: w, height: h, left, top, features: `popup=yes,width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes` };
}
