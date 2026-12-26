// File: src/debug/DebugBug.tsx
//
// 2026-11-14 (owner: "a universal bug display ... an actual bug icon to the left of the recycle in the header ... red like a red lady bug ... turned on and off with a control panel setting at the bottom or by hot key <ctrl><alt>b"):
// the ladybug button for the header, its dump panel, the Config check box and the one hook that wires the hotkey and the error capture. The text itself comes from debugStore.ts, the same in every app.
'use client';

import { debugBugStyle, tableDataScaleZoomStyle, mergeStyle } from '@sponsorcoin/spcoin-common/styles';
import { useMessagePanelsScale, usePinchMessagePanels } from '@sponsorcoin/spcoin-panels';
import { rpcGateReport } from '../chain/rpcGate';
import { installRpcGate } from '../platform/rpcGateDevice';
import { existenceStatsReport, feedCacheReport, feedPrefetchReport, startupBundleDump, startupPicturesDump, telemetryDump, pictureLoadReport, profileReadReport, installFetchWatch, startupRequestsReport, installStartupRequestWatch } from '@sponsorcoin/spcoin-exchange-engine';
import { keyedCacheReport } from '@sponsorcoin/spcoin-feeds/shared';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import DialogPortal from '../DialogPortal';
import { useMouseScrollPercent, useWheelScroll } from '../display/mouseScroll';
import { usePlatform } from '../platform/platform';
import { meritDebug } from './debugStore';

const ENABLED_KEY = 'merit.debug.enabled.v1';
export const DEBUG_HOTKEY = 'ctrl+alt+b';

export const useDebugEnabled = (): boolean => useSyncExternalStore(meritDebug.subscribe, meritDebug.isEnabled, meritDebug.isEnabled);

/** Mount once, in the wallet: reads the saved switch, listens for the hotkey, and sends the page's errors and device facts to the store. */
export function useDebugRuntime(): void {
  const platform = usePlatform();
  useEffect(() => {
    try {
      meritDebug.setEnabled(platform.storage.get(ENABLED_KEY) === 'true');
    } catch {
      /* storage unavailable: off */
    }
    const offKey = platform.onHotkey?.(DEBUG_HOTKEY, () => {
      const next = !meritDebug.isEnabled();
      meritDebug.setEnabled(next);
      platform.storage.set(ENABLED_KEY, String(next));
    });
    const offError = platform.onDeviceError?.((kind, text) => meritDebug.error(kind, text));
    meritDebug.setSection('device', () => platform.deviceInfo?.() ?? {});
    // 2026-11-28 (owner: "add bug info"): the list cache and the idle prefetch (kept or not, loading, how long, how many rows, who started it)
    installFetchWatch();
    // 2026-12-24 (owner: "what is everything else"): every request the page makes, by route, with the time it waited for a connection
    installStartupRequestWatch();
    meritDebug.setSection('startupRequests', startupRequestsReport as never);
    // 2026-12-06: every JSON-RPC request passes the gate (pacing, retry on a busy server); its counts and the last calls are in the dump
    installRpcGate();
    // 2026-12-26 (owner: the ladybug dump must show the one start-up request, its timings and the server's serving time): see startupBundleDump
    meritDebug.setSection('startupBundle', startupBundleDump as never);
    // 2026-12-26 (owner: telemetry for the two bundles, each of them, and how long each took): the picture bundle, and the timings of both side by side
    meritDebug.setSection('startupPictures', startupPicturesDump as never);
    meritDebug.setSection('telemetry', telemetryDump as never);
    meritDebug.setSection('rpcGate', rpcGateReport as never);
    meritDebug.setSection('imageCacheLog', () => { const list = (globalThis as { __meritCacheLog?: string[] }).__meritCacheLog ?? []; return { note: 'every call into the image cache and every fetch it makes, newest last (kept 1500)', total: list.length, lines: list.slice(-400) } as never; });
    meritDebug.setSection('feedCache', () => ({ prefetch: feedPrefetchReport(), lists: feedCacheReport(), avatarChecks: existenceStatsReport(), pictures: pictureLoadReport(), profileReads: profileReadReport(), keyedCaches: keyedCacheReport() }) as never);
    return () => {
      offKey?.();
      offError?.();
    };
  }, [platform]);
}

/** The red ladybug. */
function Ladybug() {
  const s = debugBugStyle.size;
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden="true">
      <ellipse cx="12" cy="14" rx="7.5" ry="8" fill={debugBugStyle.red} />
      <circle cx="12" cy="5.5" r="3.2" fill={debugBugStyle.dark} />
      <line x1="12" y1="7" x2="12" y2="22" stroke={debugBugStyle.dark} strokeWidth="1.2" />
      <circle cx="8.5" cy="12" r="1.5" fill={debugBugStyle.dark} />
      <circle cx="15.5" cy="12" r="1.5" fill={debugBugStyle.dark} />
      <circle cx="9" cy="17" r="1.3" fill={debugBugStyle.dark} />
      <circle cx="15" cy="17" r="1.3" fill={debugBugStyle.dark} />
      <line x1="10" y1="3" x2="7.5" y2="0.8" stroke={debugBugStyle.dark} strokeWidth="1" />
      <line x1="14" y1="3" x2="16.5" y2="0.8" stroke={debugBugStyle.dark} strokeWidth="1" />
    </svg>
  );
}

