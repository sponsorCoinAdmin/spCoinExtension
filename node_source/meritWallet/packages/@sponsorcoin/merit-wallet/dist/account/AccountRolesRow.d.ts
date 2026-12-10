import React from 'react';
export type AccountRoleView = 'sponsor' | 'recipient' | 'agent';
export interface AccountRolesRowProps {
    value: AccountRoleView;
    onChange(role: AccountRoleView): void;
}
export default function AccountRolesRow({ value, onChange }: AccountRolesRowProps): React.JSX.Element;
