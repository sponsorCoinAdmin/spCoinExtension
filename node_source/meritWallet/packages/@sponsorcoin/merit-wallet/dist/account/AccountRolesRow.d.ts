import React from 'react';
export type AccountRoleView = 'sponsor' | 'recipient' | 'agent';
export interface AccountRolesRowProps {
    value: AccountRoleView;
    onChange(role: AccountRoleView): void;
    /** 2026-12-20 (owner): a role the account is not registered as reads "Register <role>"; pressing it (also when already selected) opens that group. */
    registerRoles?: AccountRoleView[];
}
export default function AccountRolesRow({ value, onChange, registerRoles }: AccountRolesRowProps): React.JSX.Element;
