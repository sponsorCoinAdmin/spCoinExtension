// File: src/account/AccountRolesRow.tsx
// 2026-12-08 (owner): two rows at the top of the account table, above the grey Field Name / Value header: a grey centred "Display Account Meta Data" title and a 3-column row of Sponsor, Recipient and Agent boxes (Recipient and Agent still register the account).
//
// 2026-12-08 (owner: the checkboxes sit under the picture's button row, Sponsor first and, to the right of it, Register as Recipient and Register as Agent): the account's role boxes, drawn once, always visible (not part of the Meta table that opens and closes).
//   Sponsor: shows whether this account IS a Sponsor on the network, from its saved account types (the S of the S R A strip). It is read only: an account becomes a Sponsor by sponsoring, not by registering.
//   Register as Recipient / Register as Agent: list the account in the shared Recipients / Agents registry (checked) or take it out (unchecked), as they did inside the form. Register as Agent also opens the agent trading section, drawn under this row by the screen.
'use client';

import React from 'react';
import { WALLET_CLASS, accountTableStyle } from '@sponsorcoin/spcoin-common/styles';

export interface AccountRolesRowProps {
  /** May the wallet change this account's registry entries now? */
  editable: boolean;
  isLoading: boolean;
  registered: { recipients: boolean; agents: boolean };
  /** The title row opens and closes the account's whole data table (2026-12-09, owner). */
  metaOpen: boolean;
  onToggleMeta(): void;
  onChange(role: 'recipients' | 'agents', checked: boolean): void;
}

export default function AccountRolesRow({ editable, isLoading, registered, onChange, metaOpen, onToggleMeta }: AccountRolesRowProps) {
  const registry = [
    { role: 'recipients' as const, label: 'Recipient', checked: registered.recipients, title: 'List this account in the shared Recipients registry. Unchecked, it is removed from that file.' },
    { role: 'agents' as const, label: 'Agent', checked: registered.agents, title: 'List this account in the shared Agents registry. Unchecked, it is removed from that file.' },
  ];
  const boxes = [
    ...registry.map(({ role, label, checked, title }) => ({ key: role, label, checked: editable && checked, disabled: !editable || isLoading, title, onChange: (value: boolean) => onChange(role, value) })),
  ];
  return (
    <>
      <div style={accountTableStyle.contents}>
        <button type="button" id="ACCOUNT_ROLES_TITLE" className={WALLET_CLASS.hoverWhite} style={accountTableStyle.titleButton} aria-expanded={metaOpen} onClick={onToggleMeta}>{metaOpen ? 'Close Account Meta Data' : 'Display Account Meta Data'}</button>
      </div>
      <div style={accountTableStyle.contents}>
        <div id="ACCOUNT_ROLES_ROW" style={accountTableStyle.rolesRow('a')}>
          {boxes.map(({ key, label, checked, disabled, title, onChange: change }) => (
            <label key={key} style={accountTableStyle.roleItem} title={title} htmlFor={`account-role-${key}`}>
              <span>{label}</span>
              <input type="checkbox" id={`account-role-${key}`} style={accountTableStyle.roleBox(disabled)} checked={checked} disabled={disabled} readOnly={!change} onChange={change ? (e) => change(e.target.checked) : undefined} />
            </label>
          ))}
        </div>
      </div>
    </>
  );
}
