// File: src/BrowserProviders.tsx
//
// 2026-11-18 (docs/design/standAloneWalletInstall.txt) -- the providers the Merit Wallet component reads from its surroundings, mounted for it so a page that knows nothing about this repo can still draw the wallet.
// The wallet's panel tree, display stack and exchange context are not props: they come from React context and the engine's stores. The web app mounts them in SpCoinProviders and the extension in sidepanel.ts; this is the
// SAME stack with browser defaults (everything persisted in localStorage, no hosted-app hydration, no injected-wallet listener), so the browser wallet shows the screens the other two show, from its own state.
// It is the extension's boot sequence (sidepanel.ts renderWallet) without chrome.*; the trade hosts are registered by registerBrowserEngineHosts.
'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  DisplayStackProvider,
  ExchangeProviderCore,
  PanelBootstrap,
  useActiveSpCoin,
  buildDefaultExchangeContext,
  clone as cloneContext,
  disableHostApi,
  type ExchangeContextWalletSource,
  type ExchangeProviderHost,
  webAppExchangeContextStorageExtensions,
  webAppExchangeContextWriteExtensions,
} from '@sponsorcoin/spcoin-exchange-engine';
import BuilderBridge from './BuilderBridge';


export interface BrowserProvidersProps {
  /** The chain the wallet starts on. */
  chainId: number;
  /** The active account's address (undefined while there is none). */
  address?: string;
  children?: React.ReactNode;
}

/** 2026-11-23 (owner: new wallets had no active spCoin, and the sponsor quote ran against the stale fallback address, so it said "No Pool"): loads the chain's active spCoin into the exchange context, the same way the web app's AppBootstrap and the extension's ActiveSpCoinLoader do. No UI. */
function ActiveSpCoinLoader(): null {
  useActiveSpCoin();
  return null;
}

export default function BrowserProviders({ chainId, address, children }: BrowserProvidersProps) {
  const [queryClient] = useState(() => new QueryClient());
  // The shared libraries ask a hosted app for data by default; a browser wallet has none, so every such call answers 'not available' instead of fetching. Done once, in a lazy initializer (not during render).
  useState(() => disableHostApi());
  const [host] = useState<ExchangeProviderHost>(() => ({
    initContext: async (stored, id) => {
      const base = (stored && typeof stored === 'object' ? cloneContext(stored as never) : buildDefaultExchangeContext(id)) as ReturnType<typeof buildDefaultExchangeContext>;
      base.settings = base.settings ?? {};
      base.apiCoreSyncedMembers = base.apiCoreSyncedMembers ?? buildDefaultExchangeContext(id).apiCoreSyncedMembers;
      base.apiCoreSyncedMembers = { ...base.apiCoreSyncedMembers, network: { ...base.apiCoreSyncedMembers.network, appChainId: id } };
      return base;
    },
    isMeritAuth: () => false,
    wrap: (inner) => React.createElement(DisplayStackProvider, { children: inner }),
    features: { hydrateActiveAccount: false, hydrateRoleAccounts: false, tokenRegistryRefresh: false, injectedWalletListener: false, followWalletMinimal: true },
  }));
  const walletSource: ExchangeContextWalletSource = { ready: true, address: address as ExchangeContextWalletSource['address'], isConnected: !!address, chainId };
  return React.createElement(
    QueryClientProvider,
    { client: queryClient },
    React.createElement(ExchangeProviderCore, { walletSource,
      // 2026-12-10 (owner: the web app (:3000) keeps its trading pair across a reload, the browser wallet (:3101) did not): the same saved exchange context the web app keeps (the buy tokens of each engine, the sell token, the panels), read at boot and written on every change, under the same key
      storageExtensions: webAppExchangeContextStorageExtensions, writeExtensions: webAppExchangeContextWriteExtensions, host }, React.createElement(PanelBootstrap), React.createElement(ActiveSpCoinLoader), React.createElement(BuilderBridge), children),
  );
}
