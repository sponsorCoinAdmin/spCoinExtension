import React from 'react';
import type { ContactKind, RoleMetaData, RoleMetaField, RoleRegistrationPhase } from './form/formTypes';
import { type NoteCellState } from './NoteSplitCell';
import type { ContactChange } from '../ContactDialog';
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
    /** 2026-12-28 (owner): what the record has saved; a value that differs is drawn green, a required one still empty red. */
    savedData?: Partial<Record<string, string>>;
    onChange(field: RoleMetaField, value: string): void;
    /** 2026-12-27 / 2026-12-28 (owner): takes what the popup of the Email, Phone or Website row confirmed (the row's pencil). */
    onContactChange?: (kind: ContactKind, change: ContactChange) => void;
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
export default function RoleMetaTable({ id, role, visible, identity, data, savedData, onChange, onContactChange, readOnly, hint, children, footer, noteRows, actions, unregister, hideActionRow, requiredFields, phase }: RoleMetaTableProps): React.JSX.Element | null;
