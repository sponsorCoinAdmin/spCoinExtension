// File: src/account/RoleButtonRows.tsx
// 2026-12-10 (owner): the button rows of the Recipient and Agent groups, drawn like the Sponsor group's (Edit Account | Revert Changes, then the Remove button). They are NOT wired yet ("we will wire Recipient and Agent later"): they look the same and do nothing.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { accountTableStyle, removeAccountStyle } from '@sponsorcoin/spcoin-common/styles';
export default function RoleButtonRows({ submitLabel, removeLabel, destructive = false, removeDisabled = false, removeTitle }) {
    const soon = 'Not wired yet';
    return (_jsxs(_Fragment, { children: [_jsxs("div", { style: accountTableStyle.buttonRowOuter(true), children: [_jsx("button", { type: "button", style: accountTableStyle.button({ state: 'idle', side: 'left' }), title: soon, children: submitLabel }), _jsx("button", { type: "button", style: accountTableStyle.button({ state: 'idle', side: 'right' }), title: soon, children: "Revert Changes" })] }), removeLabel ? (_jsx("button", { type: "button", "aria-disabled": removeDisabled, style: removeAccountStyle.rowButton(removeDisabled, destructive), title: removeTitle ?? soon, children: removeLabel })) : null] }));
}
