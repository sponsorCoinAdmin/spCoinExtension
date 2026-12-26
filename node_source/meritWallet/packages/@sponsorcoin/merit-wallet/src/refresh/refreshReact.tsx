// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/refresh/refreshReact.tsx
//
// 2026-11-09 (owner design): refreshTree.ts bound to components. MeritWallet owns the tree and refreshes it when the host's Refresh finishes (refreshToken changes). A component that shows loaded data joins the tree:
//   <RefreshBranch id="NETWORK_PANEL"> ... </RefreshBranch>   a panel: everything inside it is a child of this node
//   useRefreshNode('table', { refreshPanelCache, updatePanelMethodCalls })   a leaf: this component's own data
//   useCachedImage(src, kind)                                an image from the wallet's image cache: read through it, and fetched again into it on every refresh
// A component outside a MeritWallet (a test, a storybook) gets no tree and these do nothing.
'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { engineTrace, pictureVariant } from '@sponsorcoin/spcoin-exchange-engine';
import { usePlatform } from '../platform/platform';
import type { MeritWalletIconCaches } from '../panels/meritWalletDataFetch';
import { attachRefreshNode, createRefreshNode, type RefreshNode, type RefreshNodeSpec, type RefreshTree } from './refreshTree';
import { registerCache, assertHostedAllowed, getPreloadedPicture } from '@sponsorcoin/spcoin-feeds/shared';

export const RefreshNodeContext = createContext<RefreshNode | undefined>(undefined);

/** Make a node under the nearest branch (or the tree's root) for as long as the component is mounted. Returns the node, so a branch can hand it down. */
export function useRefreshNode(id: string, spec: RefreshNodeSpec): RefreshNode | undefined {
  const parent = useContext(RefreshNodeContext);
  const nodeRef = useRef<RefreshNode | undefined>(undefined);
  if (parent && (!nodeRef.current || nodeRef.current.parent !== parent || nodeRef.current.id !== id)) nodeRef.current = createRefreshNode(parent, id, spec);
  if (nodeRef.current) nodeRef.current.spec = spec;
  const node = nodeRef.current;
  useEffect(() => (node ? attachRefreshNode(node) : undefined), [node]);
  return node;
}

/** A panel (or any group): its own callbacks, and everything rendered inside is a child of it in the refresh tree. */
export function RefreshBranch({ id, children, ...spec }: RefreshNodeSpec & { id: string; children: React.ReactNode }) {
  const outer = useContext(RefreshNodeContext);
  const node = useRefreshNode(id, spec);
  return <RefreshNodeContext.Provider value={node ?? outer}>{children}</RefreshNodeContext.Provider>;
}

/** The wallet's image cache (the one MeritWallet's lists read: sections by kind) and the origin its relative image paths are read from. MeritWallet provides it. */
export const ImageCacheContext = createContext<{ caches: MeritWalletIconCaches; baseUrl: string } | undefined>(undefined);

/** A short fingerprint of an image (its length and a checksum), so a trace can tell two versions of the same picture apart. */
const fingerprint = (url: string | undefined): string => {
  if (!url) return 'none';
  let h = 0;
  for (let i = 0; i < url.length; i += 17) h = (h * 31 + url.charCodeAt(i)) | 0;
  return `${url.length}:${(h >>> 0).toString(16)}`;
};

export type CachedImageKind = 'account' | 'token' | 'network' | 'wallet';
const SECTION: Record<CachedImageKind, 'getCachedAccountIconDataUrl' | 'getCachedTokenIconDataUrl' | 'getCachedNetworkIconDataUrl' | 'getCachedWalletIconDataUrl'> = {
  account: 'getCachedAccountIconDataUrl',
  token: 'getCachedTokenIconDataUrl',
  network: 'getCachedNetworkIconDataUrl',
  wallet: 'getCachedWalletIconDataUrl',
};

/**
 * An image the wallet's image cache owns (2026-11-09, owner: "it is supposed to be a cache recall"). It is shown the way the lists show their icons: read through the cache (the stored copy when there is one, fetched and stored when not),
 * and read again when the cache announces a change to it. It is a node of the refresh tree: step 1 of a refresh forces the entry to be fetched again and stored (once per image, however many nodes show it).
 * Until the cache answers, and for data/blob URLs or an image with no kind, the URL itself is shown.
 */
