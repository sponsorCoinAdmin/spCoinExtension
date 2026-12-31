// File: src/panelPopupStore.ts
//
// 2026-12-31 (owner: the Web Site popup opens in the message panel, and goes onto the stack): a popup of a screen can be drawn inside MESSAGE_PANEL. The popup stays part of the screen that opened it (so nothing typed is lost) and is drawn
// into the message panel's slot; this store holds the slot and the panel's title. Host-independent.
import React from 'react';

export interface PanelPopup { owner: object; title: string; slot: HTMLElement | null; /** what the title bar's Back arrow says under the mouse */ backTitle?: string }
let state: PanelPopup | null = null;
// the panel's slot element outlives a popup that is replaced by another (its ref is not called again), so it is kept apart
let slotElement: HTMLElement | null = null;
// where the save a popup started stands. Such a save shows no card of its own when it succeeds: the popup says so itself, and stays on the screen
let saveState: 'none' | 'running' | 'saved' | 'failed' = 'none';
const listeners = new Set<() => void>();
// 2026-12-31 (owner: Back with unsaved changes warns first): the open popup may take a Back press for itself
let guard: { owner: object; take: () => boolean } | null = null;
const set = (next: PanelPopup | null) => { state = next; listeners.forEach((listener) => listener()); };

export const panelPopupStore = {
  open(owner: object, title: string): void { set({ owner, title, slot: slotElement }); },
  release(owner: object): void { if (guard?.owner === owner) guard = null; if (state?.owner === owner) set(null); },
  guardBack(owner: object, take: () => boolean): void { guard = { owner, take }; },
  /** True when the popup took the Back press: the caller then leaves the screen where it is. */
  takeBack: (): boolean => guard?.take() ?? false,
  setBackTitle(owner: object, backTitle: string | undefined): void { if (state?.owner === owner && state.backTitle !== backTitle) set({ ...state, backTitle }); },
  startSave(): void { saveState = 'running'; },
  saveState: () => saveState,
  /** The account was saved: true when a popup asked for it (no success card then). */
  saveSucceeded(): boolean { const asked = saveState === 'running'; if (asked) saveState = 'saved'; return asked; },
  /** The save is over, however it left: still running here means it did not happen. */
  saveEnded(): void { if (saveState === 'running') saveState = 'failed'; },
  setSlot(slot: HTMLElement | null): void { slotElement = slot; if (state && state.slot !== slot) set({ ...state, slot }); },
  subscribe(listener: () => void): () => void { listeners.add(listener); return () => listeners.delete(listener); },
  getSnapshot: (): PanelPopup | null => state,
  getServerSnapshot: (): PanelPopup | null => null,
};

/** True inside a wallet that has a message panel to draw popups in; elsewhere a popup stays a dialog over the page. */
export const PanelPopupHost = React.createContext(false);
