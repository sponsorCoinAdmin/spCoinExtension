// File: src/account/form/AccountSaveButton.tsx
//
// 2026-12-08 (owner: "remove Account Meta and move Edit Account in its place"): the Save / Edit / Publish button of the account form, drawn once so it can sit in the form's own button row (Add New Account) or in the
// picture's button row beside Select Preview Image (the account detail screen). It is a submit button inside the screen's <form>, so it works from either place.
'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import { accountTableStyle } from '@sponsorcoin/spcoin-common/styles';
import { useState } from 'react';
import { isCreateLabel } from './formHelpers';
export default function AccountSaveButton({ submitLabel, isEditMode, isSaving, hasUnsavedChanges, disableSubmit, variant = 'row' }) {
    const [hover, setHover] = useState(false);
    const noChangesToUpdate = !isCreateLabel(submitLabel) && !hasUnsavedChanges;
    // 2026-12-19 (owner): nothing to save turns red under the pointer, not green
    const state = isSaving ? 'saving' : hover ? (noChangesToUpdate ? 'blocked' : 'go') : noChangesToUpdate ? 'noChange' : isEditMode && disableSubmit ? 'blocked' : 'idle';
    const style = accountTableStyle.button({ state, side: 'left', split: variant === 'split' });
    return (_jsx("button", { type: !isEditMode ? 'button' : 'submit', "aria-disabled": disableSubmit, style: style, title: isCreateLabel(submitLabel) ? undefined : !hasUnsavedChanges ? 'No changes to Update' : submitLabel, disabled: disableSubmit, onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false), children: isSaving ? 'Saving...' : submitLabel }));
}
