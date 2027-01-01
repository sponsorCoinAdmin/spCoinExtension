// File: src/MeritWalletBrowser.tsx
//
// 2026-11-18 (docs/design/standAloneWalletInstall.txt) -- the Merit Wallet as ONE component a page can mount with nothing but its chains:
//   <MeritWalletBrowser chains={[{ chainId: 31337, rpcUrl: 'https://rpc.example.org' }]} onClose={...} />
// It builds the host object itself (createBrowserWallet: the browser vault, its authenticator, the wallet) and hands it to the same MeritWalletHostView the web app and the extension use, so it is the SAME wallet, not a copy.
// It supplies: first-run setup (create / import / restore), unlock and lock, the vault's account list and active account, balances, Send, Swap and the approval page. The Rewards tab and the Sponsor tab's staking list read the chain through browserSponsor.ts.
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { accountServiceUrl, dataSourceUrl, readDataSourceId, subscribeDataSource, type DataSourceId } from './accountServer';
import DataSourcePanel from './DataSourcePanel';
import { loadResourceBundle } from './resourceBundle';
import { walletFrameClassName, walletFrameStyle } from '@sponsorcoin/spcoin-common/styles';
import { useWalletRefresh, MeritWalletType, type MeritPlatform, accountDetailHostFromProfile, signInForToken, ensureAbsoluteAssetURL, type AddAccountHost, MeritWalletHostView, createSecuritySetup, type SecuritySetupHost, createBalanceReader, domPlatform, meritDebug, type BalanceClient, type StakeConfirmHostState, type TradeHost, type WalletSessionHost } from '@sponsorcoin/merit-wallet';
import { DisplaySizePanel, DisplayScaleProvider, walletListedStore } from '@sponsorcoin/spcoin-panels';
import { DISPLAY_PERCENT_MAX, DISPLAY_PERCENT_MIN, useDisplayScale } from './displayScale';
import { zoomProbe } from './zoomProbe';
import { claimBrowserStorage } from './claimBrowserStorage';
import { useBackButtonSync } from './useBackButtonSync';
import { publicClientFor } from './chainClients';
import BrowserProviders from './BrowserProviders';
import { setSiteSigner } from './BuilderBridge';
import { getNetworkConfiguration, listConfiguredNetworks } from '@sponsorcoin/spcoin-feeds/networks';
import { describeRecents, engineTrace, loadAccountRecord, peekAccountProfile, resolveAccountProfile, subscribeProfileEpoch, triggerCacheRefresh, useAppChainId } from '@sponsorcoin/spcoin-exchange-engine';
import { createBrowserSponsorHosts } from './browserSponsor';
import { createBrowserSend, type BrowserSendParams } from './browserSend';
import { useBrowserApproval } from './useBrowserApproval';
import { registerBrowserEngineHosts } from './registerBrowserEngineHosts';
import { registerBrowserDebug } from './registerBrowserDebug';
import { registerBrowserData, type BrowserDataSnapshot } from './registerBrowserData';
import { createBrowserWallet, type BrowserChain, type BrowserWallet, type BrowserWalletOptions } from './createBrowserWallet';
import { STATIC_MERIT_LOGIN_ART_URL } from '@sponsorcoin/spcoin-feeds/shared';

/** The active account when another wallet holds it (MetaMask, a hardware wallet): remembered on this device, an address only. */
const EXTERNAL_ACTIVE_KEY = 'merit-browser-external-active';
const externalActive = (): string | undefined => { try { return window.localStorage.getItem(EXTERNAL_ACTIVE_KEY) ?? undefined; } catch { return undefined; } };
const setExternalActive = (address: string | undefined): void => {
  try { if (address) window.localStorage.setItem(EXTERNAL_ACTIVE_KEY, address); else window.localStorage.removeItem(EXTERNAL_ACTIVE_KEY); } catch { /* kept for this page life only */ }
};

