// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/refresh/refreshReact.tsx
//
// 2026-11-09 (owner design): refreshTree.ts bound to components. MeritWallet owns the tree and refreshes it when the host's Refresh finishes (refreshToken changes). A component that shows loaded data joins the tree:
//   <RefreshBranch id="NETWORK_PANEL"> ... </RefreshBranch>   a panel: everything inside it is a child of this node
//   useRefreshNode('table', { refreshPanelCache, updatePanelMethodCalls })   a leaf: this component's own data
//   useAssetImage(src, kind)                                    an image from the wallet's image cache: read through it, and fetched again into it on every refresh
// A component outside a MeritWallet (a test, a storybook) gets no tree and these do nothing.
'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAssetPicture } from '@sponsorcoin/spcoin-exchange-engine';
import { usePlatform } from '../platform/platform';
import type { MeritWalletIconCaches } from '../panels/meritWalletDataFetch';
import { attachRefreshNode, createRefreshNode, type RefreshNode, type RefreshNodeSpec, type RefreshTree } from './refreshTree';
import { forgetAsset } from '@sponsorcoin/spcoin-feeds/shared';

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
/**
 * A detail panel's picture. 2027-01-01 (owner: one source of truth): what is drawn is fetchAsset's rule (useAssetPicture); this only gives it the wallet's saved image cache to read through,
 * and reads the picture again when that cache announces it changed, or on Refresh.
 */
export function useAssetImage(src: string, kind: CachedImageKind | undefined): string {
  const cache = useContext(ImageCacheContext);
  const platform = usePlatform();
  const section = cache && kind && src && !/^(data|blob):/i.test(src) ? cache.caches[SECTION[kind]] : undefined;
  const baseUrl = cache?.baseUrl ?? '';
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!section) return undefined;
    // 2026-12-24: the cache announces EVERY picture it stores; a picture reads again only for an announcement about its own file
    const norm = (u: string) => u.replace(/[?#].*$/, '').replace(/^.*\/assets\//, '').replace(/_(SM|MD)\.png$/i, '.png').toLowerCase();
    return platform.onImageCacheUpdated?.((event?: Event) => {
      const changed = (event as CustomEvent<{ url?: string }> | undefined)?.detail?.url;
      if (changed && norm(changed) !== norm(src)) return;
      forgetAsset(src, baseUrl);
      setRevision((n) => n + 1);
    });
  }, [section, src, baseUrl, platform]);
  useRefreshNode(`image:${kind ?? ''}:${src}`, {
    refreshPanelCache: async (ctx) => {
      if (!section) return;
      await ctx.once(`image:${kind}:${src}`, () => section(src, baseUrl, true));
      forgetAsset(src, baseUrl);
      setRevision((n) => n + 1);
    },
  });
  const load = section ? (url: string) => section(url, baseUrl, false) : undefined;
  return useAssetPicture(kind ?? 'miscellaneous', src, { size: 'LG', baseUrl, load }, revision);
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
