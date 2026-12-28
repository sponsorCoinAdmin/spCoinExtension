// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/ContactDialog.tsx
//
// 2026-12-27 / 2026-12-28 (owner): the popup of the Website, Email and Phone rows ("Edit Web Site Link", "Edit Email", "Edit Phone"), drawn like the wallet's other popups (popupStyle): an alias (the words the value is shown as) and the value
// itself; the Email and Phone ones also carry the Public / Private radio buttons (the same RadioRow the account types use). Confirm hands the three back; the host's form holds them until the account is saved. Host-independent.
'use client';

import { dialogStyle, popupStyle } from '@sponsorcoin/spcoin-common/styles';
import { RadioRow } from '@sponsorcoin/spcoin-panels';
import React, { useState } from 'react';
import DialogPortal from './DialogPortal';
import { CONTACT_ROWS, isValidContact, joinPhone, phonePartsError, splitPhone, type PhoneParts } from './account/form/formHelpers';
import type { ContactKind } from './account/form/formTypes';

export interface ContactChange { alias: string; value: string; visibility?: string; target?: string }

export default function ContactDialog({ kind, alias, value, visibility, target, preset, onConfirm, onClose }: { kind: ContactKind; alias: string; value: string; visibility?: string; target?: string; /** the standard alias and link of the row (the Recipient's website): offers the "Set default" check box */ preset?: { alias: string; value: string }; onConfirm(change: ContactChange): void; onClose(): void }) {
  const row = CONTACT_ROWS[kind];
  const [aliasValue, setAliasValue] = useState(alias);
  const [valueValue, setValueValue] = useState(value);
  const [shown, setShown] = useState(visibility === 'public' ? 'public' : 'private');
  // 2026-12-28 (owner): the website opens in the wallet's own site view (app) or in a browser tab (tab): one or the other
  const [opensIn, setOpensIn] = useState(target === 'tab' ? 'tab' : 'app');
  // 2026-12-28 (owner): a phone number is entered in separate boxes and kept as one text
  const [parts, setParts] = useState<PhoneParts>(() => splitPhone(value));
  const isPhone = kind === 'phone';
  const trimmed = isPhone ? joinPhone(parts) : valueValue.trim();
  const error = isPhone ? phonePartsError(parts) : trimmed && !isValidContact(kind, trimmed) ? row.invalid : '';
  const setPart = (key: keyof PhoneParts, max: number) => (e: React.ChangeEvent<HTMLInputElement>) => setParts((prev) => ({ ...prev, [key]: e.target.value.replace(/\D/g, '').slice(0, max) }));
  return (
    <DialogPortal>
      <div id={`EDIT_${kind.toUpperCase()}_DIALOG`} role="dialog" aria-modal="true" style={dialogStyle.backdrop} onClick={(e) => e.stopPropagation()}>
        <form
          style={popupStyle.card}
          onSubmit={(e) => {
            e.preventDefault();
            // 2026-12-28: a portal's events still travel up the React tree, so without this the popup's submit reached the account form around its pencil and saved the account before this Confirm had set anything
            e.stopPropagation();
            if (error) return;
            onConfirm({ alias: aliasValue.trim(), value: trimmed, ...(row.visibilityField ? { visibility: shown } : {}), ...(row.targetField ? { target: opensIn } : {}) });
          }}
        >
          <p style={popupStyle.title}>{row.title}</p>
          <input autoFocus placeholder={row.aliasLabel} aria-label={row.aliasLabel} title={row.aliasLabel} value={aliasValue} onChange={(e) => setAliasValue(e.target.value)} style={popupStyle.input} />
          {isPhone ? (
            <div style={popupStyle.boxRow}>
              <input placeholder="+1" aria-label="Country Code" title="Country Code (1 for the US and Canada)" inputMode="numeric" value={parts.country} onChange={setPart('country', 3)} style={popupStyle.box(2)} />
              <input placeholder="Area" aria-label="Area Code" title="Area Code" inputMode="numeric" value={parts.area} onChange={setPart('area', 5)} style={popupStyle.box(3)} />
              <input placeholder="Exch" aria-label="Exchange" title="Exchange (the first three digits of the local number)" inputMode="numeric" value={parts.exchange} onChange={setPart('exchange', 4)} style={popupStyle.box(3)} />
              <input placeholder="Line" aria-label="Line Number" title="Line Number (the last four digits)" inputMode="numeric" value={parts.line} onChange={setPart('line', 8)} style={popupStyle.box(3)} />
              <input placeholder="Ext" aria-label="Extension" title="Extension (optional)" inputMode="numeric" value={parts.extension} onChange={setPart('extension', 6)} style={popupStyle.box(2)} />
            </div>
          ) : (
            <input placeholder={row.valueLabel} aria-label={row.valueLabel} title={row.valueLabel} value={valueValue} onChange={(e) => setValueValue(e.target.value)} style={popupStyle.input} />
          )}
          {row.visibilityField ? (
            <p style={popupStyle.warning}>
              Never use a personal {kind === 'email' ? 'email address' : 'phone number'}: use one made for this account.
              {' '}Private keeps it hidden in this wallet until its owner clicks it, and other wallets do not show it. It is still saved in the account's record on the server, so anyone who can read that record can read it.
              {' '}Public shows it to everyone.
            </p>
          ) : null}
          {row.visibilityField ? (
            <div role="radiogroup" aria-label="Who can see it" style={popupStyle.radioRow}>
              <RadioRow label="Public" active={shown === 'public'} name={`${kind}-visibility`} value="public" title={`Show the ${kind} to other people`} onSelect={() => setShown('public')} />
              <RadioRow label="Private" active={shown === 'private'} name={`${kind}-visibility`} value="private" title={`Keep the ${kind} to the owner`} onSelect={() => setShown('private')} />
            </div>
          ) : null}
          {row.targetField ? (
            <div role="radiogroup" aria-label="Open the website in" style={popupStyle.radioRow}>
              <RadioRow label="App" active={opensIn === 'app'} name="website-target" value="app" title="Open the website inside the wallet app" onSelect={() => setOpensIn('app')} />
              <RadioRow label="Tab" active={opensIn === 'tab'} name="website-target" value="tab" title="Open the website in a browser tab" onSelect={() => setOpensIn('tab')} />
            </div>
          ) : null}
          {error && <p style={dialogStyle.error}>{error}</p>}
          <button type="submit" disabled={!!error} style={dialogStyle.primaryButton(!!error)}>
            Confirm
          </button>
          <button type="button" onClick={onClose} style={popupStyle.cancelButton}>
            Cancel
          </button>
          {preset ? (
            // 2026-12-28 (owner): "Set default" puts the standard alias ("$Symbol: $Name") and link back; unticking brings back what the row had
            <label style={popupStyle.checkRow} title="Use the standard alias ($Symbol: $Name) and link">
              <input
                type="checkbox"
                id={`EDIT_${kind.toUpperCase()}_SET_DEFAULT`}
                checked={aliasValue === preset.alias && valueValue === preset.value}
                onChange={(e) => { if (e.target.checked) { setAliasValue(preset.alias); setValueValue(preset.value); } else { setAliasValue(alias === preset.alias ? '' : alias); setValueValue(value === preset.value ? '' : value); } }}
              />
              Set default
            </label>
          ) : null}
        </form>
      </div>
    </DialogPortal>
  );
}
