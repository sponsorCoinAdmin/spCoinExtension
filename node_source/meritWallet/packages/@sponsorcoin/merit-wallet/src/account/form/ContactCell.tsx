// File: src/account/form/ContactCell.tsx
//
// 2026-12-27 / 2026-12-28 (owner): the value of a Website, Email or Phone row: a pencil first (it opens that row's popup; drawn only where the table can be edited), then the value as its alias (the words the owner gave it, else the value
// itself). A click on the words opens it (a website where the host shows sites, an email or phone in the mail / phone app); the pencil is the only way to change it.
// 2026-12-30 (owner): only the pencil opens the row's popup. A click on the words opens the website itself.
'use client';

import { accountTableStyle, WALLET_CLASS, withDefaultCursor, toneLinkStyle } from '@sponsorcoin/spcoin-common/styles';
import { engineTrace } from '@sponsorcoin/spcoin-exchange-engine';
import React, { useState } from 'react';
import { pendingApprovalMessageStore } from '../../approval/pendingApprovalMessageStore';
import ContactDialog, { type ContactChange } from '../../ContactDialog';
import { panelPopupStore } from '../../panelPopupStore';
import { usePlatform } from '../../platform/platform';
import { CONTACT_ROWS, toPreviewHref, VALUE_TONE_COLOR, type ValueTone } from './formHelpers';
import type { ContactKind } from './formTypes';

// 2026-12-30: saving from the popup can bring up the wallet's approval screen, which replaces this one; the popup is opened again when the row comes back
let reopen = '';
// 2026-12-31: the contact whose Save is running; forgotten once saved, or after this long (an approval that was refused)
let savingFor = { key: '', at: 0 };
const SAVING_LIMIT_MS = 120_000;

