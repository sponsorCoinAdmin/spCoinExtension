// File: src/account/RoleMetaTable.tsx
// 2026-12-10 (owner): the "Display / Close Recipient Meta Data" and "Display / Close Agent Meta Data" blocks of the Account Details screen. Each is a grey title button, and (when open) directly under it its own table:
//   <Role> Field | <Role> Value, then Email Address, Website, Description: (editable; saved as the account record's own `recipient` / `agent` part by Update Account).
// The Agent block also draws the agent's trading rows (children) as more rows of the same table. Rows are grid children of the account table (same label / value cells and zebra colours).
'use client';

import React from 'react';
import { WALLET_PLACEHOLDER_CLASS, accountTableStyle, ensureWalletPlaceholderCss } from '@sponsorcoin/spcoin-common/styles';
import type { RoleMetaData, RoleMetaField } from './form/formTypes';
import NoteSplitCell from './NoteSplitCell';
import AutoTextarea from './form/AutoTextarea';

export interface RoleMetaTableProps {
  id: string;
  /** "Recipient" or "Agent". */
  role: string;
  /** The box of this role is ticked: only then are the header and the table drawn. */
  visible: boolean;
  /** The account's own address, name and symbol: the first three rows of every group's table (read only; edited in the Sponsor table). */
  identity: { address: string; name: string; symbol: string };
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
  noteRows?: { first: [string, string]; second?: string; removeDisabled?: boolean };
}

const ROWS: { field: RoleMetaField; label: string; word: string }[] = [
  { field: 'email', label: 'Email', word: 'Email' },
  { field: 'website', label: 'Website', word: 'Web Site' },
  { field: 'description', label: 'Description:', word: 'Description' },
];

export default function RoleMetaTable({ id, role, visible, identity, data, onChange, readOnly, hint, children, footer, noteRows }: RoleMetaTableProps) {
  ensureWalletPlaceholderCss();
  if (!visible) return null;
  return (
    <div style={accountTableStyle.contents} id={id}>
      <div style={accountTableStyle.contents}>
        <div id={`${id}_TITLE`} style={accountTableStyle.yellowTitle}>{role} Account Meta Data</div>
      </div>
      {(
        <>
          <div style={accountTableStyle.contents}>
            <div style={accountTableStyle.headName}>{role} Field</div>
            <div style={accountTableStyle.headValue}>{role} Value</div>
          </div>
          {[['Address', identity.address], ['Name', identity.name], ['Symbol', identity.symbol]].map(([label, value], index) => (
            <div style={accountTableStyle.contents} key={label}>
              <div style={accountTableStyle.label(index % 2 === 0 ? 'a' : 'b')}>{label}</div>
              <div style={accountTableStyle.value(index % 2 === 0 ? 'a' : 'b')}>{value}</div>
            </div>
          ))}
          {ROWS.map(({ field, label, word }, index) => {
            const zebra = (index + 3) % 2 === 0 ? 'a' : 'b';
            const placeholder = `${role} ${word} ( ${hint} )`;
            return (
              <div style={accountTableStyle.contents} key={field}>
                <div style={accountTableStyle.label(zebra)}>{field === 'description' ? label : `${role} ${label}`}</div>
                <div style={accountTableStyle.value(zebra)}>
                  <AutoTextarea
                    id={`${id}_${field}`}
                    name={`${role.toLowerCase()}.${field}`}
                    value={data[field]}
                    readOnly={readOnly}
                    placeholder={placeholder}
                    title={placeholder}
                    className={WALLET_PLACEHOLDER_CLASS.optional}
                    style={accountTableStyle.input({ wrap: true })}
                    onChange={(e) => onChange(field, e.target.value)}
                  />
                </div>
              </div>
            );
          })}
        </>
      )}
      {children}
      {noteRows ? (
        <>
          <div style={accountTableStyle.noteSplitRow}>
            <NoteSplitCell label={noteRows.first[0]} />
            <NoteSplitCell label={noteRows.first[1]} />
          </div>
          {noteRows.second ? <div style={accountTableStyle.noteRemoveRow(noteRows.removeDisabled)}>{noteRows.second}</div> : null}
        </>
      ) : null}
      {footer}
    </div>
  );
}
