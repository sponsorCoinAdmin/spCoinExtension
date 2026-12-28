// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/WebsiteLinkDialog.tsx
//
// 2026-12-27 (owner): the "Edit Web Site Link" popup, drawn like the wallet's other popups (dialogStyle): a Website Alias (the words the link is shown as) and a WebSite Link. Confirm hands both back; the host's form
// holds them until the account is saved. Host-independent: nothing here reads the account, the caller gives the starting values and what to check a link against.
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { dialogStyle, popupStyle } from '@sponsorcoin/spcoin-common/styles';
import { useState } from 'react';
import DialogPortal from './DialogPortal';
import { isValidWebsite } from './account/form/formHelpers';
export default function WebsiteLinkDialog({ alias, link, onConfirm, onClose }) {
    const [aliasValue, setAliasValue] = useState(alias);
    const [linkValue, setLinkValue] = useState(link);
    const trimmedLink = linkValue.trim();
    const error = trimmedLink && !isValidWebsite(trimmedLink) ? 'Invalid website URL' : '';
    return (_jsx(DialogPortal, { children: _jsx("div", { id: "EDIT_WEBSITE_LINK_DIALOG", role: "dialog", "aria-modal": "true", style: dialogStyle.backdrop, children: _jsxs("form", { style: popupStyle.card, onSubmit: (e) => {
                    e.preventDefault();
                    if (error)
                        return;
                    onConfirm(aliasValue.trim(), trimmedLink);
                }, children: [_jsx("p", { style: popupStyle.title, children: "Edit Web Site Link" }), _jsx("input", { autoFocus: true, placeholder: "Website Alias", "aria-label": "Website Alias", title: "Website Alias", value: aliasValue, onChange: (e) => setAliasValue(e.target.value), style: popupStyle.input }), _jsx("input", { placeholder: "WebSite Link", "aria-label": "WebSite Link", title: "WebSite Link", value: linkValue, onChange: (e) => setLinkValue(e.target.value), style: popupStyle.input }), error && _jsx("p", { style: dialogStyle.error, children: error }), _jsx("button", { type: "submit", disabled: !!error, style: dialogStyle.primaryButton(!!error), children: "Confirm" }), _jsx("button", { type: "button", onClick: onClose, style: popupStyle.cancelButton, children: "Cancel" })] }) }) }));
}
