// File: src/mountBareWallet.tsx
//
// 2027-01-02 (owner: a "Security" checkbox on ExchangeBuilder; unchecked shows the wallet without security): the wallet with every slot empty -- no login, no vault, no keys.
// Signing is left to MetaMask, the Merit extension, a Ledger or a Trezor. This is what AgentWallet will be (docs/Agent Wallet Design.txt); the test page and the "Security off" pages all draw this one.
import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { startWalletTheme } from '@sponsorcoin/spcoin-common/styles';
import { ApprovalController, BareMeritWalletHostView, MeritWalletType, authenticatorProbe, createAuthenticatorRegistry, createBalanceReader, createWallet, createWalletConnections, domPlatform, useWalletConnections, type Authenticator, type AuthenticatorId, type BalanceClient, type MeritPlatform, type Wallet, type WalletConnections } from '@sponsorcoin/merit-wallet';
import { bootstrapPanelVisibility, disableHostApi } from '@sponsorcoin/spcoin-exchange-engine';
import BrowserProviders from './BrowserProviders';
import { publicClientFor } from './chainClients';
import { createExternalSigners, routeSigning } from './externalSigners';
import { useDescribeAccount } from './useDescribeAccount';
import { registerBrowserData, type BrowserDataSnapshot } from './registerBrowserData';
import { registerBrowserEngineHosts } from './registerBrowserEngineHosts';
import { inPageHost } from './inPage';
import { startBatches } from './startBatches';
import type { BrowserChain } from './createBrowserWallet';

export interface MountBareWalletOptions {
  element: HTMLElement;
  chains: readonly BrowserChain[];
  snapshot: Record<string, unknown>;
}

/** Asks a wallet to share its accounts. A person saying no is not an error. */
async function connect(signer: Authenticator | undefined): Promise<void> {
  try {
    if (!signer?.connect) throw new Error('That wallet is not available here.');
    await signer.connect();
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code !== 4001) throw error;
  }
}

interface BareWalletProps {
  wallet: Wallet;
  signerFor: (id: AuthenticatorId) => Authenticator | undefined;
  /** Which of the signers is connected right now: asked of the wallet itself, never remembered. */
  links: Record<string, () => boolean>;
  chain: BrowserChain;
  platform: MeritPlatform | undefined;
}

/** One hook per signer for the Connected / Disconnected badges. Built once: the wallet calls the hooks in the same order every render. */
function linkHooks(store: WalletConnections, ids: readonly string[]): Record<string, () => boolean> {
  return Object.fromEntries(ids.map((id) => [id, () => useWalletConnections(store).isConnected(id) ?? false]));
}

function BareWallet({ wallet, signerFor, links, chain, platform }: BareWalletProps) {
  const [address, setAddress] = useState('');
  const [shown, setShown] = useState(true);
  const fetchBalance = useMemo(() => {
    const client = publicClientFor(chain.rpcUrl);
    return createBalanceReader(() => client as unknown as BalanceClient);
  }, [chain.rpcUrl]);
  const { describeAccount, profilesVersion } = useDescribeAccount();
  const approverHost = useMemo(() => ({
    platform: 'web' as const,
    describeAccount,
    setActiveAccount: async (picked: string) => setAddress(picked),
    clearActiveAccount: () => setAddress(''),
    setActiveAuthenticator: (picked: string, id: Parameters<Wallet['setActiveAuthenticator']>[1]) => wallet.setActiveAuthenticator(picked, id),
    // profilesVersion: a name that has just arrived rebuilds the list
  }), [wallet, describeAccount, profilesVersion]);
  // no keys here, so nothing is created or imported: accounts come from the wallet or device that holds them
  const addAccountHost = useMemo(() => ({
    targets: [],
    connectApprover: (entry: string) => {
      if (entry === 'connectMetaMask') return connect(signerFor('injected:io.metamask'));
      if (entry === 'connectMeritExtension') return connect(signerFor('injected:org.sponsorcoin.merit'));
      return Promise.reject(new Error('Choose a device first.'));
    },
    connectWallet: async (slug: string) => { if (slug === 'metamask') await connect(signerFor('injected:io.metamask')); },
    connectHardwareDevice: (id: string) => connect(signerFor(id as AuthenticatorId)),
    unavailable: { connectMeritWeb: 'The Merit web app cannot be connected from here yet.' },
  }), [signerFor]);
  if (!shown) return null;
  return (
    <BrowserProviders chainId={chain.chainId} address={address || undefined}>
      <BareMeritWalletHostView host={{
        layout: { walletType: MeritWalletType.WEB, docked: true, fullWidth: true, onClose: () => setShown(false) },
        data: { wallet, approverHost, walletLinkHooks: links, accountGroups: [], chainId: chain.chainId, baseUrl: '', accountServiceUrl: '', activeAccountAddress: address, fetchBalance },
        selection: { addAccountHost },
        platform: platform ? { platform } : undefined,
      }} />
    </BrowserProviders>
  );
}

export function mountBareWallet({ element, chains, snapshot }: MountBareWalletOptions): void {
  const inPage = inPageHost();
  startWalletTheme(!inPage);
  bootstrapPanelVisibility();
  registerBrowserData(snapshot as BrowserDataSnapshot);
  // both batches are asked for before the wallet is drawn, so its rows find them on the way and wait
  disableHostApi();
  startBatches(chains[0].chainId);
  const signers = createExternalSigners(chains);
  const registry = createAuthenticatorRegistry();
  for (const signer of signers) registry.register(signer);
  const wallet = createWallet({ registry, appDefault: () => undefined });
  const signing = routeSigning(signers[1], (address) => { const id = wallet.backendIdFor(address); return id ? registry.get(id) : undefined; });
  registerBrowserEngineHosts(chains, new ApprovalController(), signing);
  // in a page, dialogs stay inside the wallet's own box
  const platform = inPage ? ({ ...domPlatform, portalContainer: () => inPage } as MeritPlatform) : undefined;
  const signerFor = (id: AuthenticatorId) => registry.get(id);
  const connections = createWalletConnections({
    probes: Object.fromEntries(signers.map((signer) => [signer.id, authenticatorProbe(() => signer)])),
    // back from a wallet's own window: ask every wallet again
    onFocus(refresh) {
      window.addEventListener('focus', refresh);
      return () => window.removeEventListener('focus', refresh);
    },
  });
  const links = linkHooks(connections, signers.map((signer) => signer.id));
  createRoot(element).render(<div style={{ height: '100%' }}><BareWallet wallet={wallet} signerFor={signerFor} links={links} chain={chains[0]} platform={platform} /></div>);
}
