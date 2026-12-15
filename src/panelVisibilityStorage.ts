// File: src/panelVisibilityStorage.ts
//
// chrome.storage.local-backed persistence for the panel-visibility state, by panel NAME (the same key as the web app). One dedicated key per concern, read once before the first render.
// The registry's boot is synchronous while chrome.storage.local is not, so the saved value is read in renderWallet()'s existing Promise.all (before the first render) and handed to bootstrapPanelVisibility.
// 2026-12-14: names only. The numeric snapshot, the numeric list in the saved ExchangeContext and every migration from them are gone; a layout saved by an older build starts from the registered defaults.

import { parsePanelVisibilitySnapshot, parseMigrationMarkers, applyDefaultOnToSnapshot } from '@sponsorcoin/spcoin-exchange-engine';
import { hydrateByName, snapshotByName, subscribePanelNames } from '@sponsorcoin/spcoin-common/panels';

const NAMES_KEY = 'spcoin_panel_visibility_names';
// 2026-10-05, on request: a panel whose authored default became ON never reaches a RETURNING install (the saved map holds the old `false`), so each bump is applied once here, then recorded.
const MIGRATIONS_KEY = 'spcoin_panel_visibility_migrations';
// (the default-on list itself and the rules that apply it are the engine's shared ones; this file only reads and writes chrome.storage)

export type SavedPanelNames = Record<string, boolean>;

/** The saved name map, with the default-on bumps applied once. null when nothing valid was saved. */
export async function readPanelVisibility(): Promise<SavedPanelNames | null> {
  try {
    const stored = await chrome.storage.local.get([NAMES_KEY, MIGRATIONS_KEY]);
    const saved = parsePanelVisibilitySnapshot(stored[NAMES_KEY]);
    if (!saved) return null;
    const done = parseMigrationMarkers(stored[MIGRATIONS_KEY]);
    const { snapshotChanged, markersChanged } = applyDefaultOnToSnapshot(saved, done);
    if (snapshotChanged || markersChanged) {
      await chrome.storage.local.set({ [MIGRATIONS_KEY]: [...done], ...(snapshotChanged ? { [NAMES_KEY]: saved } : {}) });
    }
    return saved;
  } catch (error) {
    console.error('Failed to read persisted panel visibility:', error);
    return null;
  }
}

let booted = false;

/** Load the saved map into the registry and save every later change back (only panels that remember their state).
 *  Call ONCE from renderWallet(), inside its existing storage-read Promise.all, BEFORE root.render(): seeding later would flash every panel at its default for a frame.
 *  Idempotent, so a stray second call cannot stomp visibility the user has since changed. */
export function bootstrapPanelVisibility(saved: SavedPanelNames | null): void {
  if (booted) return;
  booted = true;
  try {
    if (saved) hydrateByName(saved);
  } catch {
    // a bad saved value leaves the defaults
  }
  let last = JSON.stringify(snapshotByName());
  subscribePanelNames(() => {
    const now = JSON.stringify(snapshotByName());
    if (now === last) return;
    last = now;
    void chrome.storage.local.set({ [NAMES_KEY]: JSON.parse(now) }).catch((error) => console.error('Failed to persist panel names:', error));
  });
}
