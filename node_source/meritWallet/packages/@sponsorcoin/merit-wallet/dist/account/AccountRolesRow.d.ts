import React from 'react';
export interface AccountRolesRowProps {
    /** May the wallet change this account's registry entries now? */
    editable: boolean;
    isLoading: boolean;
    registered: {
        recipients: boolean;
        agents: boolean;
    };
    /** The title row opens and closes the account's whole data table (2026-12-09, owner). */
    metaOpen: boolean;
    onToggleMeta(): void;
    onChange(role: 'recipients' | 'agents', checked: boolean): void;
}
export default function AccountRolesRow({ editable, isLoading, registered, onChange, metaOpen, onToggleMeta }: AccountRolesRowProps): React.JSX.Element;
