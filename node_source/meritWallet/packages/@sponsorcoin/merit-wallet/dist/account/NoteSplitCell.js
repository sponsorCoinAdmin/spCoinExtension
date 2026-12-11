// File: src/account/NoteSplitCell.tsx
// One yellow half of the "Edit Account | Revert Changes" text row at the end of a Meta Data table. It turns green under the mouse, as the real buttons do.
'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import { useState } from 'react';
import { accountTableStyle } from '@sponsorcoin/spcoin-common/styles';
export default function NoteSplitCell({ label, onPress, state = 'idle', title }) {
    const [hover, setHover] = useState(false);
    return (_jsx("div", { title: title, "aria-disabled": state === 'blocked', style: accountTableStyle.noteCell(state, hover), onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false), onClick: () => onPress?.(), children: label }));
}