/**
 * 2026-11-25 (owner: on a press the button's background and text colors swap, and go back on release): a dump-page button. It looks pressed while a mouse button, a finger or the Enter or Space key is held on it, and returns to its colors on release, when the pointer leaves it,
 * or when it loses focus.
 */
function DumpButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  const [pressed, setPressed] = useState(false);
  const release = () => setPressed(false);
  return (
    <button
      type="button"
      style={pressed ? debugBugStyle.buttonPressed : debugBugStyle.button}
      onClick={onClick}
      onPointerDown={() => setPressed(true)}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setPressed(true); }}
      onKeyUp={release}
      onBlur={release}
    >
      {children}
    </button>
  );
}

function DebugPanel({ onClose }: { onClose(): void }) {
  const platform = usePlatform();
  // 2026-11-29 (owner: the Message Panels size): the ladybug log follows the Message Panels slider and can be pinched
  const messageScale = useMessagePanelsScale();
  const pinchLog = usePinchMessagePanels();
  // the log draws in a portal, outside the wallet frame, so it takes the Mouse Scroll size itself
  const wheelRef = useWheelScroll(useMouseScrollPercent());
  const [text, setText] = useState('Reading...');
  const [copied, setCopied] = useState(false);
  const refresh = useCallback(() => void meritDebug.buildDump().then(setText), []);
  // 2026-11-27 (owner: on the iPhone the dump could not be selected or copied): the dump refreshed every 2 seconds, replacing the text and wiping any selection; it now leaves the text alone for 20 seconds after the text is touched (Refresh still reads it again).
  const lastTouch = useRef(0);
  useEffect(() => {
    refresh();
    const timer = setInterval(() => {
      if (Date.now() - lastTouch.current > 20000) refresh();
    }, 2000);
    return () => clearInterval(timer);
  }, [refresh]);
  return (
    <DialogPortal>
      <div id="MERIT_DEBUG_PANEL" ref={wheelRef} style={debugBugStyle.overlay}>
        <div style={mergeStyle(debugBugStyle.bar, tableDataScaleZoomStyle(messageScale))}>
          <span style={debugBugStyle.title}>Debug dump</span>
          <DumpButton onClick={refresh}>Refresh</DumpButton>
          <DumpButton
            // 2026-11-27: copies the dump on screen, inside the press (iOS Safari refuses a copy that waits for anything first, which is what building a new dump did)
            onClick={() => {
              platform.copyText(text).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }, () => setText((current) => `${current}\n[copy refused by this browser: select the text and copy by hand]`));
            }}
          >
            {copied ? 'Copied' : 'Copy'}
          </DumpButton>
          {platform.canShareText?.() && platform.shareText ? (
            // 2026-11-27 (owner): the phone's share sheet (Messages, Mail, Notes, Copy...) for the dump on screen, opened inside the press
            <DumpButton onClick={() => { void platform.shareText?.(text, 'Merit Wallet debug dump').catch(() => undefined); }}>Share</DumpButton>
          ) : null}
          <DumpButton onClick={() => { meritDebug.clear(); refresh(); }}>Clear</DumpButton>
          <DumpButton onClick={onClose}>Close</DumpButton>
        </div>
        <pre ref={pinchLog.ref} style={mergeStyle(mergeStyle(debugBugStyle.pre, tableDataScaleZoomStyle(messageScale)), pinchLog.style)} onTouchStart={() => { lastTouch.current = Date.now(); }} onPointerDown={() => { lastTouch.current = Date.now(); }}>{text}</pre>
      </div>
    </DialogPortal>
  );
}

/** The header button: nothing when debug is off. */
export function DebugBugButton() {
  const enabled = useDebugEnabled();
  const [open, setOpen] = useState(false);
  if (!enabled) return null;
  return (
    <>
      <button type="button" id="MERIT_DEBUG_BUTTON" aria-label="Debug dump" title="Debug dump (Ctrl+Alt+B turns this off)" style={debugBugStyle.iconButton} onClick={() => setOpen(true)}>
        <Ladybug />
      </button>
      {open && <DebugPanel onClose={() => setOpen(false)} />}
    </>
  );
}

/** The Config page's check box. */
export function DebugConfigSection() {
  const platform = usePlatform();
  const enabled = useDebugEnabled();
  return (
    // 2026-11-27 (owner): a row in the Config list's own look (a card with the ladybug in the round icon, the name, and the check box at the end) that does not open
    <div style={debugBugStyle.sectionCard}>
      <label style={debugBugStyle.sectionLabel}>
        <span style={debugBugStyle.sectionIcon} aria-hidden="true">
          <Ladybug />
        </span>
        <span style={debugBugStyle.sectionName}>Debug (Ctrl+Alt+B)</span>
        <span style={debugBugStyle.sectionCheckBox(enabled)}>
          <svg viewBox="0 0 24 24" fill="none" stroke={debugBugStyle.sectionCheckInk} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={debugBugStyle.sectionCheckMark} aria-hidden="true">
            {enabled ? <polyline points="4,12.5 9.5,18 20,6" /> : <path d="M5 5L19 19M19 5L5 19" />}
          </svg>
          <input
            type="checkbox"
            id="MERIT_DEBUG_CHECK"
            title="Show the red ladybug in the header"
            style={debugBugStyle.sectionCheckInput}
            checked={enabled}
            onChange={(event) => {
              meritDebug.setEnabled(event.target.checked);
              platform.storage.set(ENABLED_KEY, String(event.target.checked));
            }}
          />
        </span>
      </label>
    </div>
  );
}
