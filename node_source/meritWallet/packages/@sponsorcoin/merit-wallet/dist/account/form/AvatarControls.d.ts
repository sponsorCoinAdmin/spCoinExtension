import React from 'react';
export interface AvatarControlsProps {
    connected: boolean;
    /** Shown but not editable by this wallet: the upload button is disabled, no connection notice. */
    viewOnly?: boolean;
    isEditMode: boolean;
    inputLocked: boolean;
    previewButtonLabel: string;
    loadingInputMessage: string;
    isLoading: boolean;
    logoFileInputRef: React.RefObject<HTMLInputElement>;
    onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    acceptedInput: string;
    /** Draw the buttons at all (the avatar panel can hide them). */
    showButton?: boolean;
    /** A READ-ONLY screen: no upload button, the toggle alone. */
    hideUpload?: boolean;
    /** The second button ("Account Meta"): a toggle; omitted = the upload button alone. */
    toggleLabel?: string;
    toggleOn?: boolean;
    /** 2026-12-08: a ready-made button drawn in the second place instead of the toggle (the account screen's Edit Account). */
    actionButton?: React.ReactNode;
    /** 2026-12-08 (owner): the upload button alone, but as high as the form's Revert Changes button (the split box's height: py-2, text-xs). */
    compactButton?: boolean;
    /** Style of the compact button's box: the table's zoom (Meta Table Size), so the button is as high as the table's own Update Account / Revert Changes row. */
    compactStyle?: React.CSSProperties;
    onToggle?: () => void;
    /** Receives the control element (the split box, the single button or the notice). */
    controlRef?: React.MutableRefObject<HTMLElement | null>;
}
export default function AvatarControls({ connected, viewOnly, isEditMode, inputLocked, previewButtonLabel, loadingInputMessage, isLoading, logoFileInputRef, onFileChange, acceptedInput, showButton, hideUpload, toggleLabel, toggleOn, actionButton, compactButton, compactStyle, onToggle, controlRef, }: AvatarControlsProps): React.JSX.Element;
