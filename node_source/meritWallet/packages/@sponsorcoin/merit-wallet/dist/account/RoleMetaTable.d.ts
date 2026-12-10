import React from 'react';
import type { RoleMetaData, RoleMetaField } from './form/formTypes';
export interface RoleMetaTableProps {
    id: string;
    /** "Recipient" or "Agent". */
    role: string;
    /** The box of this role is ticked: only then are the header and the table drawn. */
    visible: boolean;
    /** The account's own address, name and symbol: the first three rows of every group's table (read only; edited in the Sponsor table). */
    identity: {
        address: string;
        name: string;
        symbol: string;
    };
    data: RoleMetaData;
    onChange(field: RoleMetaField, value: string): void;
    readOnly: boolean;
    /** The placeholder tail: "Recommended". */
    hint: string;
    /** Rows drawn under the table's own (the agent's trading rows). */
    children?: React.ReactNode;
    /** The group's own button rows, drawn last. */
    footer?: React.ReactNode;
}
export default function RoleMetaTable({ id, role, visible, identity, data, onChange, readOnly, hint, children, footer }: RoleMetaTableProps): React.JSX.Element | null;
