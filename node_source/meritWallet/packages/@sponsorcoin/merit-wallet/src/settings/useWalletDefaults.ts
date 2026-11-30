// File: settings/useWalletDefaults.ts
//
// 2026-11-29 (owner: the Settings pane, "persisted and can change"): the wallet's default values, kept in the platform's own preference store (the wallet never touches the device itself). The rules are in walletDefaults.ts.
import { useCallback, useRef, useState } from 'react';
import { usePlatform } from '../platform/platform';
import {
  DEFAULTS_STORAGE_KEY,
  parseDefaults,
  populateDefaults,
  serializeDefaults,
  setDefault,
  type DefaultEntity,
  type DefaultField,
  type DefaultNetwork,
  type FoundDefaults,
  type WalletDefaults,
} from './walletDefaults';

export interface WalletDefaultsApi {
  defaults: WalletDefaults;
  /** Fill every EMPTY default from what the network and the wallet can tell now (see populateDefaults). Saves only when something was filled. */
  populate(chainId: number | undefined, found: FoundDefaults): void;
  /** Set one default (or clear it with undefined). A token default is kept for `chainId`. Saved at once. */
  setField(chainId: number | undefined, field: DefaultField, value: DefaultEntity | DefaultNetwork | undefined): void;
}

export function useWalletDefaults(): WalletDefaultsApi {
  const { storage } = usePlatform();
  const [defaults, setDefaults] = useState<WalletDefaults>(() => parseDefaults(storage.get(DEFAULTS_STORAGE_KEY)));
  // the newest value, for a pick that arrives much later than the render that made its callback (the same stale-closure rule the wallet's other list picks follow)
  const latest = useRef(defaults);
  latest.current = defaults;

  const commit = useCallback((next: WalletDefaults) => {
    if (next === latest.current) return;
    latest.current = next;
    setDefaults(next);
    storage.set(DEFAULTS_STORAGE_KEY, serializeDefaults(next));
  }, [storage]);

  const populate = useCallback((chainId: number | undefined, found: FoundDefaults) => {
    commit(populateDefaults(latest.current, chainId, found));
  }, [commit]);

  const setField = useCallback((chainId: number | undefined, field: DefaultField, value: DefaultEntity | DefaultNetwork | undefined) => {
    commit(setDefault(latest.current, chainId, field, value));
  }, [commit]);

  return { defaults, populate, setField };
}
