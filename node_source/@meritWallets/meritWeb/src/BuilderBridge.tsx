// File: src/BuilderBridge.tsx
//
// 2026-12-28 (owner: the ExchangeBuilder page shows the framed wallet's panel tree, to compare with /Test): a bridge to the page that frames the wallet.
// The builder asks with 'merit-builder/hello'; the wallet answers with a copy of its exchange context and display stacks, and sends a new copy when they change.
// The changes the builder can make are 'merit-builder/panel' {panel, open} (the same open and hide the wallet's own panel tree does) and 'merit-builder/reset-panels'. It cannot unlock, sign or edit anything.
// Rules: dev server only, only the listed parent origin, and anything that looks like a secret is blanked before it leaves.
import React, { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useDisplayStack, useExchangeContext, usePanelTree, usePanelVisibilityMap } from '@sponsorcoin/spcoin-exchange-engine';
import { getEntryParms, getPanelParmsVersion, getStacksByName, subscribePanelParms, type PanelName } from '@sponsorcoin/spcoin-common/panels';
import { PANEL_TREE_PROTECTED, useResetAllPanels } from '@sponsorcoin/spcoin-panels';
import { offerUserTheme, setDeployerColors } from '@sponsorcoin/spcoin-common/styles';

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
  lift.textContent = 'html,body,#root,[style*="height: 100%"]{height:auto!important}[style*="height: 100%"],[style*="max-height"]:not([style*="max-height: 0px"]){max-height:none!important;transition:none!important}';
  document.head.appendChild(lift);
  const height = Math.ceil((document.getElementById('root') ?? document.body).getBoundingClientRect().height);
  lift.remove();
  for (const [element, top] of scrolled) element.scrollTop = top;
  return height;
}

function Bridge(): null {
  const { exchangeContext } = useExchangeContext();
  const { displayStackIds } = useDisplayStack();
  const visibility = usePanelVisibilityMap();
  const parmsVersion = useSyncExternalStore(subscribePanelParms, getPanelParmsVersion, getPanelParmsVersion);
  const parent = useRef('');
  const tree = usePanelTree();
  const resetAllPanels = useResetAllPanels();
  // Config > Theme Colors, for the wallet framed by ExchangeBuilder
  useEffect(() => offerUserTheme(true), []);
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
      if (message?.type === 'merit-builder/hello') {
        parent.current = event.origin;
        send();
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
  return dev && typeof window !== 'undefined' && window.parent !== window ? <Bridge /> : null;
}
