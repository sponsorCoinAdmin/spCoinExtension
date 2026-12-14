// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/radioPanelGroups.ts
//
// 2026-12-14: the radio groups now come from the REGISTRY, not the enum: each panel's addPageMapping meta names its radioGroup, and the group's fallback panel carries radioFallback (TRADING_STATION_PANEL for the main overlays).
// Built when the wallet mounts, after every component has registered its panels (a module-level constant here would be evaluated before they did).
// Group rules, kept from the earlier table: "exactly 0 or 1 visible" groups (account modes, rewards modes, active-list modes, add-wallet modes) have NO fallback, because 0 visible is a legitimate state; ASSET_RADIO_PANELS deliberately has none either (all twelve detail panels closed is a legitimate state). Only the main overlays fall back (to Trading Station: "in the wallet radio panels at least 1 should be selected").
// 2026-11-01 (owner rule, docs/re-architect_WIP/meritFixes.txt "PANEL CLOSE RULE"): closing a panel closes just that panel, nothing else; no group has a container.
import { getRadioPanelGroups, type RadioPanelGroupDef } from '@sponsorcoin/spcoin-common/panels';

export function radioPanelGroupsWithFallbacks(): RadioPanelGroupDef[] {
  return getRadioPanelGroups();
}

// manageRadioPanels=false's no-op input. Module-level so it is one stable reference across renders: a fresh empty array each render
// would retrigger useEnforceRadioPanelGroups' own useMemo / useEffect for no reason.
export const EMPTY_RADIO_PANEL_GROUPS: RadioPanelGroupDef[] = [];
