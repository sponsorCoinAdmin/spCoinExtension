// File: src/account/form/ContactCell.tsx
//
// 2026-12-27 / 2026-12-28 (owner): the value of a Website, Email or Phone row: a pencil first (it opens that row's popup; drawn only where the table can be edited), then the value as its alias (the words the owner gave it, else the value
// itself). A click on the words opens it (a website where the host shows sites, an email or phone in the mail / phone app); the pencil is the only way to change it.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { accountTableStyle } from '@sponsorcoin/spcoin-common/styles';
import { engineTrace } from '@sponsorcoin/spcoin-exchange-engine';
import { useState } from 'react';
import ContactDialog from '../../ContactDialog';
import { usePlatform } from '../../platform/platform';
import { CONTACT_ROWS, toPreviewHref, VALUE_TONE_COLOR } from './formHelpers';
export default function ContactCell({ id, kind, alias, value, visibility, target, siteRole = 'recipient', placeholder, editable, preset, tone = 'plain', onConfirm }) {
    const platform = usePlatform();
    const row = CONTACT_ROWS[kind];
    const [open, setOpen] = useState(false);
    const [hovering, setHovering] = useState(false);
    const trimmed = value.trim();
    const href = kind === 'phone' ? (trimmed ? `tel:${trimmed.replace(/\s*x\s*\d+$/i, '').replace(/[^0-9+]/g, '')}${/x\s*(\d+)$/i.exec(trimmed)?.[1] ? `;ext=${/x\s*(\d+)$/i.exec(trimmed)[1]}` : ''}` : null) : toPreviewHref(kind, value);
    const shown = alias.trim() || trimmed;
    // 2026-12-28 (owner): a private email or phone is only drawn for the wallet that owns the account's key, and hidden there until it is clicked; every other wallet draws no value at all. A public one is drawn for everyone.
    const isPrivate = !!row.visibilityField && visibility !== 'public' && !!trimmed;
    const [revealed, setRevealed] = useState(false);
    const concealed = isPrivate && (!editable || !revealed);
    const label = isPrivate && !editable ? 'Private' : concealed ? 'Private: click to show' : shown;
    return (_jsxs(_Fragment, { children: [_jsxs("div", { style: accountTableStyle.inputLine, children: [editable ? (_jsx("button", { type: "button", id: `${id}_EDIT`, title: row.title, "aria-label": row.title, onClick: () => setOpen(true), style: accountTableStyle.copyButton, children: '\u270E' })) : null, _jsx("div", { id: id, className: editable ? 'mw-editable' : undefined, style: { ...accountTableStyle.input({ wrap: true, link: !!(href && !concealed && hovering) }), cursor: 'default' }, children: _jsx("span", { role: href && !concealed ? 'link' : undefined, title: concealed ? (editable ? 'Private: click to show' : 'Private') : href ? value : placeholder, style: { color: VALUE_TONE_COLOR[tone], cursor: (href && !concealed) || (isPrivate && editable) ? 'pointer' : 'default' }, onMouseEnter: () => setHovering(true), onMouseLeave: () => setHovering(false), onClick: () => {
                                if (isPrivate && !editable)
                                    return;
                                if (isPrivate && !revealed) {
                                    setRevealed(true);
                                    return;
                                }
                                if (!href)
                                    return;
                                if (kind === 'website') {
                                    // a website opens where the host shows sites (the web app's own page; a new window elsewhere)
                                    if (target !== 'tab' && platform.openSite) {
                                        // 2026-12-28 (owner: it takes long to open under Recipient Site): a timer in the Ladybug log, from this click until the Recipient Site page says the site is shown
                                        const clickedAt = performance.now();
                                        engineTrace('website: App requested', { href });
                                        let stop = () => { };
                                        const onDone = (data) => {
                                            const d = data?.detail ?? data;
                                            if (!d || d.type !== 'spcoin:site-loaded')
                                                return;
                                            engineTrace('website: App shown', { ms: Math.round(performance.now() - clickedAt), pageMs: d.msToLoad, url: d.url });
                                            stop();
                                        };
                                        const onEvent = (e) => onDone(e);
                                        const onMessage = (e) => onDone(e.data);
                                        window.addEventListener('spcoin:site-loaded', onEvent);
                                        window.addEventListener('message', onMessage);
                                        const timer = window.setTimeout(() => stop(), 60000);
                                        stop = () => { window.clearTimeout(timer); window.removeEventListener('spcoin:site-loaded', onEvent); window.removeEventListener('message', onMessage); };
                                        platform.openSite(href, { sameTab: true, role: siteRole });
                                    }
                                    else if (platform.openSite)
                                        platform.openSite(href, { role: siteRole });
                                    else
                                        platform.openUrl(href);
                                }
                                else
                                    platform.openUrl(href, { sameTab: true });
                            }, children: label || placeholder }) })] }), open ? _jsx(ContactDialog, { kind: kind, alias: !alias.trim() && !trimmed && preset ? preset.alias : alias, value: !trimmed && preset ? preset.value : value, visibility: visibility, target: target, preset: preset, onConfirm: (change) => { setOpen(false); onConfirm(change); }, onClose: () => setOpen(false) }) : null] }));
}
