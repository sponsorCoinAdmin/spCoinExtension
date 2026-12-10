// File: src/account/AccountRolesRow.tsx
// 2026-12-10 (owner): the Sponsor / Recipient / Agent RADIO buttons, on one row under the picture's "Select Preview Image" button row (left, centre, right). Exactly one is selected, and only that account type's group (header, table, buttons) is shown below.
// They are the same dot + label RadioRow as the Password Settings options (green dot = selected, red = not). They only choose what is shown: whether the account is listed in the shared Recipients / Agents registries is not set here.
'use client';

import React from 'react';
import { accountTableStyle } from '@sponsorcoin/spcoin-common/styles';
import { RadioRow } from '@sponsorcoin/spcoin-panels';

export type AccountRoleView = 'sponsor' | 'recipient' | 'agent';

export interface AccountRolesRowProps {
  value: AccountRoleView;
  onChange(role: AccountRoleView): void;
}

const OPTIONS: { role: AccountRoleView; label: string; at: 'start' | 'center' | 'end' }[] = [
  { role: 'sponsor', label: 'Sponsor', at: 'start' },
  { role: 'recipient', label: 'Recipient', at: 'center' },
  { role: 'agent', label: 'Agent', at: 'end' },
];

export default function AccountRolesRow({ value, onChange }: AccountRolesRowProps) {
  return (
    <div id="ACCOUNT_ROLES_ROW" role="radiogroup" aria-label="Account type" style={accountTableStyle.rolesBar}>
      {OPTIONS.map(({ role, label, at }) => (
        <div key={role} style={accountTableStyle.roleItemAt(at)}>
          <RadioRow label={label} active={value === role} name="account-role" value={role} title={`Show the ${label} Account Meta Data`} onSelect={() => onChange(role)} />
        </div>
      ))}
    </div>
  );
}
