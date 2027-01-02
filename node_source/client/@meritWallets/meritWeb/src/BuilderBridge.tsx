// File: src/BuilderBridge.tsx
//
// 2026-12-28 (owner: the ExchangeBuilder page shows the framed wallet's panel tree, to compare with /Test): a bridge to the page that frames the wallet.
// The builder asks with 'merit-builder/hello'; the wallet answers with a copy of its exchange context and display stacks, and sends a new copy when they change.
// The changes the builder can make are 'merit-builder/panel' {panel, open} (the same open and hide the wallet's own panel tree does) and 'merit-builder/reset-panels'. It cannot unlock, sign or edit anything.
// 2026-12-29 (owner: move the framed wallet like a popup): dragging the header sends 'merit-frame/drag' {dx, dy}; the page moves the frame and answers 'merit-frame/dragged'.
// 2026-12-30 (owner: saving or removing an account's website needs the account's key): 'merit-frame/sign-site' {id, action, role, address, digest} is approved in the wallet and answered with 'merit-frame/site-signed'. The wallet writes the words it signs, so the page cannot have anything else signed.
// 2027-01-01: a wallet drawn straight into a page (inPage.ts) gets the same messages; the page and the wallet share one window, which is also its own parent.
// Rules: dev server only, only the listed parent origin, and anything that looks like a secret is blanked before it leaves.
import React, { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { clearRoleRecordCache, hydrateAccountFromAddress, loadAccountRecord, useAgentAccount, useRecipientAccount, useDisplayStack, useExchangeContext, usePanelTree, usePanelVisibilityMap } from '@sponsorcoin/spcoin-exchange-engine';
import { getEntryParms, getPanelParmsVersion, getStacksByName, subscribePanelParms, type PanelName } from '@sponsorcoin/spcoin-common/panels';
import { PANEL_TREE_PROTECTED, useResetAllPanels } from '@sponsorcoin/spcoin-panels';
import { startWalletTheme, setDeployerColors } from '@sponsorcoin/spcoin-common/styles';
import { readsRecordServer, startBatches } from './startBatches';
import { inPageHost } from './inPage';

const BUILDER_ORIGINS = ['http://localhost:3000'];
const SECRET_NAME = /password|passwd|secret|private|mnemonic|seed|phrase|masterkey|recovery|totp|otp|signature|authorization|apikey|jwt|sessionkey/i;

function safeCopy(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value ?? null, (key, v) => (key && SECRET_NAME.test(key) ? '(hidden)' : typeof v === 'bigint' ? v.toString() : v)));
}

/**
 * The height the wallet's content needs, whatever the frame's height is now: the 100% heights are lifted for one synchronous measurement, then put back with the scroll positions. Nothing is repainted in between.
 */
function naturalHeight(): number {
  const scrolled = Array.from(document.querySelectorAll('*')).filter((e) => e.scrollTop > 0).map((e) => [e, e.scrollTop] as const);
  const lift = document.createElement('style');
  // 2026-12-29 (owner: the Login picture shrank and the frame followed it down): a screen that caps itself to the frame (inline max-height) is uncapped too, so its pictures are measured at full size.
  // A panel folded shut (max-height 0) stays shut.
  lift.textContent = 'html,body,#root,#merit-wallet,[style*="height: 100%"]{height:auto!important}[style*="height: 100%"],[style*="max-height"]:not([style*="max-height: 0px"]){max-height:none!important;transition:none!important}';
  document.head.appendChild(lift);
  const height = Math.ceil((inPageHost()?.firstElementChild ?? document.getElementById('root') ?? document.body).getBoundingClientRect().height);
  lift.remove();
  for (const [element, top] of scrolled) element.scrollTop = top;
  return height;
}

type SiteSigner = (address: string, message: string, action: 'save' | 'remove') => Promise<string>;
let siteSigner: SiteSigner | null = null;
/** The wallet gives the bridge its way to sign once the person has approved. */
export function setSiteSigner(signer: SiteSigner | null): void {
  siteSigner = signer;
}

