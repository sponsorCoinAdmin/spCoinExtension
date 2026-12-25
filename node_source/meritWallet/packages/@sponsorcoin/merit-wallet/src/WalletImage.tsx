// File: src/WalletImage.tsx
//
// 2026-11-27 (owner: "the image should always resolve as a promise and always be returned, or we display a missing-image icon"): an image the host supplies by address (the login logo).
// It loads through a promise that always settles: one retry after a short wait (a dev server rewriting the file, a slow network), then the wallet's own missing-image icon in the same box, so the layout never jumps and a broken-image glyph never shows.
import { useEffect, useState, type CSSProperties } from 'react';
import { walletImageStyle } from '@sponsorcoin/spcoin-common/styles';

const RETRY_WAIT_MS = 600;
// 2026-12-23 (owner: the login art is embedded, so it must not wait): an embedded picture (a data address) and any address already loaded once are shown on the first paint, with no promise and no empty box.
const loadedOnce = new Set<string>();
const isEmbedded = (src: string): boolean => src.startsWith('data:');

/** Resolves with the address once the browser has the image; rejects when it cannot be loaded. Always settles. */
export function loadImage(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(src);
    img.onerror = () => reject(new Error(`image failed: ${src}`));
    img.src = src;
  });
}

/** The image, tried twice; null when it never loads. */
export async function loadImageWithRetry(src: string, wait = RETRY_WAIT_MS): Promise<string | null> {
  try {
    return await loadImage(src);
  } catch {
    await new Promise((r) => setTimeout(r, wait));
    try {
      // a new query string so a cached failure is not reused
      return await loadImage(`${src}${src.includes('?') ? '&' : '?'}retry=1`);
    } catch {
      return null;
    }
  }
}


/** The missing-image icon: a framed picture with a slash. */
export function MissingImageIcon({ size = 48 }: { size?: number }) {
  return (
    <svg role="img" aria-label="Image missing" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
      <path d="M3 3l18 18" />
    </svg>
  );
}

export default function WalletImage({ src, alt, style }: { src: string; alt: string; style?: CSSProperties }) {
  const [state, setState] = useState<{ src: string; ok: string | null } | undefined>(undefined);
  const [brokeNow, setBrokeNow] = useState<string | undefined>(undefined);
  const instant = (isEmbedded(src) || loadedOnce.has(src)) && brokeNow !== src;
  useEffect(() => {
    if (instant) return undefined;
    let live = true;
    void loadImageWithRetry(src).then((ok) => { if (ok) loadedOnce.add(src); if (live) setState({ src, ok }); });
    return () => { live = false; };
  }, [src, instant]);
  // 2026-12-24 (code review): a picture that loaded once can later be gone; it then drops out of the instant path and goes through the retry and missing-image icon like any other
  if (instant) return <img src={src} alt={alt} style={style} onError={() => { loadedOnce.delete(src); setBrokeNow(src); }} />;
  const settled = state?.src === src ? state : undefined;
  if (settled?.ok) return <img src={settled.ok} alt={alt} style={style} />;
  // still loading: an empty box of the same shape; failed: the missing-image icon
  return <div style={walletImageStyle.missingBox}>{settled ? <MissingImageIcon /> : null}</div>;
}
