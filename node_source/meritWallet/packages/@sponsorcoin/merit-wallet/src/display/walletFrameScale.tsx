// File: display/walletFrameScale.tsx
//
// 2026-11-22 (owner: Display Size in every Merit wallet: extension, web app, sponsorcoin.org). The browser host scales its whole page (meritBrowser/displayScale.ts) and passes its own slider as configDisplaySizeContent. Every other host (the extension side panel,
// the web app's popup) passes none, so the wallet supplies the same slider itself and scales its OWN frame with CSS zoom. The frame's width and height limits are divided by the scale first, so the frame keeps its size on screen and its contents grow (like browser zoom).
import React, { useCallback, useState } from 'react';
import { DisplaySizePanel, DisplayScaleProvider } from '@sponsorcoin/spcoin-panels';
import { usePlatform } from '../platform/platform';
import { MOUSE_SCROLL_DEFAULT, MOUSE_SCROLL_MAX, MOUSE_SCROLL_MIN } from './wheelScroll';

const KEY = 'merit.walletFrameScale.v2';
const OLD_KEY = 'merit.walletFrameScale.v1';
/** 2026-11-25 (owner): the screen the wallet drew at 83% is now 100%. The frame's zoom is the slider's percent times this factor, so 100% looks as 83% looked. A size saved under the old key (v1) is converted so the wallet looks the same. */
export const FRAME_BASE_FACTOR = 0.83;
const TABLE_KEY = 'merit.tableDataScale.v1';
// 2026-11-25 (owner): all three size bars (Display, Data Table, Meta Table) run from 50% to 200%
export const FRAME_SCALE_MIN = 50;
export const FRAME_SCALE_MAX = 200;
const META_KEY = 'merit.metaTableScale.v1';
const PANEL_KEY = 'merit.panelSizeScale.v1';
const MESSAGE_KEY = 'merit.messagePanelsScale.v1';
const MOUSE_SCROLL_KEY = 'merit.mouseScrollScale.v1';
export const META_SCALE_MIN = 50;
export const META_SCALE_MAX = 200;
export const PANEL_SCALE_MIN = 50;
export const PANEL_SCALE_MAX = 200;
export const MESSAGE_SCALE_MIN = 50;
export const MESSAGE_SCALE_MAX = 200;
export const TABLE_SCALE_MIN = 50;
export const TABLE_SCALE_MAX = 200;

// 2026-11-26 (owner): the browser-zoom compensation reads the device (window, matchMedia), so it lives in the platform folder, the wallet's injected adapter; re-exported here for the frame and the hosts
import { REFERENCE_PIXEL_RATIO, browserZoomCompensation, useBrowserZoomCompensation } from '../platform/browserZoom';
export { REFERENCE_PIXEL_RATIO, browserZoomCompensation, useBrowserZoomCompensation };

function parse(raw: string | null, min: number, max: number, fallback = 100): number {
  const n = Number(raw);
  return raw !== null && Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}

/** The saved scale lives in the platform's own preference store (the wallet never touches the device itself). */
export function useWalletFrameScale(): { percent: number; setPercent(next: number): void } {
  const { storage } = usePlatform();
  const [percent, set] = useState<number>(() => {
    const saved = storage.get(KEY);
    if (saved !== null && saved !== undefined) return parse(saved, FRAME_SCALE_MIN, FRAME_SCALE_MAX);
    const old = Number(storage.get(OLD_KEY));
    return storage.get(OLD_KEY) != null && Number.isFinite(old) ? Math.min(FRAME_SCALE_MAX, Math.max(FRAME_SCALE_MIN, Math.round(old / FRAME_BASE_FACTOR))) : 100;
  });
  const setPercent = useCallback((next: number) => {
    set(next);
    storage.set(KEY, String(next));
  }, [storage]);
  return { percent, setPercent };
}

export function frameScaleControl(scale: { percent: number; setPercent(next: number): void }): React.ReactNode {
  return React.createElement(DisplaySizePanel, { percent: scale.percent, onPercentChange: scale.setPercent, defaultPercent: 100, min: FRAME_SCALE_MIN, max: FRAME_SCALE_MAX });
}

/** The Data Table Size (the tables' own zoom; renamed from Table Data Size 2026-11-24, owner), kept in the platform's preference store; 100 = as designed. */
export function useTableDataScale(): { percent: number; setPercent(next: number): void } {
  const { storage } = usePlatform();
  const [percent, set] = useState<number>(() => parse(storage.get(TABLE_KEY), TABLE_SCALE_MIN, TABLE_SCALE_MAX));
  const setPercent = useCallback((next: number) => {
    set(next);
    storage.set(TABLE_KEY, String(next));
  }, [storage]);
  return { percent, setPercent };
}

export function tableScaleControl(scale: { percent: number; setPercent(next: number): void }): React.ReactNode {
  return React.createElement(DisplaySizePanel, { percent: scale.percent, onPercentChange: scale.setPercent, defaultPercent: 100, min: TABLE_SCALE_MIN, max: TABLE_SCALE_MAX, title: 'Data Table Size', panelId: 'TABLE_DATA_SIZE_PANEL' });
}

