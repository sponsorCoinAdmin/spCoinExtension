// File: src/debug/PanelSystemConfigSection.tsx
//
// 2026-12-13 (owner): TEMPORARY card at the top of the Config tab. The numeric panel system and the name-keyed one run side by side; this check box makes the name-keyed one the authority, live (no reload), so the two can be compared on a running wallet. Delete it, with the old system, when the owner calls a go.
'use client';

import { useState } from 'react';
import { debugBugStyle } from '@sponsorcoin/spcoin-common/styles';
import { controlByNames, setPanelControl } from '@sponsorcoin/spcoin-exchange-engine';

export function PanelSystemConfigSection() {
  const [names, setNames] = useState<boolean>(() => controlByNames());
  return (
    <div style={debugBugStyle.sectionCard}>
      <label style={debugBugStyle.sectionLabel}>
        <span style={debugBugStyle.sectionIcon} aria-hidden="true">⇄</span>
        <span style={debugBugStyle.sectionName}>Name-keyed panels (temporary)</span>
        <span style={debugBugStyle.sectionCheckBox(names)}>
          <svg viewBox="0 0 24 24" fill="none" stroke={debugBugStyle.sectionCheckInk} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={debugBugStyle.sectionCheckMark} aria-hidden="true">
            {names ? <polyline points="4,12.5 9.5,18 20,6" /> : <path d="M5 5L19 19M19 5L5 19" />}
          </svg>
          <input
            type="checkbox"
            id="MERIT_PANEL_SYSTEM_CHECK"
            title="On: the name-keyed panel system is the authority. Off: the numeric (old) one."
            style={debugBugStyle.sectionCheckInput}
            checked={names}
            onChange={(event) => {
              setPanelControl(event.target.checked);
              setNames(event.target.checked);
            }}
          />
        </span>
      </label>
    </div>
  );
}