export interface MeritWalletBrowserProps extends Omit<BrowserWalletOptions, 'chains'> {
  /** The chains the wallet works on. Ignored when `core` is given. */
  chains?: readonly BrowserChain[];
  /** The static data snapshot (the shared data package's bundledFeedData.json): networks, token lists, account lists. Without it the wallet has no network or token lists to show. */
  data?: BrowserDataSnapshot;
  /** The image on the login and setup screens. Default: the Merit login art under /assets/miscellaneous (the data package's assets folder, served by the page like every other image the wallet asks for). */
  brandLogoSrc?: string;
  /** The Config tab's Test Accounts section, built by the page (it comes from @meritWallets/meritDevSite, which never ships in a release). Omitted: no section. */
  configTestAccountsContent?: React.ReactNode;
  /** 2026-11-24 (owner): the Config tab's Test Sites section (test code from @meritWallets/meritDevSite). Omitted in a release. */
  configTestSitesContent?: React.ReactNode;
  /** A wallet the page already created (to share one wallet between several mounts). Omitted: one is created for this mount. */
  core?: BrowserWallet;
  onClose: () => void;
  docked?: boolean;
  /** 2026-11-24 (owner): the type shown in the Config title. Always WEB for this package (the public wallet and the dev app are both WEB). */
  walletType?: MeritWalletType;
  /** 2026-11-24 (owner: the iframe wallet): the device actions (copy, open an address...). Omitted: the DOM implementation, as before. A framed wallet passes one that asks its parent. */
  platform?: MeritPlatform;
  /** 2026-11-26 (owner): the sign-in options (Use password, passkey, authenticator app) the Config tab's one Wallet Security section shows, the same as the web app's. Omitted: this package makes one over this browser's local storage and passkeys. */
  securitySetup?: SecuritySetupHost;
  /** 2026-11-19: fill the width of the container the page puts the wallet in (a phone, a popup, a frame) instead of the wallet's own fixed width. */
  fullWidth?: boolean;
}

