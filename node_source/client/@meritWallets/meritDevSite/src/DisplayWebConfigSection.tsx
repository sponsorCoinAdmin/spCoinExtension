// File: src/DisplayWebConfigSection.tsx  (@meritWallets/meritDevSite)
//
// 2026-11-28 (owner: "Display Web should be outside the wallet; it is the web app's setting, not a wallet attribute"): the web page's own Config section, moved OUT of the wallet's Config panel. It says where the web page puts the wallet when it pops it up (Center, Fixed, Float, Split Pane, Top), whether the page behind it is dimmed, and whether the wallet is modal.
// The wallet draws none of this: the web app builds this section and hands it to the wallet's Config list through its host-sections slot, so the release wallet, the extension and the phones show no Display Web row at all.
// 2026-11-28 (owner: the only place this should come from is meritDevSite): it lives with the other test-project sections (Test Accounts, Test Sites), not in the shared panels library the extension and phones carry. The values and handlers come from the web app, which owns the placement settings.
'use client';

import { walletConfigPanelStyle } from '@sponsorcoin/spcoin-common/styles';
import { CheckboxRow, ConfigSection, RadioRow, type MeritWalletLocation } from '@sponsorcoin/spcoin-panels';

const LOCATION_OPTIONS: Array<{ value: MeritWalletLocation; label: string }> = [
  { value: 'CENTER', label: 'Center' },
  { value: 'FIXED', label: 'Fixed' },
  { value: 'FLOATING', label: 'Float' },
  { value: 'SPLIT_PANE', label: 'Split Pane' },
  { value: 'STICK_TO_TOP', label: 'Top' },
];

export interface DisplayWebConfigSectionProps {
  location?: MeritWalletLocation;
  onLocationChange?: (loc: MeritWalletLocation) => void;
  showBackgroundPage?: boolean;
  onShowBackgroundPageChange?: (show: boolean) => void;
  modalMode?: boolean;
  onModalModeChange?: (modal: boolean) => void;
}

export default function DisplayWebConfigSection({
  location = 'STICK_TO_TOP',
  onLocationChange,
  showBackgroundPage = false,
  onShowBackgroundPageChange,
  modalMode = false,
  onModalModeChange,
}: DisplayWebConfigSectionProps) {
  return (
    <ConfigSection title="Display Web">
      <span style={walletConfigPanelStyle.span3}>Merit Wallet Placement Location</span>
      <div>
        {LOCATION_OPTIONS.map((option) => (
          <RadioRow
            key={option.value}
            label={option.label}
            active={location === option.value}
            name="merit-wallet-location"
            value={option.value}
            onSelect={onLocationChange ? () => onLocationChange(option.value) : undefined}
          />
        ))}
      </div>
      <CheckboxRow label="Show Background Page" checked={showBackgroundPage} onSelect={onShowBackgroundPageChange} />
      <CheckboxRow label="Modal Mode" checked={modalMode} onSelect={onModalModeChange} />
    </ConfigSection>
  );
}
