// File: src/account/form/AvatarControls.tsx
//
// 2026-11-09 (owner: "the button row exists twice, can we merge this?"): the controls of an avatar / logo, written once: the hidden file input and the Select Preview Image button, which is (a) alone, full width (the avatar panel of the Edit / Create
// Account pages), (b) split in one rounded box with a toggle beside it (the detail screens: "Account Meta", "Token Meta", "Network Meta"), (c) the toggle alone (the read-only screens), or (d) the "Wallet Connection Required" notice when the
// wallet is not connected. The detail screens' image block (account/DetailImageBlock.tsx) and the avatar panel (AccountAvatarPanel.tsx) both draw it.
// The element that is measured so the picture gives way to the controls is the control itself (controlRef): the split box, the single button or the notice.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { avatarControlsStyle, mergeStyles } from '@sponsorcoin/spcoin-common/styles';
import DisconnectedControl from './DisconnectedControl';
export default function AvatarControls({ connected, viewOnly = false, isEditMode, inputLocked, previewButtonLabel, loadingInputMessage, isLoading, logoFileInputRef, onFileChange, acceptedInput, showButton = true, hideUpload = false, toggleLabel, toggleOn = true, actionButton, compactButton = false, compactStyle, onToggle, controlRef, }) {
    const [isUploadHovered, setIsUploadHovered] = useState(false);
    const [isChevronHovered, setIsChevronHovered] = useState(false);
    const ref = (element) => {
        if (controlRef)
            controlRef.current = element;
    };
    const upload = (style) => (_jsx("button", { type: "button", ref: toggleLabel || actionButton || compactButton ? undefined : ref, "aria-disabled": !connected || viewOnly, disabled: !connected || viewOnly, style: style, title: isLoading ? loadingInputMessage : previewButtonLabel, onClick: () => {
            if (!isEditMode || inputLocked)
                return;
            if (!logoFileInputRef.current)
                return;
            logoFileInputRef.current.value = '';
            logoFileInputRef.current.click();
        }, onMouseEnter: () => setIsUploadHovered(true), onMouseLeave: () => setIsUploadHovered(false), children: _jsx("span", { style: avatarControlsStyle.text, children: previewButtonLabel }) }));
    return (_jsxs(_Fragment, { children: [_jsx("input", { ref: logoFileInputRef, id: "logoFileUpload", type: "file", accept: acceptedInput, style: avatarControlsStyle.hidden, "aria-label": "Account logo file upload", title: "Select account logo file", onChange: onFileChange }), !showButton ? null : !connected ? (_jsx("div", { ref: ref, style: avatarControlsStyle.buttonWrap, children: _jsx(DisconnectedControl, { message: "Wallet Connection Required" }) })) : compactButton ? (_jsxs("div", { ref: ref, style: mergeStyles(avatarControlsStyle.split, compactStyle), children: [upload(avatarControlsStyle.upload(isUploadHovered, true)), onToggle ? (_jsx("button", { type: "button", id: "META_CHEVRON", "aria-expanded": toggleOn, style: avatarControlsStyle.chevron(isChevronHovered), onMouseEnter: () => setIsChevronHovered(true), onMouseLeave: () => setIsChevronHovered(false), title: toggleOn ? 'Hide the account data below' : 'Show the account data below', onClick: onToggle, children: toggleOn ? _jsx(ChevronUp, { size: 16 }) : _jsx(ChevronDown, { size: 16 }) })) : null] })) : toggleLabel || actionButton ? (_jsxs("div", { ref: ref, style: avatarControlsStyle.split, children: [hideUpload ? null : upload(avatarControlsStyle.upload(isUploadHovered, false)), actionButton ?? (_jsx("button", { type: "button", "aria-pressed": toggleOn, style: avatarControlsStyle.toggle(toggleOn), title: toggleOn ? `Hide ${toggleLabel}` : `Show ${toggleLabel}`, onClick: onToggle, children: _jsx("span", { style: avatarControlsStyle.text, children: toggleLabel }) }))] })) : (upload(avatarControlsStyle.single(isUploadHovered)))] }));
}