/** 2026-12-21 (owner: images are cached, so a screen shown again with the same params is quick): the last answer the cache gave for each picture, kept in memory, so a screen that mounts again draws it in its first render instead of waiting for the async read. */
const lastAnswers = new Map<string, string>();
// Refresh forgets the remembered answers, so a changed picture shows
registerCache('image.lastAnswers', () => lastAnswers.clear());

export function useCachedImage(src: string, kind: CachedImageKind | undefined): string {
  const cache = useContext(ImageCacheContext);
  const platform = usePlatform();
  const section = cache && kind && src && !/^(data|blob):/i.test(src) ? cache.caches[SECTION[kind]] : undefined;
  const baseUrl = cache?.baseUrl ?? '';
  const [shown, setShown] = useState<{ src: string; url: string } | undefined>(() => { const known = src ? lastAnswers.get(`${kind ?? ''}|${src}`) : undefined; return known ? { src, url: known } : undefined; });
  useEffect(() => {
    if (!section) return;
    let cancelled = false;
    // 2026-12-24 (owner: "if it is reread, why, if we have it"): the cache announces EVERY picture it stores (the preload stores hundreds), and every open picture read itself again for each one. A picture now reads again only for an announcement about its own file.
    const norm = (u: string) => u.replace(/[?#].*$/, '').replace(/^.*\/assets\//, '').replace(/_(SM|MD)\.png$/i, '.png').toLowerCase();
    const read = (event?: Event) => {
      const changed = (event as CustomEvent<{ url?: string }> | undefined)?.detail?.url;
      if (changed && norm(changed) !== norm(src)) return;
      if (event) engineTrace('cachedImage: read again, the cache announced this picture', { kind, src, announced: changed });
      void section(src, baseUrl, false).then((url) => {
      engineTrace('cachedImage: read through the cache', { kind, src, image: fingerprint(url) });
      if (url) lastAnswers.set(`${kind ?? ''}|${src}`, url);
      if (!cancelled && url) setShown({ src, url });
      });
    };
    read();
    const off = platform.onImageCacheUpdated?.(read);
    return () => {
      cancelled = true;
      off?.();
    };
  }, [section, src, baseUrl, platform]);
  useRefreshNode(`image:${kind ?? ''}:${src}`, {
    refreshPanelCache: async (ctx) => {
      if (!section) return;
      const url = await ctx.once(`image:${kind}:${src}`, () => section(src, baseUrl, true));
      engineTrace('cachedImage: refreshed into the cache', { kind, src, image: fingerprint(url) });
      if (url) { lastAnswers.set(`${kind ?? ''}|${src}`, url); setShown({ src, url }); }
    },
  });
  // 2026-12-24: before the cache answers, draw the SMALL file (the one the preload warmed), never the large original
  if (shown && shown.src === src) return shown.url;
  const remembered = src && lastAnswers.get(`${kind ?? ''}|${src}`);
  if (remembered) return remembered;
  if (!(kind && src && !/^(data|blob):/i.test(src))) return src;
  const smallUrl = (pictureVariant(src, 'SM') ?? src).replace(/\?.*$/, '');
  // 2026-12-26 (owner: the detail panel must open on the small picture at once, not blank, not Anonymous): the start-up picture bundle already holds the small file, so the first frame is drawn from it with no request
  return getPreloadedPicture(smallUrl) ?? smallUrl;
}

const LARGE_NAMED = /\/(logo|avatar|network|wallet)_(SM|MD)\.png(\?.*)?$/i;
/**
 * 2026-12-24 (owner: the Add Account picture is blurry; "load the small, which we already have, and then the large"): the icon caches keep only the SMALL file (64 px), which is right for a list row but soft in a detail panel that draws the picture at 300+ px.
 * A detail panel shows the small picture at once (already in the cache: no new request), then this loads the original (large) file once, in the background, and swaps it in when it has arrived. A failed or missing large file keeps the small one.
 * `small` is what useCachedImage answered; `src` is the picture's address as the record gives it.
 */
export function useLargePicture(src: string, kind: CachedImageKind | undefined, small: string): string {
  const cache = useContext(ImageCacheContext);
  const baseUrl = cache?.baseUrl ?? '';
  const [large, setLarge] = useState<{ src: string; url: string } | undefined>(undefined);
  // 2026-12-24 (owner: the small picture flashes in the middle, then the large one comes): the small picture is pinned to the first address given for this picture; the cache answering later with a data copy of the same small file must not swap the image under the eye
  // 2026-12-24 (dump 18:42: the large picture showed, then the record loaded and the address gained ?v=..., so the picture dropped back to the small one and the large one loaded again: large, small, large): the picture is known by its path without the ?v= query; a changed query reloads in the background but never takes the shown picture away
  const base = src.replace(/\?.*$/, '');
  const pinned = useRef<{ src: string; url: string }>({ src: '', url: '' });
  if (pinned.current.src !== base || !pinned.current.url) pinned.current = { src: base, url: small };
  const smallPinned = pinned.current.url;
  useEffect(() => {
    if (!src || !kind || /^(data|blob):/i.test(src)) return undefined;
    // the original keeps its plain name (avatar.png): take a size suffix off, if the record carries one
    const original = src.replace(LARGE_NAMED, (_all, name: string, query?: string) => `/${name}.png${query ?? ''}`);
    const url = /^https?:\/\//i.test(original) ? original : `${baseUrl}${original}`;
    try { assertHostedAllowed(url); } catch { return undefined; }
    let cancelled = false;
    // 2026-12-24 (owner: if there is no small picture there is no large one either, so do not ask; if the small one is there, so is the large one): the large file is asked for only once the SMALL picture has loaded
    const probe = new Image();
    const image = new Image();
    // 2026-12-24 (owner: the large picture took 40 s; dump: both waited 18-26 s for a free connection behind about 500 list pictures): the panel's own pictures are high priority, so the browser sends them before the lists' low priority ones
    (probe as unknown as { fetchPriority?: string }).fetchPriority = 'high';
    (image as unknown as { fetchPriority?: string }).fetchPriority = 'high';
    image.onerror = () => { /* no large file: the small picture stays */ };
    const at = Math.round(performance.now());
    const short = (s: string) => s.replace(/^.*\/assets\//, '/assets/').slice(0, 90);
    engineTrace('largePicture:start', { kind, small: short(smallPinned), large: short(url), atMs: at });
    let objectUrl = '';
    // 2026-12-24 (dump 18:39: the cache's fetch of this file finished in 31 ms, the panel's own <img> waited 9 s for a free connection and then swapped in with a visible change): the large file is fetched (a fetch goes ahead of the queued list pictures), decoded off screen, and only then swapped in, once
    const loadLarge = () => {
      const ctl = new AbortController();
      abort = ctl;
      fetch(url, { signal: ctl.signal, priority: 'high' } as RequestInit)
        .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
        .then((blob) => {
          if (cancelled) return;
          objectUrl = URL.createObjectURL(blob);
          image.src = objectUrl;
          return image.decode().then(() => {
            engineTrace('largePicture:large loaded', { large: short(url), msSinceStart: Math.round(performance.now()) - at, cancelled, natural: `${image.naturalWidth}x${image.naturalHeight}`, bytes: blob.size, by: 'fetch + decode' });
            if (!cancelled) setLarge({ src: base, url: objectUrl });
          });
        })
        .catch(() => { /* no large file: the small picture stays */ });
    };
    let abort: AbortController | undefined;
    probe.onload = () => { engineTrace('largePicture:small loaded', { small: short(smallPinned), msSinceStart: Math.round(performance.now()) - at, cancelled }); if (!cancelled) loadLarge(); };
    probe.onerror = () => { engineTrace('largePicture:small missing', { small: short(smallPinned), cancelled }); };
    probe.src = smallPinned;
    return () => { if (!cancelled) engineTrace('largePicture:restarted or closed', { large: short(url), why: 'effect cleanup (src, kind, baseUrl or small changed, or the panel closed)' }); cancelled = true; abort?.abort(); probe.onload = null; probe.onerror = null; image.onload = null; image.onerror = null; };
  }, [src, kind, baseUrl, smallPinned]);
  return large && large.src === base ? large.url : smallPinned;
}

/** MeritWallet's: make the tree available to everything inside, and refresh it each time the host's refresh token changes (not on the first render). */
export function RefreshTreeProvider({ tree, refreshToken, onDone, children }: { tree: RefreshTree; refreshToken: number; /** The tree has finished the refresh for this token (the Refresh button is enabled again). */ onDone?: (refreshToken: number) => void; children: React.ReactNode }) {
  const seen = useRef(refreshToken);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  useEffect(() => {
    if (seen.current === refreshToken) return;
    seen.current = refreshToken;
    void tree.refresh().finally(() => onDoneRef.current?.(refreshToken));
  }, [tree, refreshToken]);
  return <RefreshNodeContext.Provider value={tree.root}>{children}</RefreshNodeContext.Provider>;
}
