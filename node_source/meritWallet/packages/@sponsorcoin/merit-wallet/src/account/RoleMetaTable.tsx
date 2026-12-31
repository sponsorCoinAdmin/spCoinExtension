// File: src/account/RoleMetaTable.tsx
// 2026-12-10 (owner): the "Display / Close Recipient Meta Data" and "Display / Close Agent Meta Data" blocks of the Account Details screen. Each is a grey title button, and (when open) directly under it its own table:
//   <Role> Field | <Role> Value, then Email Address, Website, Description: (editable; saved as the account record's own `recipient` / `agent` part by Update Account).
// The Agent block also draws the agent's trading rows (children) as more rows of the same table. Rows are grid children of the account table (same label / value cells and zebra colours).
'use client';

import React from 'react';
import { WALLET_CLASS, WALLET_PLACEHOLDER_CLASS, accountTableStyle, copyHover, ensureWalletPlaceholderCss, withColor } from '@sponsorcoin/spcoin-common/styles';
import type { ContactKind, RoleMetaData, RoleMetaField, RoleRegistrationPhase } from './form/formTypes';
import { CONTACT_ROWS, defaultWebsiteAlias, ownPagePath, valueTone, VALUE_TONE_COLOR } from './form/formHelpers';
import NoteSplitCell, { type NoteCellState } from './NoteSplitCell';
import AutoTextarea from './form/AutoTextarea';
import ContactCell from './form/ContactCell';
import type { ContactChange } from '../ContactDialog';
import { shouldOpenLinkFromInputClick, toPreviewHref } from './form/formHelpers';
import { usePlatform } from '../platform/platform';
import { useCopyFeedback } from '../platform/useCopyFeedback';
import CopyIcon from './form/CopyIcon';
import { Check } from 'lucide-react';

export interface RoleMetaTableProps {
  id: string;
  /** "Recipient" or "Agent". */
  role: string;
  /** The box of this role is ticked: only then are the header and the table drawn. */
  visible: boolean;
  /** The account's address: the first row of every group's table (read only: it is the record's key). Name and Symbol follow as editable rows. */
  identity: { address: string; name?: string; symbol?: string };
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
  noteRows?: { first: [string, string]; second?: string; removeDisabled?: boolean };
  /** 2026-12-19 (owner: the Agent / Recipient registry): the two cells of the first note row made actionable: the group's own "Register as Recipient / Update Recipient Account" and "Revert Changes". Without it they are plain text. */
  actions?: { submit: { state: NoteCellState; title?: string; onPress(): void }; revert: { state: NoteCellState; title?: string; onPress(): void } };
  /** 2026-12-19 (owner): the red bottom row: "Unregister Account as Recipient" / "Unregister Account as Agent" (it replaces the Remove Account text row). Greyed (and not pressable) while the account is not registered. */
  unregister?: { label: string; disabled: boolean; title?: string; onPress(): void };
  /** 2026-12-19 (owner): the first note row (the group's own Update / Revert buttons) is not drawn while nothing in the table has changed. */
  hideActionRow?: boolean;
  /** The fields this group must have before it can be registered (their placeholder says Required). */
  requiredFields?: RoleMetaField[];
  /** 2026-12-19 (owner): where the group is (default Registered: everything drawn). While not registered nothing is drawn: the radio button "Register <role>" opens it. The gold bar is never clickable. */
  phase?: RoleRegistrationPhase;
}

/** 2026-12-28 (owner): the label of a required Website / Email / Phone row says so. */
const REQUIRED_LABELS: Partial<Record<RoleMetaField, string>> = { website: 'Website: (Required)', email: 'Email : (Required)', phone: 'Phone: (Required)' };

const ROWS: { field: RoleMetaField; label: string; word: string }[] = [
  { field: 'name', label: 'Name', word: 'Name' },
  { field: 'symbol', label: 'Symbol', word: 'Symbol' },
  { field: 'email', label: 'Email', word: 'Email' },
  { field: 'website', label: 'Website', word: 'Website' },
  { field: 'phone', label: 'Phone', word: 'Phone' },
  { field: 'description', label: 'Description:', word: 'Description' },
];

const contactKindOf = (field: string): ContactKind | null => (field === 'email' || field === 'website' || field === 'phone' ? field : null);

