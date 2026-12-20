// File: src/account/AccountRolesRow.tsx
// 2026-12-10 (owner): the Sponsor / Recipient / Agent RADIO buttons, on one row under the picture's "Select Preview Image" button row (left, centre, right). Exactly one is selected, and only that account type's group (header, table, buttons) is shown below.
// They are the same dot + label RadioRow as the Password Settings options (green dot = selected, red = not). They only choose what is shown: whether the account is listed in the shared Recipients / Agents registries is not set here.
'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import { accountTableStyle } from '@sponsorcoin/spcoin-common/styles';
import { RadioRow } from '@sponsorcoin/spcoin-panels';
const OPTIONS = [
    { role: 'sponsor', label: 'Sponsor', at: 'start' },
    { role: 'recipient', label: 'Recipient', at: 'center' },
    { role: 'agent', label: 'Agent', at: 'end' },
];
export default function AccountRolesRow({ value, onChange, registerRoles = [] }) {
    return (_jsx("div", { id: "ACCOUNT_ROLES_ROW", role: "radiogroup", "aria-label": "Account type", style: accountTableStyle.rolesBar, children: OPTIONS.map(({ role, label, at }) => (_jsx("div", { style: accountTableStyle.roleItemAt(at), children: registerRoles.includes(role)
                ? _jsx(RadioRow, { label: `Register ${label}`, active: value === role, name: "account-role", value: role, title: `Register this account as a ${label}`, toggle: true, onSelect: () => onChange(role) })
                : _jsx(RadioRow, { label: label, active: value === role, name: "account-role", value: role, title: `Show the ${label} Account Meta Data`, onSelect: () => onChange(role) }) }, role))) }));
}
