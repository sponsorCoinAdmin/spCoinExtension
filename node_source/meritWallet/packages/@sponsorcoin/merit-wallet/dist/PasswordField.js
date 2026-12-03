// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/PasswordField.tsx
//
// 2026-12-03 (owner: "all hidden fields need the display text eye icon"): ONE password box with the show / hide eye, used by every panel that asks for a password
// (create, import, restore, recover, change password, the unlock prompt, the vault password gate). Delete and the approval dialogs already had their own eye.
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { dialogStyle, formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
export default function PasswordField({ placeholder, value, onChange, autoComplete, ariaLabel, autoFocus, onKeyDown, style }) {
    const [visible, setVisible] = useState(false);
    const base = style ? { ...style, paddingRight: 36 } : formKitStyle.inputWithEye;
    return (_jsxs("div", { style: dialogStyle.inputWrap, children: [_jsx("input", { type: visible ? 'text' : 'password', autoComplete: autoComplete, "aria-label": ariaLabel ?? placeholder, autoFocus: autoFocus, placeholder: placeholder, value: value, onChange: (e) => onChange(e.target.value), onKeyDown: onKeyDown, style: base }), _jsx("button", { type: "button", onClick: () => setVisible((v) => !v), "aria-label": visible ? 'Hide password' : 'Show password', title: visible ? 'Hide password' : 'Show password', style: dialogStyle.eyeButton, children: visible ? _jsx(EyeOff, { size: 16 }) : _jsx(Eye, { size: 16 }) })] }));
}