export default function RoleMetaTable({ id, role, visible, identity, data, savedData, onChange, onContactChange, readOnly, hint, children, footer, noteRows, actions, unregister, hideActionRow = false, requiredFields = [], phase = 'Registered' }: RoleMetaTableProps) {
  // 2026-12-21 (owner: the website in this table was not clickable): the Email and Website values open as links, like the same rows of the account form (the text is the link; a click beside it edits). Hooks first: nothing above may return early.
  const platform = usePlatform();
  // 2026-12-21 (owner): the copy icon right of the address, as on the Sponsor table
  const { copiedKey, copy } = useCopyFeedback();
  const [hoveringLink, setHoveringLink] = React.useState<RoleMetaField | null>(null);
  ensureWalletPlaceholderCss();
  if (!visible) return null;
  // 2026-12-20 (owner): not registered (or not known yet): nothing is drawn, not even the gold bar; the radio button "Register <role>" opens the group
  if (phase === 'NotRegistered' || phase === 'Loading') return null;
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
          {[['Address', identity.address]].map(([label, value], index) => (
            <div style={accountTableStyle.contents} key={label}>
              <div style={accountTableStyle.label(index % 2 === 0 ? 'a' : 'b')}>{label}</div>
              <div style={accountTableStyle.value(index % 2 === 0 ? 'a' : 'b')}>
                <div style={accountTableStyle.inputLine}>
                  <span>{value}</span>
                  <button type="button" onClick={() => copy(value, 'address')} title="Copy address" style={accountTableStyle.copyButton} {...copyHover}>
                    {copiedKey === 'address' ? <Check style={accountTableStyle.copiedIcon} /> : <CopyIcon />}
                  </button>
                </div>
              </div>
            </div>
          ))}
          {ROWS.map(({ field, label, word }, index) => {
            const zebra = (index + 1) % 2 === 0 ? 'a' : 'b';
            const required = requiredFields.includes(field);
            const aliasKey = contactKindOf(field) ? CONTACT_ROWS[contactKindOf(field)!].aliasField : null;
            const aliasChanged = !!aliasKey && (data[aliasKey] ?? '').trim() !== (savedData?.[aliasKey] ?? '').trim();
            const tone = aliasChanged && !(required && !(data[field] ?? '').trim()) ? 'changed' : valueTone(required, data[field], savedData?.[field]);
            const toneColor = VALUE_TONE_COLOR[tone];
            const placeholder = `${word} ( ${required ? 'Required' : field === 'phone' ? 'Optional' : hint} )`;
            const linkField = field === 'email' || field === 'website' ? field : null;
            const contactKind = field === 'email' || field === 'website' || field === 'phone' ? field : null;
            const href = linkField ? toPreviewHref(linkField, data[linkField]) : null;
            return (
              <div style={accountTableStyle.contents} key={field}>
                <div style={accountTableStyle.label(zebra)}>{required && REQUIRED_LABELS[field] ? REQUIRED_LABELS[field] : label}</div>
                <div className={WALLET_CLASS.editCell} style={accountTableStyle.value(zebra)}>
                  {contactKind && onContactChange ? (
                    <ContactCell account={identity.address} id={`${id}_${field}`} siteRole={role === 'Agent' ? 'agent' : 'recipient'} kind={contactKind} alias={data[CONTACT_ROWS[contactKind].aliasField] ?? ''} value={data[contactKind] ?? ''} visibility={CONTACT_ROWS[contactKind].visibilityField ? data[CONTACT_ROWS[contactKind].visibilityField!] : undefined} placeholder={placeholder} tone={tone} editable={!readOnly} preset={contactKind === 'website' ? { alias: defaultWebsiteAlias(role === 'Agent' ? 'agent' : 'recipient', data.symbol || identity.symbol || '', data.name || identity.name || ''), value: ownPagePath(identity.address, role === 'Agent' ? 'agent' : 'recipient') } : undefined} saved={savedData ? { alias: savedData[CONTACT_ROWS[contactKind].aliasField] ?? '', value: savedData[contactKind] ?? '', visibility: CONTACT_ROWS[contactKind].visibilityField ? savedData[CONTACT_ROWS[contactKind].visibilityField!] : undefined } : undefined} onConfirm={(change) => onContactChange(contactKind, change)} />
                  ) : (
                  <AutoTextarea
                    id={`${id}_${field}`}
                    name={`${role.toLowerCase()}.${field}`}
                    value={data[field] ?? ''}
                    readOnly={readOnly}
                    placeholder={placeholder}
                    title={placeholder}
                    className={WALLET_PLACEHOLDER_CLASS.tone(required && tone === 'required')}
                    style={withColor(accountTableStyle.input({ wrap: true, link: !!(href && hoveringLink === field) }), toneColor)}
                    onChange={(e) => onChange(field, e.target.value)}
                    onMouseMove={(e) => {
                      const overText = !!href && shouldOpenLinkFromInputClick(e.currentTarget, data[field] ?? '', e);
                      setHoveringLink(overText ? field : null);
                    }}
                    onMouseLeave={() => setHoveringLink(null)}
                    onClick={(e) => {
                      if (!href || !shouldOpenLinkFromInputClick(e.currentTarget, data[field] ?? '', e)) return;
                      if (href.startsWith('mailto:')) platform.openUrl(href, { sameTab: true });
                      // a website opens where the host shows sites (the web app's own page; a new window elsewhere)
                      else if (field === 'website' && platform.openSite) platform.openSite(href, { role: role === 'Agent' ? 'agent' : 'recipient' });
                      else platform.openUrl(href);
                    }}
                  />
                  )}
                </div>
              </div>
            );
          })}
        </>
      )}
      {children}
      {noteRows ? (
        <>
          {hideActionRow ? null : <div style={accountTableStyle.noteSplitRow}>
            <NoteSplitCell label={noteRows.first[0]} state={actions?.submit.state} title={actions?.submit.title} onPress={actions?.submit.onPress} />
            <NoteSplitCell label={noteRows.first[1]} state={actions?.revert.state} title={actions?.revert.title} onPress={actions?.revert.onPress} />
          </div>}
          {unregister ? (
            <div id={`${id}_UNREGISTER`} role="button" aria-disabled={unregister.disabled} title={unregister.title} style={accountTableStyle.noteRemoveRow(unregister.disabled)} onClick={() => { if (!unregister.disabled) unregister.onPress(); }}>{unregister.label}</div>
          ) : noteRows.second ? <div style={accountTableStyle.noteRemoveRow(noteRows.removeDisabled)}>{noteRows.second}</div> : null}
        </>
      ) : null}
      {footer}
    </div>
  );
}