/** 2026-11-26 (owner): the Panel Size (the trading panels: sell, swap arrow, buy and Uniswap), kept in the platform's preference store; 100 = as designed. */
export function usePanelSizeScale(): { percent: number; setPercent(next: number): void } {
  const { storage } = usePlatform();
  const [percent, set] = useState<number>(() => parse(storage.get(PANEL_KEY), PANEL_SCALE_MIN, PANEL_SCALE_MAX));
  const setPercent = useCallback((next: number) => {
    set(next);
    storage.set(PANEL_KEY, String(next));
  }, [storage]);
  return { percent, setPercent };
}

export function panelSizeScaleControl(scale: { percent: number; setPercent(next: number): void }): React.ReactNode {
  return React.createElement(DisplaySizePanel, { percent: scale.percent, onPercentChange: scale.setPercent, defaultPercent: 100, min: PANEL_SCALE_MIN, max: PANEL_SCALE_MAX, title: 'Panel Size', panelId: 'PANEL_SIZE_PANEL' });
}

/** 2026-11-29 (owner): the Message Panels size (the message panel and the ladybug log, with the errors and transactions they show), kept in the platform's preference store; 100 = as designed. */
export function useMessagePanelsScale(): { percent: number; setPercent(next: number): void } {
  const { storage } = usePlatform();
  const [percent, set] = useState<number>(() => parse(storage.get(MESSAGE_KEY), MESSAGE_SCALE_MIN, MESSAGE_SCALE_MAX));
  const setPercent = useCallback((next: number) => {
    set(next);
    storage.set(MESSAGE_KEY, String(next));
  }, [storage]);
  return { percent, setPercent };
}

export function messagePanelsScaleControl(scale: { percent: number; setPercent(next: number): void }): React.ReactNode {
  return React.createElement(DisplaySizePanel, { percent: scale.percent, onPercentChange: scale.setPercent, defaultPercent: 100, min: MESSAGE_SCALE_MIN, max: MESSAGE_SCALE_MAX, title: 'Message Panels', panelId: 'MESSAGE_PANELS_SIZE_PANEL' });
}

/** 2026-11-29 (owner: the mouse wheel was too aggressive): the Mouse Scroll size, how far the wheel moves the wallet's panels as a percent of the browser's own distance. Starts at half speed (MOUSE_SCROLL_DEFAULT); 100 = the browser's own. */
export function useMouseScrollScale(): { percent: number; setPercent(next: number): void } {
  const { storage } = usePlatform();
  const [percent, set] = useState<number>(() => parse(storage.get(MOUSE_SCROLL_KEY), MOUSE_SCROLL_MIN, MOUSE_SCROLL_MAX, MOUSE_SCROLL_DEFAULT));
  const setPercent = useCallback((next: number) => {
    set(next);
    storage.set(MOUSE_SCROLL_KEY, String(next));
  }, [storage]);
  return { percent, setPercent };
}

export function mouseScrollScaleControl(scale: { percent: number; setPercent(next: number): void }): React.ReactNode {
  return React.createElement(DisplaySizePanel, { percent: scale.percent, onPercentChange: scale.setPercent, defaultPercent: MOUSE_SCROLL_DEFAULT, min: MOUSE_SCROLL_MIN, max: MOUSE_SCROLL_MAX, title: 'Mouse Scroll', panelId: 'MOUSE_SCROLL_PANEL' });
}

/** 2026-11-24 (owner): the Meta Table Size (the detail screens' meta tables), kept in the platform's preference store; 100 = as designed. */
export function useMetaTableScale(): { percent: number; setPercent(next: number): void } {
  const { storage } = usePlatform();
  const [percent, set] = useState<number>(() => parse(storage.get(META_KEY), META_SCALE_MIN, META_SCALE_MAX));
  const setPercent = useCallback((next: number) => {
    set(next);
    storage.set(META_KEY, String(next));
  }, [storage]);
  return { percent, setPercent };
}

export function metaTableScaleControl(scale: { percent: number; setPercent(next: number): void }): React.ReactNode {
  return React.createElement(DisplaySizePanel, { percent: scale.percent, onPercentChange: scale.setPercent, defaultPercent: 100, min: META_SCALE_MIN, max: META_SCALE_MAX, title: 'Meta Table Size', panelId: 'META_TABLE_SIZE_PANEL' });
}

/**
 * 2026-11-24 (owner: pinch on a header bar changes the Display Size): when the wallet scales its OWN frame (the host gave no Display Size slider), it provides that scale to the header bars; when a host owns the scale (the browser page), the host's provider is left alone.
 */
export function OwnDisplayScale({ own, scale, children }: { own: boolean; scale: { percent: number; setPercent(next: number): void }; children: React.ReactNode }): React.ReactElement {
  if (!own) return React.createElement(React.Fragment, null, children);
  return React.createElement(DisplayScaleProvider, { percent: scale.percent, onChange: scale.setPercent, min: FRAME_SCALE_MIN, max: FRAME_SCALE_MAX }, children);
}
