// File: src/account/form/AvatarControls.tsx
//
// 2026-11-09 (owner: "the button row exists twice, can we merge this?"): the controls of an avatar / logo, written once: the hidden file input and the Select Preview Image button, which is (a) alone, full width (the avatar panel of the Edit / Create
// Account pages), (b) split in one rounded box with a toggle beside it (the detail screens: "Account Meta", "Token Meta", "Network Meta"), (c) the toggle alone (the read-only screens), or (d) the "Wallet Connection Required" notice when the
// wallet is not connected. The detail screens' image block (account/DetailImageBlock.tsx) and the avatar panel (AccountAvatarPanel.tsx) both draw it.
// The element that is measured so the picture gives way to the controls is the control itself (controlRef): the split box, the single button or the notice.
'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { avatarControlsStyle, mergeStyles } from '@sponsorcoin/spcoin-common/styles';
import DisconnectedControl from './DisconnectedControl';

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

export default function AvatarControls({
  connected,
  viewOnly = false,
  isEditMode,
  inputLocked,
  previewButtonLabel,
  loadingInputMessage,
  isLoading,
  logoFileInputRef,
  onFileChange,
  acceptedInput,
  showButton = true,
  hideUpload = false,
  toggleLabel,
  toggleOn = true,
  actionButton,
  compactButton = false,
  compactStyle,
  onToggle,
  controlRef,
}: AvatarControlsProps) {
  const [isUploadHovered, setIsUploadHovered] = useState(false);
  const [isChevronHovered, setIsChevronHovered] = useState(false);
  const ref = (element: HTMLElement | null) => {
    if (controlRef) controlRef.current = element;
  };
  const upload = (style: React.CSSProperties) => (
    <button
      type="button"
      ref={toggleLabel || actionButton || compactButton ? undefined : ref}
      aria-disabled={!connected || viewOnly}
      disabled={!connected || viewOnly}
      style={style}
      title={isLoading ? loadingInputMessage : previewButtonLabel}
      onClick={() => {
        if (!isEditMode || inputLocked) return;
        if (!logoFileInputRef.current) return;
        logoFileInputRef.current.value = '';
        logoFileInputRef.current.click();
      }}
      onMouseEnter={() => setIsUploadHovered(true)}
      onMouseLeave={() => setIsUploadHovered(false)}
    >
      <span style={avatarControlsStyle.text}>{previewButtonLabel}</span>
    </button>
  );
  return (
    <>
      <input ref={logoFileInputRef} id="logoFileUpload" type="file" accept={acceptedInput} style={avatarControlsStyle.hidden} aria-label="Account logo file upload" title="Select account logo file" onChange={onFileChange} />
      {!showButton ? null : !connected ? (
        <div ref={ref} style={avatarControlsStyle.buttonWrap}>
          <DisconnectedControl message="Wallet Connection Required" />
        </div>
      ) : compactButton ? (
        <div ref={ref} style={mergeStyles(avatarControlsStyle.split, compactStyle)}>
          {upload(avatarControlsStyle.upload(isUploadHovered, true))}
          {onToggle ? (
            <button type="button" id="META_CHEVRON" aria-expanded={toggleOn} style={avatarControlsStyle.chevron(isChevronHovered)} onMouseEnter={() => setIsChevronHovered(true)} onMouseLeave={() => setIsChevronHovered(false)} title={toggleOn ? 'Hide the account data below' : 'Show the account data below'} onClick={onToggle}>
              {toggleOn ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          ) : null}
        </div>
      ) : toggleLabel || actionButton ? (
        <div ref={ref} style={avatarControlsStyle.split}>
          {hideUpload ? null : upload(avatarControlsStyle.upload(isUploadHovered, false))}
          {actionButton ?? (
            <button type="button" aria-pressed={toggleOn} style={avatarControlsStyle.toggle(toggleOn)} title={toggleOn ? `Hide ${toggleLabel}` : `Show ${toggleLabel}`} onClick={onToggle}>
              <span style={avatarControlsStyle.text}>{toggleLabel}</span>
            </button>
          )}
        </div>
      ) : (
        upload(avatarControlsStyle.single(isUploadHovered))
      )}
    </>
  );
}