/** 2026-11-20: inside the providers, the engine's app chain follows the wallet's chain pick (the Swap tab and the engine's clients read the app chain). Only when the pick changes, so the engine's own mapping of a chain (a Base fork) is not fought. */
function ChainFollower({ chainId }: { chainId: number }) {
  const [, setAppChainId] = useAppChainId();
  useEffect(() => {
    setAppChainId(chainId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chainId]);
  return null;
}

export default function MeritWalletBrowser({ chains, core: given, onClose, walletType = MeritWalletType.WEB, platform, securitySetup: givenSecuritySetup, docked = false, fullWidth = false, brandLogoSrc = STATIC_MERIT_LOGIN_ART_URL, configTestAccountsContent, configTestSitesContent, data: snapshot, namespace, storage, sessionStore, autoLockMs }: MeritWalletBrowserProps) {
  // 2026-11-26 (owner: the same Wallet Security section as the web app): one sign-in options store over this browser's own storage; the label is what the authenticator app and the passkey list show
  const securitySetup = useMemo(
    () => givenSecuritySetup ?? createSecuritySetup({
      storage: () => (typeof window === 'undefined' ? undefined : window.localStorage),
      credentials: () => (typeof navigator === 'undefined' ? undefined : navigator.credentials),
      accountLabel: `Merit Wallet (${String(walletType).replace('_', ' ')})`,
    }),
    [givenSecuritySetup, walletType],
  );
  // 2026-11-20: first, before anything reads saved state: drop what another app left in this address's localStorage (the old web app's saved screens kept the wallet on its login screen)
  useState(() => {
    const removed = claimBrowserStorage();
    if (removed.length) meritDebug.log('page', `removed ${removed.length} saved entr${removed.length === 1 ? 'y' : 'ies'} left by another app: ${removed.join(', ')}`);
  });
  // 2026-11-20: the page's display size (saved in this browser, a phone default), with its slider on the Config tab
  const displayScale = useDisplayScale();
  // 2026-11-20: the phone's back button (the browser's Back) does what the wallet's own back arrow does
  const onNavigationChange = useBackButtonSync();
  // 2026-12-16 (owner: the refresh should re-read the files and update every dropdown, in place): the header's refresh button now runs the same refresh sequence as the web app and the extension (useWalletRefresh): every held account profile is forgotten (the header and the lists read them again), the active account's record is read again, and every mounted panel's refresh handler runs (the S R A check against the chain, the feeds).
  // The page reload that used to be here (2026-11-20: reload the wallet's code from the server) is a separate button, Config > Data Source > Reload wallet code (reloadFromServer).
  const { refreshing: reloading, refreshToken, refresh: onRefresh } = useWalletRefresh({
    reload: async () => {
      const active = addressRef.current;
      await Promise.all([active ? loadAccountRecord(active, { forceRefresh: true }).catch(() => undefined) : Promise.resolve(), triggerCacheRefresh()]);
    },
  });
  // registered before the first render, so the first thing the wallet reads already has its data
  useState(() => {
    if (snapshot) registerBrowserData(snapshot);
  });
  const [core] = useState<BrowserWallet>(() => given ?? createBrowserWallet({ chains: chains ?? [], namespace, storage, sessionStore, autoLockMs }));
  // the engine's chain clients, registered before the first render so the first address check already has one
  useState(() => registerBrowserEngineHosts(core.chains, core.approvals, core.authenticator));
  // the ladybug's dump: what this host is, the chain (endpoint host only) and the wallet's state, with no secrets
  useState(() => registerBrowserDebug(core));
  // the Recent pick lists in the dump (mode and addresses: they decide what the pickers open on); here, not in registerBrowserDebug, so that file stays free of the engine and runs under node tests
  useState(() => meritDebug.setSection('recents', () => describeRecents()));
  // undefined while the first read is in flight: the screen stays blank so a wallet that exists never flashes the setup page.
  const [hasWallet, setHasWallet] = useState<boolean | undefined>(undefined);
  const [recoveryMethods, setRecoveryMethods] = useState<Array<{ id: string; type: string }>>([]);
  // 2026-12-04 (owner): the two methods that recover the wallet with no seed phrase, when the wallet turned that on
  const [phraseFreeMethods, setPhraseFreeMethods] = useState<Array<{ id: string; type: string }>>([]);
  const [recoveryStatus, setRecoveryStatus] = useState<{ vaultVersion: number | null; recoveryMethodTypes: string[] }>({ vaultVersion: null, recoveryMethodTypes: [] });
  // Setup stays up through the recovery-phrase step even though the vault already exists by then.
  const [setupOpen, setSetupOpen] = useState(false);
  // The active account's address, for the providers' wallet source (the vault's own choice, else its first account; none while locked).
  const [address, setAddress] = useState<string | undefined>(undefined);

  const refresh = useCallback(async () => {
    setHasWallet(await core.vault.hasWallet().catch(() => false));
    setRecoveryMethods(await core.vault.recoveryMethods().catch(() => []));
    setPhraseFreeMethods((await core.vault.phraseFreeRecoveryMethods?.().catch(() => [])) ?? []);
    setRecoveryStatus(await core.vault.recoveryStatus().catch(() => ({ vaultVersion: null, recoveryMethodTypes: [] })));
    try {
      setAddress(core.vault.isUnlocked() ? externalActive() ?? core.vault.activeAddress() ?? core.vault.accounts()[0]?.address : undefined);
    } catch {
      setAddress(undefined);
    }
  }, [core]);

  useEffect(() => {
    meritDebug.setSection('recovery', () => ({
      vaultVersion: recoveryStatus.vaultVersion ?? '(unavailable)',
      enrolledMethodTypes: recoveryStatus.recoveryMethodTypes,
      wholeVaultRecoveryReady: recoveryStatus.recoveryMethodTypes.includes('phrase') && recoveryStatus.recoveryMethodTypes.includes('recovery-code'),
      state: !hasWallet ? 'not-set-up' : recoveryStatus.vaultVersion === null ? 'status-unavailable' : recoveryStatus.recoveryMethodTypes.length ? 'methods-enrolled' : 'no-methods-enrolled',
    }));
    return () => meritDebug.setSection('recovery', undefined);
  }, [hasWallet, recoveryStatus]);

  useEffect(() => {
    let live = true;
    void core.restore().then(() => (live ? refresh() : undefined));
    const off = core.vault.onChange(() => void refresh());
    // any account change (added, removed, made active) re-reads the active address, whoever made it
    const offAccounts = core.authenticator.onChange(() => void refresh());
    return () => {
      live = false;
      off();
      offAccounts();
    };
  }, [core, refresh]);

  // 2026-11-20 (owner report: choosing a network from the list changed nothing): the active chain is state, set by the list's pick (onNetworkRowSelect) and remembered on this device. A chain the page configured comes first; any other network in
  // the registry that has an endpoint works too (reads, balances, native sends); a network with no endpoint cannot be chosen.
  const resolveChain = useCallback((id: number): BrowserChain | undefined => {
    const configured = core.chains.find((c) => c.chainId === id);
    if (configured) return configured;
    const net = getNetworkConfiguration(id);
    return net?.rpcUrl ? { chainId: id, rpcUrl: net.rpcUrl, name: net.name } : undefined;
  }, [core]);
  const [activeChainId, setActiveChainId] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('merit.activeChain.v1'));
      if (Number.isInteger(saved) && saved > 0 && (core.chains.some((c) => c.chainId === saved) || getNetworkConfiguration(saved)?.rpcUrl)) return saved;
    } catch {
      // storage blocked: the first configured chain
    }
    return core.chains[0].chainId;
  });
  const chain = useMemo(() => resolveChain(activeChainId) ?? core.chains[0], [resolveChain, activeChainId, core]);
  // the ladybug's dump: the chain the wallet is on now and where its endpoint came from (host only)
  const chainRef = useRef(chain);
  chainRef.current = chain;
  // 2026-12-12 (docs/design/dataCentralizationDesign.txt row C1): the startup call to the resource API, once per chain. The kept answer is used at once; a failed call changes nothing the person sees.
  // 2026-12-12 (row S7): the chosen data source; a change in the Config dropdown re-renders the wallet with the new address
  const dataSourceId = React.useSyncExternalStore(subscribeDataSource, readDataSourceId, () => 'prod' as DataSourceId);
  useEffect(() => { void loadResourceBundle(chain.chainId, dataSourceUrl(dataSourceId)); }, [chain.chainId, dataSourceId]);
  useState(() => meritDebug.setSection('zoomProbe', zoomProbe));
  useState(() => meritDebug.setSection('network', () => {
    const c = chainRef.current;
    const host = (() => { try { return new URL(c.rpcUrl).host; } catch { return '(unreadable)'; } })();
    return { activeChainId: c.chainId, name: c.name ?? getNetworkConfiguration(c.chainId)?.name ?? '', endpointHost: host, endpointFrom: core.chains.some((x) => x.chainId === c.chainId) ? 'page' : 'network registry', savedChoice: (() => { try { return localStorage.getItem('merit.activeChain.v1') ?? '(none)'; } catch { return '(storage blocked)'; } })(), pageChains: core.chains.map((x) => x.chainId).join(',') };
  }));
  const onNetworkRowSelect = useCallback((id: string) => {
    const next = Number(id);
    // the debug pane's view of every pick, and why a pick did nothing (never the endpoint itself: it can carry an access token)
    const target = Number.isInteger(next) ? resolveChain(next) : undefined;
    engineTrace('browser:networkSelect', { picked: id, from: activeChainId, configuredByPage: core.chains.some((c) => c.chainId === next), inRegistry: !!getNetworkConfiguration(next), hasEndpoint: !!target, result: !Number.isInteger(next) ? 'ignored: not a chain id' : next === activeChainId ? 'ignored: already active' : !target ? 'refused: no endpoint for this chain' : 'switched' });
    if (!Number.isInteger(next) || next === activeChainId || !target) return;
    setActiveChainId(next);
    try {
      localStorage.setItem('merit.activeChain.v1', String(next));
    } catch {
      // storage blocked: the choice lasts until the page closes
    }
    meritDebug.log('page', `network changed to ${next}`);
  }, [activeChainId, resolveChain, core]);
  // a stable balance reader over the chain's own endpoint (the wallet re-reads whenever this identity changes)
  const fetchBalance = useMemo(() => {
    const client = publicClientFor(chain.rpcUrl);
    return createBalanceReader(() => client as unknown as BalanceClient);
  }, [chain.rpcUrl]);

  // Send: the shared send over the vault's signer; the transaction waits in the approval queue, and the approval page (below) is what approves it.
  const nativeSymbol = listConfiguredNetworks({ showTestNets: true }).find((n) => n.chainId === chain.chainId)?.symbol ?? 'ETH';
  const addressRef = useRef<string | undefined>(address);
  addressRef.current = address;
  const send = useMemo(
    () => createBrowserSend({ authenticator: core.authenticator, chain, from: () => addressRef.current, nativeSymbol: () => nativeSymbol }),
    [core, chain, nativeSymbol],
  );
  const [sendAmount, setSendAmount] = useState('');
  const [sendBusy, setSendBusy] = useState(false);
  const onSendSubmit = useCallback(
    async (params: BrowserSendParams) => {
      setSendBusy(true);
      try {
        const result = await send(params);
        if (result.ok) setSendAmount('');
        return result;
      } finally {
        setSendBusy(false);
      }
    },
    [send],
  );
  const approvalPage = useBrowserApproval(core.approvals, nativeSymbol, chain.rpcUrl);
  // the framing ExchangeBuilder page (development) asks for a signature before an account's website is saved or removed
  useEffect(() => {
    setSiteSigner(async (account, words, action) => {
      // the wallet locks itself after a while without use, and may still be showing the account: show the sign-in screen then
      await core.restore().catch(() => false);
      if (!core.vault.isUnlocked()) {
        await core.vault.lock?.();
        throw new Error('The wallet is locked. Sign in to the wallet, then press the button again.');
      }
      if (!core.vault.accounts().some((row) => row.address.toLowerCase() === account)) throw new Error(`This wallet does not hold the key of ${account}. Add that account to the wallet first.`);
      return core.authenticator.signMessage(account as `0x${string}`, words, { title: action === 'remove' ? 'Remove website' : 'Save website', message: `Sign to ${action} this account's website. This does not move any funds.` });
    });
    return () => setSiteSigner(null);
  }, [core]);
  // the Swap tab's trade button: a recipient's site opens in a new tab; the confirm popup shows this wallet's chain; no hosted trading provider and no affiliate fee
  const tradeHost = useMemo<TradeHost>(() => {
    const confirmHostState: StakeConfirmHostState = { chainId: chain.chainId };
    return { onRecipientSiteClick: (href: string) => void domPlatform.openUrl?.(href), useConfirmHost: () => confirmHostState };
  }, [chain.chainId]);

  // The account list and its selection: the wallet builds the list from the vault (the wallet object) and asks the host to make an account active. Without this the list falls back to SAMPLE rows and a pick saves nothing.
  // 2026-11-30 (owner: the account list and header read "N/A | Hardhat 3" while the account's own profile says "HH_BASE_3 | Wilma Flintstone"): the list is asked for each account's public profile (name and symbol), as the web app's list is. What is held already answers at once; the rest is
  // read once per address (the same profile reader every dropdown uses) and the list is built again when it lands, or when a refresh forgets the held profiles.
  const [profilesVersion, setProfilesVersion] = useState(0);
  const profilesAsked = useRef(new Set<string>());
  const profileRetries = useRef(new Map<string, number>());
  // 2026-12-30 (owner: after a reload the header read "N/A | Account 1"): a read profile is kept here too; the engine's caches can be emptied after the read, and an address already asked for is not asked again
  const profilesRead = useRef(new Map<string, { name?: string; symbol?: string }>());
  useEffect(() => subscribeProfileEpoch(() => { profilesAsked.current.clear(); profilesRead.current.clear(); setProfilesVersion((n) => n + 1); }), []);
  const describeAccount = useCallback((address: string) => {
    const held = peekAccountProfile(address);
    const key = address.toLowerCase();
    if (!profilesAsked.current.has(key)) {
      profilesAsked.current.add(key);
      // 2026-12-02 (owner: the header read "N/A | Hardhat 7" for an account whose profile says "HH_BASE_7 | Jane Baby Girl"): an answer with no name (the account service not ready yet, a failed read) used to be final, so the vault's name stayed for the whole session.
      // It is forgotten after a few seconds, so the next time the list is built the profile is asked for again.
      // (at most 3 more asks per account: an account that really has no profile must not be asked for for ever)
      const forget = () => {
        const tries = profileRetries.current.get(key) ?? 0;
        if (tries >= 3) return;
        profileRetries.current.set(key, tries + 1);
        setTimeout(() => { profilesAsked.current.delete(key); setProfilesVersion((n) => n + 1); }, 4000);
      };
      void resolveAccountProfile(address).then((profile) => { if (profile?.name || profile?.symbol) { profilesRead.current.set(key, { name: profile.name, symbol: profile.symbol }); setProfilesVersion((n) => n + 1); } else forget(); }).catch(forget);
    }
    return held && (held.name || held.symbol) ? { name: held.name, symbol: held.symbol } : profilesRead.current.get(key);
  }, []);
  const approverHost = useMemo(
    () => ({
      nativeWalletId: 'browserVault' as const,
      // this wallet's own group is on the account page only while "Merit (Web App)" is checked on the wallet list
      nativeListedAs: 'merit',
      describeAccount,
      platform: 'web' as const,
      setActiveAccount: async (picked: string) => {
        // an account another wallet holds is not the vault's to remember: it is kept beside it
        const ours = core.vault.accounts().some((row) => row.address.toLowerCase() === picked.toLowerCase());
        setExternalActive(ours ? undefined : picked);
        if (ours) await core.vault.setActive(picked); // the vault remembers the choice across reloads
        setAddress(picked);
      },
      clearActiveAccount: () => { setExternalActive(undefined); setAddress(undefined); },
      setActiveAuthenticator: (picked: string, id: Parameters<typeof core.wallet.setActiveAuthenticator>[1]) => core.wallet.setActiveAuthenticator(picked, id),
    }),
    [core, describeAccount, profilesVersion],
  );

  // the Rewards tab and the Sponsor tab's staking list: contract reads over the page's RPC, claims and un-stakes through the approval queue
  const sponsorHosts = useMemo(
    () => createBrowserSponsorHosts({ authenticator: core.authenticator, chainId: chain.chainId, rpcUrl: chain.rpcUrl, from: () => addressRef.current, onChanged: () => void refresh() }),
    [core, chain.chainId, chain.rpcUrl, refresh],
  );

  // 2026-11-23 (owner: the account image's right click opens Account Details): the shared account detail screen over this vault, as the extension has it: the vault says which accounts the wallet may edit and signs a profile save behind the approval page
  const accountDetailHost = useMemo(
    () =>
      accountDetailHostFromProfile({
        // 2026-12-17 (owner: the popup came up blank after a reload): a reload leaves the wallet LOCKED while the saved screen may be Account Details, and vault.accounts() throws "The wallet is locked" when locked; nothing caught it, so React unmounted the whole page and the password screen never showed. A locked wallet edits nothing.
        canEdit: (a) => { try { return core.vault.isUnlocked() && core.vault.accounts().some((row) => row.address.toLowerCase() === a.toLowerCase()); } catch { return false; } },
        resolveAvatar: async (a) => {
          const url = String(((await loadAccountRecord(a).catch(() => undefined)) as { logoURL?: unknown } | undefined)?.logoURL ?? '');
          return url ? ensureAbsoluteAssetURL(url) : undefined;
        },
        signMessage: (a, message) => core.authenticator.signMessage(a, message, { title: 'Save account profile', message: `Sign in to the account service to publish this account profile. This does not send a transaction.${accountServiceUrl() === window.location.origin ? '' : `\n\nCORS operation\nTo site: ${accountServiceUrl()}\nFrom site: ${window.location.origin}`}` }),
      }),
    [core],
  );

  // 2026-11-24 (owner: the Accounts drop-down (Add Account / Import Account / Import Wallet) did nothing here while the extension opened its screens): the wallet draws those screens only when the host supplies this. It adds to THIS browser's vault: the next account of its recovery phrase, or one imported by private key.
  const addAccountHost = useMemo<AddAccountHost>(
    () => ({
      targets: ['browserVault'],
      createAccount: async (_targetId, profile) => {
        const added = await core.vault.addAccount(profile?.name?.trim() || undefined);
        await core.vault.setActive(added.address);
        setAddress(added.address);
      },
      importAccount: async (privateKey, _targetId, profile) => {
        const added = await core.vault.importKey(privateKey, profile?.name?.trim() || undefined);
        await core.vault.setActive(added.address);
        setAddress(added.address);
      },
      // a second recovery phrase cannot sit beside the first in this browser's vault (importing one replaces the wallet), so the entry is offered but disabled with its reason
      unavailable: { importWallet: 'This browser wallet keeps one recovery phrase. Import a wallet from its setup screen.' },
    }),
    [core],
  );

  if (hasWallet === undefined) return null;

  const onboarding =
    hasWallet === false || setupOpen
      ? {
          createWallet: async (password: string, recoveryCode?: string) => {
            setSetupOpen(true);
            return core.onboarding.createWallet(password, recoveryCode);
          },
          discardWallet: async (password: string) => core.onboarding.discardWallet(password),
          completeSetup: async () => core.onboarding.completeSetup(),
          importWallet: async (phrase: string, password: string) => {
            setSetupOpen(true);
            return core.onboarding.importWallet(phrase, password);
          },
          restoreBackup: async (file: string, password: string) => {
            setSetupOpen(true);
            await core.onboarding.restoreBackup(file, password);
          },
          credentials: typeof navigator !== 'undefined' ? navigator.credentials : undefined,
          recoverBackup: async (file: string, methods: Parameters<typeof core.onboarding.recoverBackup>[1], newPassword: string) => {
            setSetupOpen(true);
            await core.onboarding.recoverBackup(file, methods, newPassword);
          },
          onDone: () => {
            // a new wallet starts with its own row ("Merit (Web App)") checked, so its accounts are on the account page
            walletListedStore.set('merit', true);
            setSetupOpen(false);
            void refresh();
          },
        }
      : undefined;

  // 2026-11-27 (owner: "Remove Account does nothing on sponsorcoin.org"): the browser wallet had no delete or change-password call, so those Config buttons did nothing. Both are the vault's own (it re-checks the password first); deleting wipes this browser's vault and the wallet returns to its first-run screen.
  const walletSession: WalletSessionHost = ({
      changePassword: (current, next) => core.vault.changeCredential({ kind: 'password', value: current }, { kind: 'password', value: next }),
      changePasswordNote: "Changing this re-encrypts the vault in this browser under the new password.",
      deleteWallet: (password) => core.vault.deleteWallet({ kind: 'password', value: password }),
      deleteWording: {
        title: 'Remove Merit Wallet',
        confirmLabel: 'Remove Permanently',
        warning: 'This permanently removes your Merit Wallet from this browser: all accounts and their private keys are deleted and the wallet password is removed. Only your Secret Recovery Phrase can bring them back.',
      },
      deleteButton: 'removeAccount',
  });
  const view = React.createElement(MeritWalletHostView, {
    host: {
      layout: { walletType, docked, fullWidth, onClose, onRefresh: () => { void onRefresh(); }, refreshing: reloading, refreshToken, onNavigationChange, seedTabOnStack: true },
      data: { wallet: core.wallet, nativeWalletId: 'browserVault', approverHost,
        // the account list is the vault's (approverHost); giving the empty list up front stops the component asking a hosted app for test accounts (the "falling back to sample data" error)
        accountGroups: [], chainId: chain.chainId, baseUrl: '', accountServiceUrl: dataSourceUrl(dataSourceId), activeAccountAddress: address ?? '', fetchBalance, rewardsHost: sponsorHosts.rewardsHost, stakingHost: sponsorHosts.stakingHost },
      selection: { approvalPage, onNetworkRowSelect, accountDetailHost, addAccountHost },
      slots: {
        configTestAccountsContent,
        configTestSitesContent,
        configDataSourceContent: React.createElement(DataSourcePanel, {
          // 2026-12-12: sending the top-token list to another site is an owner/admin write: sign in to that site with the active account (approval screen shows "CORS operation / To site / From site")
          signIn: (baseUrl: string) => { const from = addressRef.current ?? ''; if (!from) return Promise.reject(new Error('no active account')); return signInForToken({ baseUrl, address: from, signMessage: (message: string) => core.authenticator.signMessage(from, message, { title: 'Send top tokens', message: `Sign in to ${baseUrl} to send it the top-token list. This does not send a transaction.\n\nCORS operation\nTo site: ${baseUrl}\nFrom site: ${window.location.origin}` }) }); },
        }),
        configDisplaySizeContent: React.createElement(DisplaySizePanel, { percent: displayScale.percent, onPercentChange: (next: number) => (next === displayScale.defaultPercent ? displayScale.reset() : displayScale.setPercent(next)), defaultPercent: displayScale.defaultPercent, min: DISPLAY_PERCENT_MIN, max: DISPLAY_PERCENT_MAX }),
      },
      actions: { sendAmount, onSendAmountChange: setSendAmount, sendBusy, onSendSubmit, tradeHost },
      lock: {
        onboarding,
        passwordIconSrc: brandLogoSrc,
        securitySetup,
        onRecoverWallet: async (methods, newPassword) => {
          await core.vault.recoverWithMethods(methods, newPassword);
          await refresh();
        },
        recoveryMethods,
        phraseFreeRecovery: phraseFreeMethods.length === 2 && core.vault.recoverWithoutPhrase
          ? { methods: phraseFreeMethods, recover: async (methods, newPassword) => { await core.vault.recoverWithoutPhrase!(methods, newPassword); await refresh(); } }
          : undefined,
        onLegacyRecoverWallet: async (phrase: string, newPassword: string) => {
          await core.vault.recoverFromPhrase(phrase, { kind: 'password', value: newPassword });
          await refresh();
        },
      },
      config: { walletSession },
      platform: platform ? { platform } : undefined,
    },
  });
  // The wallet draws its own dark card (border, fill, rounded corners) around its screens, but the first-run setup screen is returned bare (the extension's side panel is that screen's card). On a page it needs the same card, so it gets the wallet's own frame here.
  // 2026-11-27 (owner: the recovery phrase page was cut off at the bottom with no way to scroll, so the next step was out of reach): the first-run screens sit in this scroll region, so a page taller than the window scrolls (the frame itself clips).
  const framed = onboarding ? React.createElement('div', { className: walletFrameClassName, style: walletFrameStyle.frame(fullWidth, docked) }, React.createElement('div', { style: { flex: 1, minHeight: 0, overflowY: 'auto' } }, view)) : view;
  const content = framed;
  // The wallet reads its panel tree, display stack and exchange context from its surroundings: mounted here, from the page's own storage, so it never depends on (or shares state with) an app around it.
  // 2026-11-24 (owner): a pinch on a header bar changes this page's Display Size (the same one the Config slider sets; a size equal to the screen's default is the default again)
  const pinchDisplay = (next: number) => (next === displayScale.defaultPercent ? displayScale.reset() : displayScale.setPercent(next));
  return React.createElement(BrowserProviders, { chainId: chain.chainId, address }, React.createElement(DisplayScaleProvider, { percent: displayScale.percent, onChange: pinchDisplay, min: DISPLAY_PERCENT_MIN, max: DISPLAY_PERCENT_MAX }, React.createElement(ChainFollower, { chainId: chain.chainId }), content));
}
