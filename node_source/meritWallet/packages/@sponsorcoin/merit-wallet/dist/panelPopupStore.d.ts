import React from 'react';
export interface PanelPopup {
    owner: object;
    title: string;
    slot: HTMLElement | null; /** what the title bar's Back arrow says under the mouse */
    backTitle?: string;
}
export declare const panelPopupStore: {
    open(owner: object, title: string): void;
    release(owner: object): void;
    guardBack(owner: object, take: () => boolean): void;
    /** True when the popup took the Back press: the caller then leaves the screen where it is. */
    takeBack: () => boolean;
    setBackTitle(owner: object, backTitle: string | undefined): void;
    startSave(): void;
    saveState: () => "none" | "saved" | "running" | "failed";
    /** The account was saved: true when a popup asked for it (no success card then). */
    saveSucceeded(): boolean;
    /** The save is over, however it left: still running here means it did not happen. */
    saveEnded(): void;
    setSlot(slot: HTMLElement | null): void;
    subscribe(listener: () => void): () => void;
    getSnapshot: () => PanelPopup | null;
    getServerSnapshot: () => PanelPopup | null;
};
/** True inside a wallet that has a message panel to draw popups in; elsewhere a popup stays a dialog over the page. */
export declare const PanelPopupHost: React.Context<boolean>;