async function signSite(request: { id?: unknown; action?: unknown; role?: unknown; address?: unknown; digest?: unknown }, origin: string): Promise<void> {
  const reply = (answer: Record<string, unknown>) => window.parent.postMessage({ type: 'merit-frame/site-signed', id: request.id, ...answer }, origin);
  const action = request.action === 'remove' ? 'remove' : 'save';
  const role = request.role === 'recipient' || request.role === 'agent' ? request.role : 'sponsor';
  const address = String(request.address ?? '').toLowerCase();
  const digest = String(request.digest ?? '');
  if (!/^0x[0-9a-f]{40}$/.test(address) || !/^([0-9a-f]{64}|-)$/.test(digest)) return reply({ error: 'The request is not a website request.' });
  if (!siteSigner) return reply({ error: 'The wallet is not ready. Unlock it and try again.' });
  const time = Date.now();
  // the server rebuilds these words from the same values (ExchangeBuilder/website/route.ts)
  const words = ['Merit website', `Action: ${action}`, `Account: ${address}`, `Role: ${role}`, `Content: ${digest}`, `Time: ${time}`].join('\n');
  try {
    reply({ signature: await siteSigner(address, words, action), time });
  } catch (error) {
    reply({ error: (error as Error)?.message || 'Not signed.' });
  }
}

/** How far down from the top of the wallet a drag can start: the account header and the title under it. */
const DRAG_HEIGHT = 130;

/** Sends header drags to the framing page. Distances are inside the frame, which follows the pointer, so browser zoom does not matter. */
function watchDrag(): () => void {
  let grab: { x: number; y: number } | null = null;
  // one move at a time: the next is measured after the frame has moved
  let waiting = false;
  const down = (event: PointerEvent) => {
    const target = event.target as HTMLElement;
    const box = inPageHost();
    if (box && !box.contains(target)) return;
    const fromTop = event.clientY - (box ? box.getBoundingClientRect().top : 0);
    if (event.button !== 0 || fromTop > DRAG_HEIGHT || target.closest('button, input, select, textarea, a, [role="button"]') || getComputedStyle(target).cursor === 'pointer') return;
    grab = { x: event.clientX, y: event.clientY };
    waiting = false;
    target.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  const move = (event: PointerEvent) => {
    if (!grab || waiting) return;
    const dx = event.clientX - grab.x;
    const dy = event.clientY - grab.y;
    if (!dx && !dy) return;
    waiting = true;
    // a frame moves under the pointer, so the grab point stays; in a page the pointer's own position moves on
    if (inPageHost()) grab = { x: event.clientX, y: event.clientY };
    window.parent.postMessage({ type: 'merit-frame/drag', dx, dy }, '*');
  };
  const up = () => { grab = null; };
  const moved = (event: MessageEvent) => {
    if (event.source === window.parent && (event.data as { type?: string } | null)?.type === 'merit-frame/dragged') waiting = false;
  };
  const listeners = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['message', moved]] as [string, EventListener][];
  for (const [name, listener] of listeners) window.addEventListener(name, listener);
  return () => { for (const [name, listener] of listeners) window.removeEventListener(name, listener); };
}

