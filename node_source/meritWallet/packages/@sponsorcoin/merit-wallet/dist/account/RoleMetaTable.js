// File: src/account/RoleMetaTable.tsx
// 2026-12-10 (owner): the "Display / Close Recipient Meta Data" and "Display / Close Agent Meta Data" blocks of the Account Details screen. Each is a grey title button, and (when open) directly under it its own table:
//   <Role> Field | <Role> Value, then Email Address, Website, Description: (editable; saved as the account record's own `recipient` / `agent` part by Update Account).
// The Agent block also draws the agent's trading rows (children) as more rows of the same table. Rows are grid children of the account table (same label / value cells and zebra colours).
'use client';
import { jsxs as _jsxs, jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
import React from 'react';
import { WALLET_CLASS, WALLET_PLACEHOLDER_CLASS, accountTableStyle, copyHover, ensureWalletPlaceholderCss, withColor } from '@sponsorcoin/spcoin-common/styles';
import { CONTACT_ROWS, defaultWebsiteAlias, ownPagePath, valueTone, VALUE_TONE_COLOR } from './form/formHelpers';
import NoteSplitCell from './NoteSplitCell';
import AutoTextarea from './form/AutoTextarea';
import ContactCell from './form/ContactCell';
import { shouldOpenLinkFromInputClick, toPreviewHref } from './form/formHelpers';
import { usePlatform } from '../platform/platform';
import { useCopyFeedback } from '../platform/useCopyFeedback';
import CopyIcon from './form/CopyIcon';
import { Check } from 'lucide-react';
/** 2026-12-28 (owner): the label of a required Website / Email / Phone row says so. */
const REQUIRED_LABELS = { website: 'Website: (Required)', email: 'Email : (Required)', phone: 'Phone: (Required)' };
const ROWS = [
    { field: 'name', label: 'Name', word: 'Name' },
    { field: 'symbol', label: 'Symbol', word: 'Symbol' },
    { field: 'email', label: 'Email', word: 'Email' },
    { field: 'website', label: 'Website', word: 'Website' },
    { field: 'phone', label: 'Phone', word: 'Phone' },
    { field: 'description', label: 'Description:', word: 'Description' },
];
const contactKindOf = (field) => (field === 'email' || field === 'website' || field === 'phone' ? field : null);
export default function RoleMetaTable({ id, role, visible, identity, data, savedData, onChange, onContactChange, readOnly, hint, children, footer, noteRows, actions, unregister, hideActionRow = false, requiredFields = [], phase = 'Registered' }) {
    // 2026-12-21 (owner: the website in this table was not clickable): the Email and Website values open as links, like the same rows of the account form (the text is the link; a click beside it edits). Hooks first: nothing above may return early.
    const platform = usePlatform();
    // 2026-12-21 (owner): the copy icon right of the address, as on the Sponsor table
    const { copiedKey, copy } = useCopyFeedback();
    const [hoveringLink, setHoveringLink] = React.useState(null);
    ensureWalletPlaceholderCss();
    if (!visible)
        return null;
    // 2026-12-20 (owner): not registered (or not known yet): nothing is drawn, not even the gold bar; the radio button "Register <role>" opens the group
    if (phase === 'NotRegistered' || phase === 'Loading')
        return null;
    return (_jsxs("div", { style: accountTableStyle.contents, id: id, children: [_jsx("div", { style: accountTableStyle.contents, children: _jsxs("div", { id: `${id}_TITLE`, style: accountTableStyle.yellowTitle, children: [role, " Account Meta Data"] }) }), (_jsxs(_Fragment, { children: [_jsxs("div", { style: accountTableStyle.contents, children: [_jsxs("div", { style: accountTableStyle.headName, children: [role, " Field"] }), _jsxs("div", { style: accountTableStyle.headValue, children: [role, " Value"] })] }), [['Address', identity.address]].map(([label, value], index) => (_jsxs("div", { style: accountTableStyle.contents, children: [_jsx("div", { style: accountTableStyle.label(index % 2 === 0 ? 'a' : 'b'), children: label }), _jsx("div", { style: accountTableStyle.value(index % 2 === 0 ? 'a' : 'b'), children: _jsxs("div", { style: accountTableStyle.inputLine, children: [_jsx("span", { children: value }), _jsx("button", { type: "button", onClick: () => copy(value, 'address'), title: "Copy address", style: accountTableStyle.copyButton, ...copyHover, children: copiedKey === 'address' ? _jsx(Check, { style: accountTableStyle.copiedIcon }) : _jsx(CopyIcon, {}) })] }) })] }, label))), ROWS.map(({ field, label, word }, index) => {
                        const zebra = (index + 1) % 2 === 0 ? 'a' : 'b';
                        const required = requiredFields.includes(field);
                        const aliasKey = contactKindOf(field) ? CONTACT_ROWS[contactKindOf(field)].aliasField : null;
                        const aliasChanged = !!aliasKey && (data[aliasKey] ?? '').trim() !== (savedData?.[aliasKey] ?? '').trim();
                        const tone = aliasChanged && !(required && !(data[field] ?? '').trim()) ? 'changed' : valueTone(required, data[field], savedData?.[field]);
                        const toneColor = VALUE_TONE_COLOR[tone];
                        const placeholder = `${word} ( ${required ? 'Required' : field === 'phone' ? 'Optional' : hint} )`;
                        const linkField = field === 'email' || field === 'website' ? field : null;
                        const contactKind = field === 'email' || field === 'website' || field === 'phone' ? field : null;
                        const href = linkField ? toPreviewHref(linkField, data[linkField]) : null;
                        return (_jsxs("div", { style: accountTableStyle.contents, children: [_jsx("div", { style: accountTableStyle.label(zebra), children: required && REQUIRED_LABELS[field] ? REQUIRED_LABELS[field] : label }), _jsx("div", { className: WALLET_CLASS.editCell, style: accountTableStyle.value(zebra), children: contactKind && onContactChange ? (_jsx(ContactCell, { account: identity.address, id: `${id}_${field}`, siteRole: role === 'Agent' ? 'agent' : 'recipient', kind: contactKind, alias: data[CONTACT_ROWS[contactKind].aliasField] ?? '', value: data[contactKind] ?? '', visibility: CONTACT_ROWS[contactKind].visibilityField ? data[CONTACT_ROWS[contactKind].visibilityField] : undefined, placeholder: placeholder, tone: tone, editable: !readOnly, preset: contactKind === 'website' ? { alias: defaultWebsiteAlias(role === 'Agent' ? 'agent' : 'recipient', data.symbol || identity.symbol || '', data.name || identity.name || ''), value: ownPagePath(identity.address, role === 'Agent' ? 'agent' : 'recipient') } : undefined, saved: savedData ? { alias: savedData[CONTACT_ROWS[contactKind].aliasField] ?? '', value: savedData[contactKind] ?? '', visibility: CONTACT_ROWS[contactKind].visibilityField ? savedData[CONTACT_ROWS[contactKind].visibilityField] : undefined } : undefined, onConfirm: (change) => onContactChange(contactKind, change) })) : (_jsx(AutoTextarea, { id: `${id}_${field}`, name: `${role.toLowerCase()}.${field}`, value: data[field] ?? '', readOnly: readOnly, placeholder: placeholder, title: placeholder, className: WALLET_PLACEHOLDER_CLASS.tone(required && tone === 'required'), style: withColor(accountTableStyle.input({ wrap: true, link: !!(href && hoveringLink === field) }), toneColor), onChange: (e) => onChange(field, e.target.value), onMouseMove: (e) => {
                                            const overText = !!href && shouldOpenLinkFromInputClick(e.currentTarget, data[field] ?? '', e);
                                            setHoveringLink(overText ? field : null);
                                        }, onMouseLeave: () => setHoveringLink(null), onClick: (e) => {
                                            if (!href || !shouldOpenLinkFromInputClick(e.currentTarget, data[field] ?? '', e))
                                                return;
                                            if (href.startsWith('mailto:'))
                                                platform.openUrl(href, { sameTab: true });
                                            // a website opens where the host shows sites (the web app's own page; a new window elsewhere)
                                            else if (field === 'website' && platform.openSite)
                                                platform.openSite(href, { role: role === 'Agent' ? 'agent' : 'recipient' });
                                            else
                                                platform.openUrl(href);
                                        } })) })] }, field));
                    })] })), children, noteRows ? (_jsxs(_Fragment, { children: [hideActionRow ? null : _jsxs("div", { style: accountTableStyle.noteSplitRow, children: [_jsx(NoteSplitCell, { label: noteRows.first[0], state: actions?.submit.state, title: actions?.submit.title, onPress: actions?.submit.onPress }), _jsx(NoteSplitCell, { label: noteRows.first[1], state: actions?.revert.state, title: actions?.revert.title, onPress: actions?.revert.onPress })] }), unregister ? (_jsx("div", { id: `${id}_UNREGISTER`, role: "button", "aria-disabled": unregister.disabled, title: unregister.title, style: accountTableStyle.noteRemoveRow(unregister.disabled), onClick: () => { if (!unregister.disabled)
                            unregister.onPress(); }, children: unregister.label })) : noteRows.second ? _jsx("div", { style: accountTableStyle.noteRemoveRow(noteRows.removeDisabled), children: noteRows.second }) : null] })) : null, footer] }));
}
