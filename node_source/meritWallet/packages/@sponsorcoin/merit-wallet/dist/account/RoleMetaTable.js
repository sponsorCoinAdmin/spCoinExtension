// File: src/account/RoleMetaTable.tsx
// 2026-12-10 (owner): the "Display / Close Recipient Meta Data" and "Display / Close Agent Meta Data" blocks of the Account Details screen. Each is a grey title button, and (when open) directly under it its own table:
//   <Role> Field | <Role> Value, then Email Address, Website, Description: (editable; saved as the account record's own `recipient` / `agent` part by Update Account).
// The Agent block also draws the agent's trading rows (children) as more rows of the same table. Rows are grid children of the account table (same label / value cells and zebra colours).
'use client';
import { jsxs as _jsxs, jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
import { WALLET_CLASS, WALLET_PLACEHOLDER_CLASS, accountTableStyle, ensureWalletPlaceholderCss } from '@sponsorcoin/spcoin-common/styles';
import NoteSplitCell from './NoteSplitCell';
import AutoTextarea from './form/AutoTextarea';
const ROWS = [
    { field: 'email', label: 'Email', word: 'Email' },
    { field: 'website', label: 'Website', word: 'Web Site' },
    { field: 'description', label: 'Description:', word: 'Description' },
];
export default function RoleMetaTable({ id, role, visible, identity, data, onChange, readOnly, hint, children, footer, noteRows, actions, unregister, hideActionRow = false, requiredFields = [], phase = 'Registered' }) {
    ensureWalletPlaceholderCss();
    if (!visible)
        return null;
    // 2026-12-20 (owner): not registered (or not known yet): nothing is drawn, not even the gold bar; the radio button "Register <role>" opens the group
    if (phase === 'NotRegistered' || phase === 'Loading')
        return null;
    return (_jsxs("div", { style: accountTableStyle.contents, id: id, children: [_jsx("div", { style: accountTableStyle.contents, children: _jsxs("div", { id: `${id}_TITLE`, style: accountTableStyle.yellowTitle, children: [role, " Account Meta Data"] }) }), (_jsxs(_Fragment, { children: [_jsxs("div", { style: accountTableStyle.contents, children: [_jsxs("div", { style: accountTableStyle.headName, children: [role, " Field"] }), _jsxs("div", { style: accountTableStyle.headValue, children: [role, " Value"] })] }), [['Address', identity.address], ['Name', identity.name], ['Symbol', identity.symbol]].map(([label, value], index) => (_jsxs("div", { style: accountTableStyle.contents, children: [_jsx("div", { style: accountTableStyle.label(index % 2 === 0 ? 'a' : 'b'), children: label }), _jsx("div", { style: accountTableStyle.value(index % 2 === 0 ? 'a' : 'b'), children: value })] }, label))), ROWS.map(({ field, label, word }, index) => {
                        const zebra = (index + 3) % 2 === 0 ? 'a' : 'b';
                        const required = requiredFields.includes(field);
                        const placeholder = `${role} ${word} ( ${required ? 'Required' : hint} )`;
                        return (_jsxs("div", { style: accountTableStyle.contents, children: [_jsx("div", { style: accountTableStyle.label(zebra), children: field === 'description' ? label : `${role} ${label}` }), _jsx("div", { className: WALLET_CLASS.editCell, style: accountTableStyle.value(zebra), children: _jsx(AutoTextarea, { id: `${id}_${field}`, name: `${role.toLowerCase()}.${field}`, value: data[field], readOnly: readOnly, placeholder: placeholder, title: placeholder, className: required ? WALLET_PLACEHOLDER_CLASS.required : WALLET_PLACEHOLDER_CLASS.optional, style: accountTableStyle.input({ wrap: true }), onChange: (e) => onChange(field, e.target.value) }) })] }, field));
                    })] })), children, noteRows ? (_jsxs(_Fragment, { children: [hideActionRow ? null : _jsxs("div", { style: accountTableStyle.noteSplitRow, children: [_jsx(NoteSplitCell, { label: noteRows.first[0], state: actions?.submit.state, title: actions?.submit.title, onPress: actions?.submit.onPress }), _jsx(NoteSplitCell, { label: noteRows.first[1], state: actions?.revert.state, title: actions?.revert.title, onPress: actions?.revert.onPress })] }), unregister ? (_jsx("div", { id: `${id}_UNREGISTER`, role: "button", "aria-disabled": unregister.disabled, title: unregister.title, style: accountTableStyle.noteRemoveRow(unregister.disabled), onClick: () => { if (!unregister.disabled)
                            unregister.onPress(); }, children: unregister.label })) : noteRows.second ? _jsx("div", { style: accountTableStyle.noteRemoveRow(noteRows.removeDisabled), children: noteRows.second }) : null] })) : null, footer] }));
}
