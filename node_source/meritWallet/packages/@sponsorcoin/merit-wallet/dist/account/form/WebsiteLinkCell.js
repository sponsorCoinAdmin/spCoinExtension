// File: src/account/form/WebsiteLinkCell.tsx
//
// 2026-12-27 (owner): the Website value of an account table: a pencil first (it opens the Edit Web Site Link popup; drawn only where the table can be edited), then the link as its alias (the words the owner gave it, else the
// link itself). A click on the words opens the website where the host shows sites; the pencil is the only way to change it.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { accountTableStyle } from '@sponsorcoin/spcoin-common/styles';
import { useState } from 'react';
import WebsiteLinkDialog from '../../WebsiteLinkDialog';
import { usePlatform } from '../../platform/platform';
import { toPreviewHref } from './formHelpers';
export default function WebsiteLinkCell({ id, alias, link, placeholder, editable, onConfirm }) {
    const platform = usePlatform();
    const [open, setOpen] = useState(false);
    const [hovering, setHovering] = useState(false);
    const href = toPreviewHref('website', link);
    const shown = alias.trim() || link.trim();
    return (_jsxs(_Fragment, { children: [_jsxs("div", { style: accountTableStyle.inputLine, children: [editable ? (_jsx("button", { type: "button", id: `${id}_EDIT`, title: "Edit Web Site Link", "aria-label": "Edit Web Site Link", onClick: () => setOpen(true), style: accountTableStyle.copyButton, children: '\u270E' })) : null, _jsx("div", { id: id, role: href ? 'link' : undefined, title: href ? link : placeholder, style: { ...accountTableStyle.input({ wrap: true, link: !!(href && hovering) }), cursor: href ? 'pointer' : 'default' }, onMouseEnter: () => setHovering(true), onMouseLeave: () => setHovering(false), onClick: () => {
                            if (!href)
                                return;
                            // a website opens where the host shows sites (the web app's own page; a new window elsewhere)
                            if (platform.openSite)
                                platform.openSite(href);
                            else
                                platform.openUrl(href);
                        }, children: shown || placeholder })] }), open ? _jsx(WebsiteLinkDialog, { alias: alias, link: link, onConfirm: (a, l) => { setOpen(false); onConfirm(a, l); }, onClose: () => setOpen(false) }) : null] }));
}
