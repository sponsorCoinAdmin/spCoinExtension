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

import React, { useEffect, useRef, useState } from 'react';
import { accountScreenStyle, avatarControlsStyle, detailImagePanelStyle, mergeStyles, pinchZoomStyle } from '@sponsorcoin/spcoin-common/styles';
import AvatarControls from './form/AvatarControls';
import AvatarPicture from './form/AvatarPicture';
import { useAvatarPreviewSize } from './form/useAvatarPreviewSize';
import { imageContentBox, type ImageContentBox } from './form/imageContentBox';
import { engineTrace } from '@sponsorcoin/spcoin-exchange-engine';
import { useCachedImage, type CachedImageKind } from '../refresh/refreshReact';

/** What a screen decides about its picture; everything else (the limits, the boundary, the toggle's state) is the layout's. */
export interface DetailAvatarProps {
  logoPreviewSrc: string;
  previewAlt?: string;
  /** The class of the picture's box (default: the navy box); a network logo is drawn without a fill. */
  connected: boolean;
  viewOnly?: boolean;
  isEditMode: boolean;
  inputLocked: boolean;
  previewButtonLabel: string;
  loadingInputMessage: string;
  isLoading: boolean;
  logoFileInputRef: React.RefObject<HTMLInputElement>;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  /** A READ-ONLY screen (Token, Network): no upload button, the toggle alone in the same rounded button box. */
  hideUpload?: boolean;
  /** The second button of the row ("Account Meta"): a toggle; omitted = the upload button alone. */
  toggleLabel?: string;
  /** A ready-made button drawn in the second place instead of the toggle. */
  actionButton?: React.ReactNode;
  compactButton?: boolean;
  compactStyle?: React.CSSProperties;
  /** Which section of the wallet's image cache the picture comes from; omitted: the URL is shown as it is. */
  imageKind?: CachedImageKind;
  /** The picture's box takes the picture's own width-to-height proportion instead of a square. */
  fitImageShape?: boolean;
}

export interface DetailImageBlockProps extends DetailAvatarProps {
  id: string;
  /** The block is the last of the screen (the table is hidden): it carries the bottom padding that keeps the buttons whole. */
  last: boolean;
  /** Px kept clear between the box's edges and the picture. */
  imageBuffer: { t: number; b: number; r: number; l: number };
  toggleOn: boolean;
  onToggle: () => void;
  /** Room kept under the block (the active body is pulled up 10px at its edge). */
  sectionBottomBuffer: number;
  /** Anything that changes the room for the picture (it is measured again when this changes). */
  resizeSignal: unknown;
}

/** 2026-12-08 (owner: the picture and its buttons must always fit the screen): the picture is as wide as the screen gives it (2px at each side, so no practical width cap) and is made smaller only when its height, with the button row under it, would not fit. */
const MAX_PICTURE_WIDTH = 4000;
/** 2026-12-10 (owner): the smallest picture is 100 REAL px (it was 120 earlier the same day) (what the person sees on the screen's CSS scale), not 120 of the wallet's zoomed px; one minimum for both the window fit and the scroll shrink. */
const MIN_PICTURE_WIDTH = 100;
/** The smallest picture when even that does not fit (the panel scrolls then). */
const OVERFLOW_MIN_PICTURE_WIDTH = MIN_PICTURE_WIDTH;

