import React from 'react';
export interface AccountSaveButtonProps {
    submitLabel: string;
    isEditMode: boolean;
    isSaving: boolean;
    hasUnsavedChanges: boolean;
    disableSubmit: boolean;
    /** 'row' = the form's own row (the left half of a split box); 'split' = a half of the picture's button box. */
    variant?: 'row' | 'split';
}
export default function AccountSaveButton({ submitLabel, isEditMode, isSaving, hasUnsavedChanges, disableSubmit, variant }: AccountSaveButtonProps): React.JSX.Element;
