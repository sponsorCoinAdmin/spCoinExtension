// File: src/account/form/ContactCell.tsx
//
// 2026-12-27 / 2026-12-28 (owner): the value of a Website, Email or Phone row: a pencil first (it opens that row's popup; drawn only where the table can be edited), then the value as its alias (the words the owner gave it, else the value
// itself). A click on the words opens it (a website where the host shows sites, an email or phone in the mail / phone app); the pencil is the only way to change it.
'use client';

import { accountTableStyle } from '@sponsorcoin/spcoin-common/styles';
import { engineTrace } from '@sponsorcoin/spcoin-exchange-engine';
import React, { useState } from 'react';
import ContactDialog, { type ContactChange } from '../../ContactDialog';
import { usePlatform } from '../../platform/platform';
import { CONTACT_ROWS, toPreviewHref, VALUE_TONE_COLOR, type ValueTone } from './formHelpers';
import type { ContactKind } from './formTypes';

export default function ContactCell({ id, kind, alias, value, visibility, target, siteRole = 'recipient', placeholder, editable, preset, tone = 'plain', onConfirm }: { id: string; kind: ContactKind; alias: string; value: string; visibility?: string; /** website only: 'app' opens the link in the wallet's own site view (the default), 'tab' in a browser tab */ target?: string; /** which site tab the link belongs to: Recipient Site, Sponsor Site or Agent Site */ siteRole?: 'recipient' | 'sponsor' | 'agent'; placeholder: string; editable: boolean; /** What the popup starts with while the row is empty (the Recipient's website preset). */ preset?: { alias: string; value: string }; /** red = required and empty, green = changed, white otherwise */ tone?: ValueTone; onConfirm(change: ContactChange): void }) {
  const platform = usePlatform();
  const row = CONTACT_ROWS[kind];
  const [open, setOpen] = useState(false);
  const [hovering, setHovering] = useState(false);
  const trimmed = value.trim();
  const href = kind === 'phone' ? (trimmed ? `tel:${trimmed.replace(/\s*x\s*\d+$/i, '').replace(/[^0-9+]/g, '')}${/x\s*(\d+)$/i.exec(trimmed)?.[1] ? `;ext=${/x\s*(\d+)$/i.exec(trimmed)![1]}` : ''}` : null) : toPreviewHref(kind, value);
  const shown = alias.trim() || trimmed;
  // 2026-12-28 (owner): a private email or phone is only drawn for the wallet that owns the account's key, and hidden there until it is clicked; every other wallet draws no value at all. A public one is drawn for everyone.
  const isPrivate = !!row.visibilityField && visibility !== 'public' && !!trimmed;
  const [revealed, setRevealed] = useState(false);
  const concealed = isPrivate && (!editable || !revealed);
  const label = isPrivate && !editable ? 'Private' : concealed ? 'Private: click to show' : shown;
  return (
    <>
      <div style={accountTableStyle.inputLine}>
        {editable ? (
          <button type="button" id={`${id}_EDIT`} title={row.title} aria-label={row.title} onClick={() => setOpen(true)} style={accountTableStyle.copyButton}>
            {'\u270E'}
          </button>
        ) : null}
        <div
          id={id}
          className={editable ? 'mw-editable' : undefined}
          style={{ ...accountTableStyle.input({ wrap: true, link: !!(href && !concealed && hovering) }), cursor: 'default' }}
        >
          {/* 2026-12-28 (owner): only the words are the link, not the whole cell: the click and the hand cursor belong to this span */}
          <span
          role={href && !concealed ? 'link' : undefined}
          title={concealed ? (editable ? 'Private: click to show' : 'Private') : href ? value : placeholder}
          style={{ color: VALUE_TONE_COLOR[tone], cursor: (href && !concealed) || (isPrivate && editable) ? 'pointer' : 'default' }}
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
          onClick={() => {
            if (isPrivate && !editable) return;
            if (isPrivate && !revealed) { setRevealed(true); return; }
            if (!href) return;
            if (kind === 'website') {
              // a website opens where the host shows sites (the web app's own page; a new window elsewhere)
              if (target !== 'tab' && platform.openSite) {
                // 2026-12-28 (owner: it takes long to open under Recipient Site): a timer in the Ladybug log, from this click until the Recipient Site page says the site is shown
                const clickedAt = performance.now();
                engineTrace('website: App requested', { href });
                let stop = () => {};
                const onDone = (data: unknown) => {
                  const d = (data as { detail?: unknown } | null)?.detail ?? data;
                  if (!d || (d as { type?: string }).type !== 'spcoin:site-loaded') return;
                  engineTrace('website: App shown', { ms: Math.round(performance.now() - clickedAt), pageMs: (d as { msToLoad?: number }).msToLoad, url: (d as { url?: string }).url });
                  stop();
                };
                const onEvent = (e: Event) => onDone(e);
                const onMessage = (e: MessageEvent) => onDone(e.data);
                window.addEventListener('spcoin:site-loaded', onEvent);
                window.addEventListener('message', onMessage);
                const timer = window.setTimeout(() => stop(), 60000);
                stop = () => { window.clearTimeout(timer); window.removeEventListener('spcoin:site-loaded', onEvent); window.removeEventListener('message', onMessage); };
                platform.openSite(href, { sameTab: true, role: siteRole });
              }
              else if (platform.openSite) platform.openSite(href, { role: siteRole });
              else platform.openUrl(href);
            } else platform.openUrl(href, { sameTab: true });
          }}
          >
            {label || placeholder}
          </span>
        </div>
      </div>
      {open ? <ContactDialog kind={kind} alias={!alias.trim() && !trimmed && preset ? preset.alias : alias} value={!trimmed && preset ? preset.value : value} visibility={visibility} target={target} preset={preset} onConfirm={(change) => { setOpen(false); onConfirm(change); }} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