export default function DetailImageBlock({
  id,
  last,
  logoPreviewSrc,
  previewAlt = 'Logo preview',
  connected,
  viewOnly,
  isEditMode,
  inputLocked,
  previewButtonLabel,
  loadingInputMessage,
  isLoading,
  logoFileInputRef,
  onFileChange,
  hideUpload = false,
  toggleLabel,
  actionButton,
  compactButton,
  compactStyle,
  imageKind,
  fitImageShape = true,
  imageBuffer,
  toggleOn,
  onToggle,
  sectionBottomBuffer,
  resizeSignal,
}: DetailImageBlockProps) {
  const previewSrc = useCachedImage(logoPreviewSrc, imageKind);
  // the picture's width divided by its height, known once it has loaded (1 until then, and always 1 for a square box)
  const [imageAspect, setImageAspect] = useState(1);
  // 2026-11-24 (owner rule 1): the visible pixels of the picture, so the box is cut to them (2px above and below) instead of to the file's own empty margins
  const [crop, setCrop] = useState<ImageContentBox | undefined>(undefined);
  const aspect = fitImageShape ? (crop ? (imageAspect * (crop.x1 - crop.x0)) / (crop.y1 - crop.y0) : imageAspect) : 1;
  const blockRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<HTMLElement | null>(null);
  const noRef = useRef<HTMLElement | null>(null);
  // Not to be removed, Required for Image Scalling.
  // 2026-12-08: the shared sizing rule (form/useAvatarPreviewSize.ts), restored. The width the picture takes is the smaller of the screen's width and the width its height allows once the button row is counted, so the picture and the buttons fit together.
  // (It was dropped on 2026-11-24 when the 420px cap was in the way of the 2px side buffers; the cap is gone, the height fit is back.)
  const { previewSize, zoom } = useAvatarPreviewSize(
    // the block is both the section and the stage: its width is the room across, its top the room down
    { sectionRef: blockRef, previewStageRef: blockRef, controlsRef, headingRef: noRef, selectedRowRef: noRef },
    {
      lockSectionHeight: false,
      maxPreviewSize: MAX_PICTURE_WIDTH,
      minPreviewSize: MIN_PICTURE_WIDTH,
      overflowMinPreviewSize: OVERFLOW_MIN_PICTURE_WIDTH,
      minInScreenPx: true,
      previewHeightBuffer: 2,
      previewControlGapBuffer: 0,
      previewSizeBuffer: 0,
      sectionBottomBuffer,
      sizingBoundarySelector: '#ACTIVE_ACCOUNT_BODY',
      hasSelectedRow: false,
      resizeSignal,
      aspect,
      fitImageShape,
      imageBuffer,
      // the ladybug dump carries the sizing numbers (the room, the zoom, what limited the picture)
      traceSizingLabel: id,
      trace: { enabled: () => true, append: (label, payload) => engineTrace(label, payload as Record<string, unknown>) },
    },
  );
  // 2026-12-10 (owner: scrolling down to the data shrinks the picture first, pinned at the top, and only once it is as small as allowed does it scroll out of view from the top): how far the panels around the block are scrolled
  const [scrolledBy, setScrolledBy] = useState(0);
  useEffect(() => {
    const read = () => {
      let total = 0;
      let current = blockRef.current?.parentElement ?? null;
      while (current && current !== document.body) { total += current.scrollTop; current = current.parentElement; }
      setScrolledBy((previous) => (previous === total ? previous : total));
    };
    read();
    document.addEventListener('scroll', read, true);
    return () => document.removeEventListener('scroll', read, true);
  }, []);
  // The picture gives up 1px of height per 1px scrolled, down to its smallest width. The panel (picture + buttons) is moved down by the same amount, so it stays pinned at the top of the view, and the same amount is added under it,
  // so the table below still scrolls at the scroll's own speed and the block's total height never changes (no jump, no scroll clamping). Past the smallest size the shrinking stops and the panel scrolls away.
  const smallestWidth = Math.min(previewSize, MIN_PICTURE_WIDTH / zoom);
  const mostShrink = (previewSize - smallestWidth) / (fitImageShape ? aspect : 1);
  const shrinkBy = Math.max(0, Math.min(scrolledBy, mostShrink));
  // 2026-12-10 (owner: pinch to zoom the picture): the picture's size IS the top of the panel: 0 is full size, a negative top is a smaller picture, down to the smallest it gets. A pinch therefore does what a scroll does: spreading
  // the fingers scrolls the panel back toward 0 (the picture grows), pinching scrolls it up until the picture is at its smallest. The picture then follows from the top exactly as it does for a wheel or a finger scroll.
  const pinchState = useRef({ shrinkBy: 0, scrolledBy: 0, mostShrink: 0, fullHeight: 1 });
  pinchState.current = { shrinkBy, scrolledBy, mostShrink, fullHeight: previewSize / (fitImageShape ? aspect : 1) };
  const panelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return undefined;
    // the picture's height now is full - shrink; a pinch by `scale` makes it height * scale, so the new top is -(full - height * scale)
    const setScale = (startShrink: number, scale: number) => {
      const { scrolledBy: scrolled, mostShrink: most, fullHeight } = pinchState.current;
      const nextShrink = Math.max(0, Math.min(most, fullHeight - (fullHeight - startShrink) * scale));
      // scroll the panel that scrolls (the nearest one with room to move) by the difference; the browser keeps it inside its own range
      let scroller: HTMLElement | null = el.parentElement;
      while (scroller && scroller !== document.body && !(scroller.scrollHeight > scroller.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
      if (scroller && scroller !== document.body) scroller.scrollTop += nextShrink - scrolled;
    };
    let startDistance = 0;
    let startShrink = 0;
    const distance = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = (e: TouchEvent) => { if (e.touches.length === 2) { startDistance = distance(e.touches); startShrink = pinchState.current.shrinkBy; } };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !startDistance) return;
      if (e.cancelable) e.preventDefault();
      setScale(startShrink, distance(e.touches) / startDistance);
    };
    const onEnd = () => { startDistance = 0; };
    // a trackpad's pinch arrives as ctrl + wheel
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      if (e.cancelable) e.preventDefault();
      const step = Math.max(-50, Math.min(50, e.deltaY));
      setScale(pinchState.current.shrinkBy, Math.exp(-step / 200));
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onEnd, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, []);
  const shownWidth = Math.round(previewSize - shrinkBy * (fitImageShape ? aspect : 1));
  // 2026-12-10 (owner: changing the window's size must not move the scroll position): nothing here resets the scroll; the shrink above is derived from it, so a resize keeps the same top and the same picture size.
  return (
    <div id={id} ref={blockRef} style={accountScreenStyle.imageBlock(last)}>
      {/* 2026-11-24 (owner): the white panel holds the picture AND its two buttons (Select Preview Image / Account Meta), the buttons below the picture */}
      <div ref={panelRef} style={mergeStyles(avatarControlsStyle.detailPanel, detailImagePanelStyle.panel, pinchZoomStyle, shrinkBy > 0 ? { transform: `translateY(${shrinkBy}px)`, marginBottom: shrinkBy } : undefined)}>
      <AvatarPicture
        boxStyle={detailImagePanelStyle.picture(imageBuffer, shownWidth)}
        hasImage={!!logoPreviewSrc}
        src={previewSrc}
        alt={previewAlt}
        onLoad={fitImageShape ? (event) => { const { naturalWidth, naturalHeight } = event.currentTarget; if (naturalWidth && naturalHeight) { setImageAspect(naturalWidth / naturalHeight); setCrop(imageContentBox(event.currentTarget)); } } : undefined}
        crop={fitImageShape ? crop : undefined}
        cropAspect={aspect}
      />
      <div style={detailImagePanelStyle.controls}>
      <AvatarControls
        connected={connected}
        viewOnly={viewOnly}
        isEditMode={isEditMode}
        inputLocked={inputLocked}
        previewButtonLabel={previewButtonLabel}
        loadingInputMessage={loadingInputMessage}
        isLoading={isLoading}
        logoFileInputRef={logoFileInputRef}
        onFileChange={onFileChange}
        acceptedInput="image/*"
        hideUpload={hideUpload}
        toggleLabel={toggleLabel}
        actionButton={actionButton}
        compactButton={compactButton}
        compactStyle={compactStyle}
        toggleOn={toggleOn}
        onToggle={onToggle}
        controlRef={controlsRef}
      />
      </div>
      </div>
    </div>
  );
}
