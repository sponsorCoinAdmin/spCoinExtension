// File: src/panelPopupStore.ts
//
// 2026-12-31 (owner: the Web Site popup opens in the message panel, and goes onto the stack): a popup of a screen can be drawn inside MESSAGE_PANEL. The popup stays part of the screen that opened it (so nothing typed is lost) and is drawn
// into the message panel's slot; this store holds the slot and the panel's title. Host-independent.
import React from 'react';
let state = null;
// the panel's slot element outlives a popup that is replaced by another (its ref is not called again), so it is kept apart
let slotElement = null;
// where the save a popup started stands. Such a save shows no card of its own when it succeeds: the popup says so itself, and stays on the screen
let saveState = 'none';
const listeners = new Set();
// 2026-12-31 (owner: Back with unsaved changes warns first): the open popup may take a Back press for itself
let guard = null;
const set = (next) => { state = next; listeners.forEach((listener) => listener()); };
export const panelPopupStore = {
    open(owner, title) { set({ owner, title, slot: slotElement }); },
    release(owner) { if (guard?.owner === owner)
        guard = null; if (state?.owner === owner)
        set(null); },
    guardBack(owner, take) { guard = { owner, take }; },
    /** True when the popup took the Back press: the caller then leaves the screen where it is. */
    takeBack: () => guard?.take() ?? false,
    setBackTitle(owner, backTitle) { if (state?.owner === owner && state.backTitle !== backTitle)
        set({ ...state, backTitle }); },
    startSave() { saveState = 'running'; },
    saveState: () => saveState,
    /** The account was saved: true when a popup asked for it (no success card then). */
    saveSucceeded() { const asked = saveState === 'running'; if (asked)
        saveState = 'saved'; return asked; },
    /** The save is over, however it left: still running here means it did not happen. */
    saveEnded() { if (saveState === 'running')
        saveState = 'failed'; },
    setSlot(slot) { slotElement = slot; if (state && state.slot !== slot)
        set({ ...state, slot }); },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    getSnapshot: () => state,
    getServerSnapshot: () => null,
};
/** True inside a wallet that has a message panel to draw popups in; elsewhere a popup stays a dialog over the page. */
export const PanelPopupHost = React.createContext(false);
