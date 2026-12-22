import React from 'react';
import type { RoleMetaData, RoleMetaField, RoleRegistrationPhase } from './form/formTypes';
import { type NoteCellState } from './NoteSplitCell';
export interface RoleMetaTableProps {
    id: string;
    /** "Recipient" or "Agent". */
    role: string;
    /** The box of this role is ticked: only then are the header and the table drawn. */
    visible: boolean;
    /** The account's address: the first row of every group's table (read only: it is the record's key). Name and Symbol follow as editable rows. */
    identity: {
        address: string;
        name?: string;
        symbol?: string;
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
    /** 2026-12-10 (owner, step 1): two plain text rows under the table's last row (not actionable): one row of two cells, then one row spanning both columns. */
    noteRows?: {
        first: [string, string];
        second?: string;
        removeDisabled?: boolean;
    };
    /** 2026-12-19 (owner: the Agent / Recipient registry): the two cells of the first note row made actionable: the group's own "Register as Recipient / Update Recipient Account" and "Revert Changes". Without it they are plain text. */
    actions?: {
        submit: {
            state: NoteCellState;
            title?: string;
            onPress(): void;
        };
        revert: {
            state: NoteCellState;
            title?: string;
            onPress(): void;
        };
    };
    /** 2026-12-19 (owner): the red bottom row: "Unregister Account as Recipient" / "Unregister Account as Agent" (it replaces the Remove Account text row). Greyed (and not pressable) while the account is not registered. */
    unregister?: {
        label: string;
        disabled: boolean;
        title?: string;
        onPress(): void;
    };
    /** 2026-12-19 (owner): the first note row (the group's own Update / Revert buttons) is not drawn while nothing in the table has changed. */
    hideActionRow?: boolean;
    /** The fields this group must have before it can be registered (their placeholder says Required). */
    requiredFields?: RoleMetaField[];
    /** 2026-12-19 (owner): where the group is (default Registered: everything drawn). While not registered nothing is drawn: the radio button "Register <role>" opens it. The gold bar is never clickable. */
    phase?: RoleRegistrationPhase;
}
export default function RoleMetaTable({ id, role, visible, identity, data, onChange, readOnly, hint, children, footer, noteRows, actions, unregister, hideActionRow, requiredFields, phase }: RoleMetaTableProps): React.JSX.Element | null;
