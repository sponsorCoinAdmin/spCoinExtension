import React from 'react';
export interface RoleButtonRowsProps {
    /** The words of the first button ("Edit Account" / "Update Account"). */
    submitLabel: string;
    /** The words of the Remove button; omitted = no Remove button (the account cannot be removed from here). */
    removeLabel?: string;
    destructive?: boolean;
    /** The Remove button looks as the working one does: greyed when this account cannot be removed. */
    removeDisabled?: boolean;
    removeTitle?: string;
}
export default function RoleButtonRows({ submitLabel, removeLabel, destructive, removeDisabled, removeTitle }: RoleButtonRowsProps): React.JSX.Element;
