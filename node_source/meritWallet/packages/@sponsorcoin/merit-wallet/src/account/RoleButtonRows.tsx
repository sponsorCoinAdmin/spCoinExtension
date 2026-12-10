// File: src/account/RoleButtonRows.tsx
// 2026-12-10 (owner): the button rows of the Recipient and Agent groups, drawn like the Sponsor group's (Edit Account | Revert Changes, then the Remove button). They are NOT wired yet ("we will wire Recipient and Agent later"): they look the same and do nothing.
'use client';

import React from 'react';
import { accountTableStyle, removeAccountStyle } from '@sponsorcoin/spcoin-common/styles';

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

export default function RoleButtonRows({ submitLabel, removeLabel, destructive = false, removeDisabled = false, removeTitle }: RoleButtonRowsProps) {
  const soon = 'Not wired yet';
  return (
    <>
      <div style={accountTableStyle.buttonRowOuter(true)}>
        <button type="button" style={accountTableStyle.button({ state: 'idle', side: 'left' })} title={soon}>{submitLabel}</button>
        <button type="button" style={accountTableStyle.button({ state: 'idle', side: 'right' })} title={soon}>Revert Changes</button>
      </div>
      {removeLabel ? (
        <button type="button" aria-disabled={removeDisabled} style={removeAccountStyle.rowButton(removeDisabled, destructive)} title={removeTitle ?? soon}>{removeLabel}</button>
      ) : null}
    </>
  );
}