function Bridge(): null {
  const { exchangeContext } = useExchangeContext();
  const { displayStackIds } = useDisplayStack();
  const visibility = usePanelVisibilityMap();
  const parmsVersion = useSyncExternalStore(subscribePanelParms, getPanelParmsVersion, getPanelParmsVersion);
  const parent = useRef('');
  const tree = usePanelTree();
  const resetAllPanels = useResetAllPanels();
  // 2026-12-31 (owner): a site names its accounts on the wallet's address; the Recipient and Agent are selected at the start. The Sponsor is whoever signs in, so that one is not set.
  const [, setRecipient] = useRecipientAccount();
  const [, setAgent] = useAgentAccount();
  useEffect(() => {
    const box = inPageHost();
    const asked = box ? new URLSearchParams(box.dataset as Record<string, string>) : new URLSearchParams(window.location.search);
    for (const [name, set] of [['recipient', setRecipient], ['agent', setAgent]] as const) {
      const address = asked.get(name) ?? '';
      if (/^0x[0-9a-f]{40}$/i.test(address)) void hydrateAccountFromAddress(address as `0x${string}`).then(set);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the page starts
  }, []);
  // the framed page is the wallet: its body follows the theme
  useEffect(() => startWalletTheme(!inPageHost()), []);
  useEffect(watchDrag, []);
  // 2026-12-30: the builder's frame (and the websites it saves, which frame the same address and never say hello) reads account records from the data server
  useEffect(() => {
    // 2027-01-02 (owner: spinners in the wallet with no login): the account records arrive in one batch
    if (readsRecordServer()) startBatches();
  }, []);
  const controls = useRef({ tree, visibility, resetAllPanels });
  controls.current = { tree, visibility, resetAllPanels };

  const snapshot = useMemo(() => {
    const ctx = (exchangeContext ?? {}) as unknown as { settings?: unknown; apiCoreSyncedMembers?: Record<string, unknown> };
    const stacks = getStacksByName();
    const named = (tab: string) => (stacks[tab] ?? []).map((id) => { const parms = getEntryParms(tab, String(id)); return parms ? { id: String(id), name: String(id), parms } : { id: String(id), name: String(id) }; });
    return safeCopy({
      exchangeContext: { settings: ctx.settings, ...ctx.apiCoreSyncedMembers, displayPanels: undefined, panelTreeView: undefined },
      panels: Object.fromEntries(visibility),
      displayStacks: {
        swapStack: named('TRADING_STATION_PANEL'),
        sendStack: named('SEND_PANEL'),
        sponsorStack: named('SPONSORSHIP_PANEL'),
        rewardsStack: named('MANAGE_SPONSORSHIPS_PANEL'),
        configStack: named('WALLET_CONFIG_PANEL'),
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- displayStackIds and parmsVersion are the change signals for the stack registry
  }, [exchangeContext, visibility, displayStackIds, parmsVersion]);

  const latest = useRef(snapshot);
  latest.current = snapshot;
  const send = () => window.parent.postMessage({ type: 'merit-builder/context', data: latest.current }, parent.current);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      const message = event.data as { type?: string; panel?: unknown; open?: unknown } | null;
      // "Flex height": any page allowed to frame the wallet (the saved file too, origin "null") may ask how tall it is; the answer is that one number
      if (message?.type === 'merit-frame/height?') window.parent.postMessage({ type: 'merit-frame/height', height: naturalHeight() }, '*');
      // the colour theme of the page framing the wallet; an empty one puts the wallet's own colours back
      if (message?.type === 'merit-frame/theme') setDeployerColors((message as { colors?: unknown }).colors);
      if (!BUILDER_ORIGINS.includes(event.origin)) return;
      if ((message as { type?: string } | null)?.type === 'merit-frame/sign-site') void signSite(message as Parameters<typeof signSite>[0], event.origin);
      // 2026-12-30 (owner): a website is saved for the account the wallet is signed in as; the saved page asks which that is
      if ((message as { type?: string } | null)?.type === 'merit-frame/account?') {
        const now = latest.current as { exchangeContext?: { accounts?: { activeAccount?: { address?: unknown } } } };
        window.parent.postMessage({ type: 'merit-frame/account', address: String(now.exchangeContext?.accounts?.activeAccount?.address ?? '') }, event.origin);
      }
      if (message?.type === 'merit-builder/hello') {
        parent.current = event.origin;
        send();
      }
      // 2026-12-30: the builder saved or removed this account's website: read its records again
      if ((message as { type?: string } | null)?.type === 'merit-frame/account-changed') {
        const address = String((message as { address?: unknown }).address ?? '');
        clearRoleRecordCache();
        void loadAccountRecord(address, { forceRefresh: true }).catch(() => undefined);
      }
      // the same steps as "Reset All Panels" in Config > Exchange Context Layout
      if (message?.type === 'merit-builder/reset-panels') {
        controls.current.resetAllPanels();
      }
      if (message?.type === 'merit-builder/panel') {
        const panel = message.panel as PanelName;
        const now = controls.current;
        // only a panel the wallet knows, and never one the tree itself refuses to touch
        if (!now.visibility.has(panel) || PANEL_TREE_PROTECTED.has(panel)) return;
        if (message.open === true) now.tree.openPanel(panel, 'BuilderBridge:open');
        else now.tree.setPanelVisible(panel, false, 'BuilderBridge:hide');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (parent.current) send();
  }, [snapshot]);

  return null;
}

export default function BuilderBridge() {
  const dev = (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV;
  return dev && typeof window !== 'undefined' && (window.parent !== window || inPageHost()) ? <Bridge /> : null;
}
