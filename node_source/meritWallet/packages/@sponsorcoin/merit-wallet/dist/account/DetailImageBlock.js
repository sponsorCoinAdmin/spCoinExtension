// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/account/DetailImageBlock.tsx
//
// 2026-11-09 (owner: "the image is nested in three panels; remove as many unnecessary wrappers as possible"): the logo block of the detail screens, with nothing around the picture that does not have to be there:
//   <div id=ACCOUNT_LOGO>            the block: a column, the one element the sizing measures, carries the bottom padding when it is the last block
//     <div picture box>              the picture's box: its size, its buffers, its fill
//       <img>
//     <button row>                   the rounded button row (Select Preview Image | Account Meta), measured so the picture gives way to it
// It replaces the section / column / stage / controls / button-wrap boxes the avatar panel put between the block and the picture (AccountAvatarPanel is still the editor of the Edit / Create Account pages). The size of the picture is
// the shared rule in form/useAvatarPreviewSize.ts: as large as the screen allows, the buttons keep their height, the PANEL scrolls (2026-11-09, owner: no scrolling table). The picture is read through the wallet's image cache (refresh/refreshReact.tsx useCachedImage).
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useRef, useState } from 'react';
import { accountScreenStyle, avatarControlsStyle, detailImagePanelStyle, mergeStyles } from '@sponsorcoin/spcoin-common/styles';
import AvatarControls from './form/AvatarControls';
import AvatarPicture from './form/AvatarPicture';
import { useAvatarPreviewSize } from './form/useAvatarPreviewSize';
import { imageContentBox } from './form/imageContentBox';
import { useCachedImage } from '../refresh/refreshReact';
/** 2026-12-08 (owner: the picture and its buttons must always fit the screen): the picture is as wide as the screen gives it (2px at each side, so no practical width cap) and is made smaller only when its height, with the button row under it, would not fit. */
const MAX_PICTURE_WIDTH = 4000;
const MIN_PICTURE_WIDTH = 180;
/** The smallest picture when even that does not fit (the panel scrolls then). */
const OVERFLOW_MIN_PICTURE_WIDTH = 96;
export default function DetailImageBlock({ id, last, logoPreviewSrc, previewAlt = 'Logo preview', connected, viewOnly, isEditMode, inputLocked, previewButtonLabel, loadingInputMessage, isLoading, logoFileInputRef, onFileChange, hideUpload = false, toggleLabel, actionButton, compactButton, compactStyle, imageKind, fitImageShape = true, imageBuffer, toggleOn, onToggle, sectionBottomBuffer, resizeSignal, }) {
    const previewSrc = useCachedImage(logoPreviewSrc, imageKind);
    // the picture's width divided by its height, known once it has loaded (1 until then, and always 1 for a square box)
    const [imageAspect, setImageAspect] = useState(1);
    // 2026-11-24 (owner rule 1): the visible pixels of the picture, so the box is cut to them (2px above and below) instead of to the file's own empty margins
    const [crop, setCrop] = useState(undefined);
    const aspect = fitImageShape ? (crop ? (imageAspect * (crop.x1 - crop.x0)) / (crop.y1 - crop.y0) : imageAspect) : 1;
    const blockRef = useRef(null);
    const controlsRef = useRef(null);
    const noRef = useRef(null);
    // Not to be removed, Required for Image Scalling.
    // 2026-12-08: the shared sizing rule (form/useAvatarPreviewSize.ts), restored. The width the picture takes is the smaller of the screen's width and the width its height allows once the button row is counted, so the picture and the buttons fit together.
    // (It was dropped on 2026-11-24 when the 420px cap was in the way of the 2px side buffers; the cap is gone, the height fit is back.)
    const { previewSize } = useAvatarPreviewSize(
    // the block is both the section and the stage: its width is the room across, its top the room down
    { sectionRef: blockRef, previewStageRef: blockRef, controlsRef, headingRef: noRef, selectedRowRef: noRef }, {
        lockSectionHeight: false,
        maxPreviewSize: MAX_PICTURE_WIDTH,
        minPreviewSize: MIN_PICTURE_WIDTH,
        overflowMinPreviewSize: OVERFLOW_MIN_PICTURE_WIDTH,
        previewHeightBuffer: 14,
        previewControlGapBuffer: 0,
        previewSizeBuffer: 0,
        sectionBottomBuffer,
        sizingBoundarySelector: '#ACTIVE_ACCOUNT_BODY',
        hasSelectedRow: false,
        resizeSignal,
        aspect,
        fitImageShape,
        imageBuffer,
    });
    return (_jsx("div", { id: id, ref: blockRef, style: accountScreenStyle.imageBlock(last), children: _jsxs("div", { style: mergeStyles(avatarControlsStyle.detailPanel, detailImagePanelStyle.panel), children: [_jsx(AvatarPicture, { boxStyle: detailImagePanelStyle.picture(imageBuffer, previewSize), hasImage: !!logoPreviewSrc, src: previewSrc, alt: previewAlt, onLoad: fitImageShape ? (event) => { const { naturalWidth, naturalHeight } = event.currentTarget; if (naturalWidth && naturalHeight) {
                        setImageAspect(naturalWidth / naturalHeight);
                        setCrop(imageContentBox(event.currentTarget));
                    } } : undefined, crop: fitImageShape ? crop : undefined, cropAspect: aspect }), _jsx("div", { style: detailImagePanelStyle.controls, children: _jsx(AvatarControls, { connected: connected, viewOnly: viewOnly, isEditMode: isEditMode, inputLocked: inputLocked, previewButtonLabel: previewButtonLabel, loadingInputMessage: loadingInputMessage, isLoading: isLoading, logoFileInputRef: logoFileInputRef, onFileChange: onFileChange, acceptedInput: "image/*", hideUpload: hideUpload, toggleLabel: toggleLabel, actionButton: actionButton, compactButton: compactButton, compactStyle: compactStyle, toggleOn: toggleOn, onToggle: onToggle, controlRef: controlsRef }) })] }) }));
}