export default function ContactCell({ saved, account, id, kind, alias, value, visibility, siteRole = 'recipient', placeholder, editable, preset, tone = 'plain', onConfirm }: { /** website of a saved account: what the account holds now; the popup then opens the link, or saves the account when something was changed */ saved?: { alias: string; value: string; visibility?: string }; /** the account's address, for the popup's "Create <type> URL" */ account?: string; id: string; kind: ContactKind; alias: string; value: string; visibility?: string; /** which site tab the link belongs to: Recipient Site, Sponsor Site or Agent Site */ siteRole?: 'recipient' | 'sponsor' | 'agent'; placeholder: string; editable: boolean; /** What the popup starts with while the row is empty (the Recipient's website preset). */ preset?: { alias: string; value: string }; /** red = required and empty, green = changed, white otherwise */ tone?: ValueTone; onConfirm(change: ContactChange): void }) {
  const platform = usePlatform();
  const row = CONTACT_ROWS[kind];
  const key = `${id}:${account ?? ''}`;
  const [open, setOpen] = useState(() => reopen === key && panelPopupStore.saveState() !== 'failed');
  const line = React.useRef<HTMLDivElement>(null);
  // the account address arrives after the row is first drawn, so the reopening is checked again when it does
  React.useEffect(() => { if (reopen === key) setOpen(true); }, [key]);
  const [hovering, setHovering] = useState(false);
  // the account holds what the popup sent: the save is over
  const [, redraw] = useState(0);
  const isStored = !!saved && saved.alias.trim() === alias.trim() && saved.value.trim() === value.trim() && (saved.visibility ?? '') === (visibility ?? '');
  React.useEffect(() => { if (savingFor.key === key && isStored) { savingFor = { key: '', at: savingFor.at }; redraw((n) => n + 1); } });
  React.useEffect(() => { if (savingFor.key !== key) return undefined; const timer = setTimeout(() => redraw((n) => n + 1), SAVING_LIMIT_MS); return () => clearTimeout(timer); });
  const trimmed = value.trim();
  const href = kind === 'phone' ? (trimmed ? `tel:${trimmed.replace(/\s*x\s*\d+$/i, '').replace(/[^0-9+]/g, '')}${/x\s*(\d+)$/i.exec(trimmed)?.[1] ? `;ext=${/x\s*(\d+)$/i.exec(trimmed)![1]}` : ''}` : null) : toPreviewHref(kind, value);
  const shown = alias.trim() || trimmed;
  // 2026-12-28 (owner): a private email or phone is only drawn for the wallet that owns the account's key, and hidden there until it is clicked; every other wallet draws no value at all. A public one is drawn for everyone.
  const isPrivate = !!row.visibilityField && visibility !== 'public' && !!trimmed;
  const [revealed, setRevealed] = useState(false);
  const concealed = isPrivate && (!editable || !revealed);
  const label = isPrivate && !editable ? 'Hidden' : concealed ? 'Hidden: click to show' : shown;
  // a website opens where the host shows sites: the web app's own site tab when the wallet is inside it, a browser tab otherwise
  const openWebsite = (link: string) => {
    if (!platform.openSite) { platform.openUrl(link); return; }
    // 2026-12-28 (owner: it takes long to open under Recipient Site): a timer in the Ladybug log, from this click until the Recipient Site page says the site is shown
    const clickedAt = performance.now();
    engineTrace('website: open requested', { href: link });
    platform.onSiteLoaded?.((info) => engineTrace('website: shown in the app', { ms: Math.round(performance.now() - clickedAt), pageMs: info.msToLoad, url: info.url }));
    platform.openSite(link, { role: siteRole });
  };
  const close = () => { reopen = ''; setOpen(false); };
  const roleName = siteRole === 'sponsor' ? 'Sponsor' : siteRole === 'agent' ? 'Agent' : 'Recipient';
  return (
    <>
      <div ref={line} style={accountTableStyle.inputLine}>
        {editable ? (
          <button type="button" id={`${id}_EDIT`} title={row.title} aria-label={row.title} onClick={() => setOpen(true)} style={accountTableStyle.copyButton}>
            {'\u270E'}
          </button>
        ) : null}
        <div
          id={id}
          className={WALLET_CLASS.editable(!!editable)}
          style={withDefaultCursor(accountTableStyle.input({ wrap: true, link: !!(href && !concealed && hovering) }))}
        >
          {/* 2026-12-28 (owner): only the words are the link, not the whole cell: the click and the hand cursor belong to this span */}
          <span
          role={href && !concealed ? 'link' : undefined}
          title={concealed ? (editable ? 'Hidden: click to show' : 'Hidden') : href ? value : placeholder}
          style={toneLinkStyle(VALUE_TONE_COLOR[tone], !!((href && !concealed) || (isPrivate && editable)))}
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
          onClick={() => {
            if (isPrivate && !editable) return;
            if (isPrivate && !revealed) { setRevealed(true); return; }
            if (!href) return;
            if (kind === 'website') openWebsite(href);
            else platform.openUrl(href, { sameTab: true });
          }}
          >
            {label || placeholder}
          </span>
        </div>
      </div>
      {open ? <ContactDialog key={saved ? JSON.stringify(saved) : ''} kind={kind} alias={!alias.trim() && !trimmed && preset ? preset.alias : alias} value={!trimmed && preset ? preset.value : value} visibility={visibility} preset={preset}
        saved={saved}
        typeName={roleName}
        account={account}
        saving={savingFor.key === key && panelPopupStore.saveState() === 'running'}
        heading={kind === 'website' ? `Edit ${roleName} Web Site` : undefined}
        onCreate={kind === 'website' && editable && account && platform.openBuilder ? () => platform.openBuilder!(account, roleName) : undefined}
        onConfirm={(change) => { close(); onConfirm(change); }}
        onOpen={kind === 'website' ? (link) => { const to = toPreviewHref(kind, link); if (to) openWebsite(to); } : undefined}
        onSave={(change) => {
          // the popup leaves the screen while the account saves, and is opened again when the row comes back from the approval
          reopen = key;
          savingFor = { key, at: Date.now() };
          panelPopupStore.startSave();
          setOpen(false);
          onConfirm(change);
          // the account form saves what it holds, once it holds the change
          const form = line.current?.closest('form');
          setTimeout(() => form?.requestSubmit(), 50);
          // 2026-12-31 (owner: saving does not leave the popup): with no approval screen the row stays, so the popup is brought back here
          // The approval can come up a moment later and hide the popup, so it is looked after until the account holds the change
          const back = () => {
            if (reopen !== key || !line.current?.isConnected || Date.now() - savingFor.at > SAVING_LIMIT_MS) return;
            // refused or failed: the message saying why stays on the screen
            if (panelPopupStore.saveState() === 'failed') { close(); return; }
            const asking = !!pendingApprovalMessageStore.getSnapshot();
            setOpen(!asking);
            if (asking || panelPopupStore.saveState() === 'running') setTimeout(back, 300);
          };
          setTimeout(back, 300);
        }}
        // hidden by the approval while saving: not closed by the person, so it is still to come back
        onClose={() => { if (panelPopupStore.saveState() === 'running') setOpen(false); else close(); }} /> : null}
    </>
  );
}
