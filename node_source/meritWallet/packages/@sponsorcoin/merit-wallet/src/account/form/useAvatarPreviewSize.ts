// File: src/account/form/useAvatarPreviewSize.ts
//
// 2026-11-09 (owner: one base, no duplicated sizing): the size of an avatar / logo preview, written once. It was inside AccountAvatarPanel; the detail screens' own image block (account/DetailImageBlock.tsx) and the avatar panel
// (the web's Edit / Create Account pages) both use it, so the rules for how large the image may be live in this one place:
//   - the room is the screen's (or the most a content-sized frame may grow to), never what the boxes around the image happen to measure now, so hiding the table does not shrink the image;
//   - the controls (the button row) keep their height; the image gives way;
//   - a box that follows the image's shape (aspect) is (width - left - right) / aspect + top + bottom high.
// The caller gives the elements it measures (the section the image sits in, the element whose width is the room across, the controls, an optional heading and selected row) and gets the preview's width back.
'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { watchRootZoom } from '../../platform/panelScroll';

export interface AvatarSizingElements {
  sectionRef: RefObject<HTMLElement | null>;
  previewStageRef: RefObject<HTMLElement | null>;
  controlsRef: RefObject<HTMLElement | null>;
  headingRef: RefObject<HTMLElement | null>;
  selectedRowRef: RefObject<HTMLElement | null>;
}

export interface AvatarSizingOptions {
  lockSectionHeight: boolean;
  maxPreviewSize: number;
  minPreviewSize: number;
  overflowMinPreviewSize?: number;
  /** The two minimums are SCREEN px (what the person sees), not the wallet's own zoomed px: they are divided by the zoom the section sits under. Omitted: the wallet's own px, as before. */
  minInScreenPx?: boolean;
  previewHeightBuffer: number;
  previewControlGapBuffer?: number;
  previewSizeBuffer: number;
  sectionBottomBuffer: number;
  sizingBoundarySelector?: string;
  traceSizingLabel?: string;
  hasSelectedRow: boolean;
  resizeSignal?: unknown;
  /** The image's width divided by its height when the box follows the image's shape (fitImageShape), else 1. */
  aspect: number;
  fitImageShape: boolean;
  imageBuffer?: { t?: number; b?: number; r?: number; l?: number };
  trace?: { enabled(): boolean; append(label: string, payload: unknown): void };
}

export function useAvatarPreviewSize(
  { sectionRef, previewStageRef, controlsRef, headingRef, selectedRowRef }: AvatarSizingElements,
  {
    lockSectionHeight,
    maxPreviewSize,
    minPreviewSize,
    overflowMinPreviewSize,
    minInScreenPx,
    previewHeightBuffer,
    previewControlGapBuffer,
    previewSizeBuffer,
    sectionBottomBuffer,
    sizingBoundarySelector,
    traceSizingLabel,
    hasSelectedRow,
    resizeSignal,
    aspect,
    fitImageShape,
    imageBuffer,
    trace,
  }: AvatarSizingOptions,
): { previewSize: number; sectionHeight: number | null; zoom: number } {
  const [previewSize, setPreviewSize] = useState(560);
  const [sectionHeight, setSectionHeight] = useState<number | null>(null);
  const [zoomSeen, setZoomSeen] = useState(1);
  const lastSizingTraceRef = useRef('');
  const lastRoomLineRef = useRef('');
  const previewSizeRef = useRef(previewSize);

  useEffect(() => {
    previewSizeRef.current = previewSize;
  }, [previewSize]);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = previewStageRef.current;
    const controls = controlsRef.current;
    if (!section || !stage || !controls || typeof ResizeObserver === 'undefined') return;

    let animationFrame = 0;

    const getSizingAncestors = () => {
      const ancestors: {
        tag: string;
        id: string;
        dataPanel: string;
        className: string;
        overflowY: string;
        rect: { top: number; bottom: number; height: number };
        clientHeight: number;
        scrollHeight: number;
        /** The ancestor's own max-height in px (a box that grows with its content up to this), or null when it has none. */
        maxHeight: number | null;
        clips: boolean;
        /** How far this box itself is scrolled, in its own px. */
        scrollTop: number;
        el: HTMLElement;
        /** The room this box may reach in SCREEN px: its max-height under its own CSS zoom, less than its parent's height. */
        maxScreenHeight: number | null;
      }[] = [];
      let current = section.parentElement;

      while (current && current !== document.body && ancestors.length < 24) {
        const styles = window.getComputedStyle(current);
        const rect = current.getBoundingClientRect();
        const overflowY = styles.overflowY;
        const overflow = styles.overflow;
        const clips = ['auto', 'scroll', 'hidden', 'clip'].includes(overflowY) ||
          ['auto', 'scroll', 'hidden', 'clip'].includes(overflow);

        ancestors.push({
          tag: current.tagName.toLowerCase(),
          id: current.id,
          dataPanel: current.getAttribute('data-panel') ?? '',
          className: String(current.getAttribute('class') ?? '').slice(0, 120),
          overflowY,
          rect: {
            top: Math.round(rect.top),
            bottom: Math.round(rect.bottom),
            height: Math.round(rect.height),
          },
          clientHeight: current.clientHeight,
          scrollHeight: current.scrollHeight,
          maxHeight: Number.isFinite(parseFloat(styles.maxHeight)) ? parseFloat(styles.maxHeight) : null,
          clips,
          scrollTop: (current as HTMLElement).scrollTop,
          el: current as HTMLElement,
          maxScreenHeight: (() => {
            const max = Number.isFinite(parseFloat(styles.maxHeight)) ? parseFloat(styles.maxHeight) : null;
            if (max === null) return null;
            // 2026-12-21 (owner: a small quick flash of rescaling; dump: the picture flipped 238 <-> 239 every frame, the frame's room 415 <-> 416): the box's zoom is read from its WIDTH, which does not change as the content does. From its HEIGHT (a fractional rect over a whole-number offsetHeight) it
            // moved by a rounding step each time the picture changed by 1px, which moved the room by 1px, which changed the picture: a loop that never settled.
            const ownWidth = (current as HTMLElement).offsetWidth;
            const zoomOfBox = ownWidth > 0 && rect.width > 0 ? rect.width / ownWidth : 1;
            const parentHeight = current.parentElement?.getBoundingClientRect().height ?? Infinity;
            // 2026-12-21 (owner, Test page ladybug dump: with the table closed the picture shrank a few px every frame, 151 -> 130, while the same window with the table open gave 283): a parent that is only as tall as this box (it shrink-wraps its content, as the Test page's wrapper does)
            // says nothing about how far the box may grow, and using its height made the room follow the content down. Such a parent no longer limits the box; a parent clearly taller than the box still does.
            const parentHugs = parentHeight <= rect.height + 2;
            return parentHugs ? max * zoomOfBox : Math.min(max * zoomOfBox, parentHeight);
          })(),
        });

        current = current.parentElement;
      }

      return ancestors;
    };

    const updatePreviewSize = () => {
      const sectionRect = section.getBoundingClientRect();
      const parentRect = section.parentElement?.getBoundingClientRect();
      const boundary = sizingBoundarySelector
        ? section.closest(sizingBoundarySelector)
        : null;
      const boundaryRect = boundary?.getBoundingClientRect();
      let boundaryShift = 0;
      const sizingAncestors = getSizingAncestors();
      // 2026-12-10 (owner, from the ladybug trace: a scrolled panel made the picture GROW, 333 -> 549): the room is measured from where each box sits when the panels are NOT scrolled. Every box inside a scrolled panel is
      // shifted up by that scroll, which made its top negative and the room below it look larger. So each rect is moved back down by the scroll of the panels above it (scrollTop is in layout px; rects are screen px).
      const zoomNow = section.offsetWidth > 0 && sectionRect.width > 0 ? sectionRect.width / section.offsetWidth : 1;
      let scrolledAbove = 0;
      for (let i = sizingAncestors.length - 1; i >= 0; i -= 1) {
        const ancestor = sizingAncestors[i];
        ancestor.rect.top += scrolledAbove;
        ancestor.rect.bottom += scrolledAbove;
        if (ancestor.el === boundary) boundaryShift = scrolledAbove;
        scrolledAbove += ancestor.scrollTop * zoomNow;
      }
      const sectionTop = sectionRect.top + scrolledAbove;
      const viewportBottom = window.innerHeight;
      // 2026-11-09 (owner: hiding Account Meta shrank the image; it must always be as large as the screen allows): with the section height not locked, the boxes around the image size themselves to their
      // content, so their current bottoms shrink when the content does and would shrink the image again. The room is then the screen's, or the most such a box may grow to (its max-height).
      // The frame (the outermost ancestor with a max-height) is where the boxes inside stop growing; each clipping box inside it then ends the same distance above the frame's bottom (its padding, border) as it does now,
      // so its bottom when the frame is at its maximum is the frame's maximum bottom minus that distance. A clipping box OUTSIDE the frame (the page's own scroller) is sized by the page, not by the frame's content, so its bottom is used as it is.
      const frameIndex = lockSectionHeight ? -1 : sizingAncestors.map((ancestor) => ancestor.maxHeight !== null).lastIndexOf(true);
      const contentSized = frameIndex >= 0;
      const frame = contentSized ? sizingAncestors[frameIndex] : undefined;
      // 2026-12-10 (owner: the window grows until its bottom meets the bottom of its parent, or the picture reaches its largest size): the room is the frame's LARGEST height in screen px (its max-height under its zoom, never more
      // than its parent), not its top plus the unzoomed max-height, and not the screen's edge: a frame centred in its parent moves up as it grows, so where it sits now says nothing about where it will end.
      const frameMaxBottom = frame ? frame.rect.top + (frame.maxScreenHeight ?? (frame.maxHeight as number)) : 0;
      const clipBottom = Math.floor(
        Math.min(
          contentSized ? Infinity : viewportBottom,
          ...sizingAncestors
            .filter((ancestor) => ancestor.clips)
            .map((ancestor) => (frame && sizingAncestors.indexOf(ancestor) <= frameIndex ? frameMaxBottom - (frame.rect.bottom - ancestor.rect.bottom) : ancestor.rect.bottom)),
        ),
      );
      const rect = stage.getBoundingClientRect();
      const controlsRect = controls.getBoundingClientRect();
      const headingHeight = headingRef.current?.getBoundingClientRect().height ?? 0;
      const selectedRowHeight = selectedRowRef.current?.getBoundingClientRect().height ?? 0;
      const boundaryTop = (boundaryRect?.top ?? 0) + boundaryShift;
      const measuredBoundaryBottom = boundaryRect ? boundaryRect.bottom + boundaryShift : parentRect?.bottom ?? sectionRect.bottom;
      const sizingBottom = contentSized ? clipBottom : Math.min(measuredBoundaryBottom, clipBottom);
      // Cap boundary height to the visible clipped region to prevent a resize loop
      // where lockSectionHeight expands the section → boundary grows → repeat.
      const visibleBoundaryHeight = boundary && boundaryRect
        ? contentSized ? sizingBottom - boundaryTop : Math.min(boundary.clientHeight, sizingBottom - boundaryTop)
        : 0;
      const availableSectionHeight = Math.floor(
        Math.max(
          0,
          boundary
            ? visibleBoundaryHeight - headingHeight - selectedRowHeight - sectionBottomBuffer
            : sizingBottom - sectionTop - sectionBottomBuffer,
        ),
      );
      if (lockSectionHeight && availableSectionHeight > 0) {
        setSectionHeight((current) =>
          current === availableSectionHeight ? current : availableSectionHeight,
        );
      }
      // 2026-12-08: the wallet frame scales itself with CSS zoom (display size / browser-zoom compensation). Measured rects are then in screen pixels while the size we return is applied in the element's own (zoomed) CSS pixels,
      // so every measurement is divided by the zoom the section sits under (its screen width over its own layout width); 1 when nothing is zoomed.
      const ownWidth = (section as HTMLElement).offsetWidth;
      const zoom = ownWidth > 0 && sectionRect.width > 0 ? sectionRect.width / ownWidth : 1;
      const availableWidth = Math.min(rect.width / zoom, maxPreviewSize) - previewSizeBuffer;
      const availableHeight =
        ((availableSectionHeight > 0 ? availableSectionHeight : sectionRect.height) -
        headingHeight -
        selectedRowHeight -
        controlsRect.height) / zoom -
        (previewControlGapBuffer ?? (hasSelectedRow ? 0 : 16)) -
        previewHeightBuffer;
      const minOwn = minInScreenPx ? minPreviewSize / zoom : minPreviewSize;
      const overflowMinOwn = typeof overflowMinPreviewSize === 'number' ? (minInScreenPx ? overflowMinPreviewSize / zoom : overflowMinPreviewSize) : undefined;
      const effectiveMinPreviewSize =
        typeof overflowMinOwn === 'number' && availableHeight < minOwn
          ? overflowMinOwn
          : minOwn;
      setZoomSeen((current) => (Math.abs(current - zoom) < 0.001 ? current : zoom));
      // a box that follows the image's shape is (width - left - right) / aspect + top + bottom high, so the width the height allows is (height - top - bottom) * aspect + left + right
      const fitWidthFromHeight = fitImageShape ? (availableHeight - (imageBuffer?.t ?? 0) - (imageBuffer?.b ?? 0)) * aspect + (imageBuffer?.l ?? 0) + (imageBuffer?.r ?? 0) : availableHeight;
      const boundedSize = Math.min(availableWidth, fitWidthFromHeight, maxPreviewSize);
      const nextSize = Math.floor(Math.max(effectiveMinPreviewSize, boundedSize));
      if (traceSizingLabel && trace?.enabled()) {
        const tracePayload = {
          section: {
            width: Math.round(sectionRect.width),
            height: Math.round(sectionRect.height),
            top: Math.round(sectionTop),
            scrolledBy: Math.round(scrolledAbove),
            bottom: Math.round(sectionRect.bottom),
          },
          parent: parentRect
            ? {
                width: Math.round(parentRect.width),
                height: Math.round(parentRect.height),
                bottom: Math.round(parentRect.bottom),
              }
            : null,
          boundary: boundaryRect
            ? {
                selector: sizingBoundarySelector,
                width: Math.round(boundaryRect.width),
                height: Math.round(boundaryRect.height),
                top: Math.round(boundaryRect.top),
                bottom: Math.round(boundaryRect.bottom),
              }
            : null,
          viewport: {
            innerHeight: window.innerHeight,
            clipBottom,
            measuredBoundaryBottom: Math.round(measuredBoundaryBottom),
            sizingBottom,
            sizingBottomSource: measuredBoundaryBottom <= clipBottom ? 'boundary' : 'clip',
          },
          ancestors: sizingAncestors.map(({ el: _el, ...rest }) => rest),
          stage: {
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          },
          measured: {
            headingHeight: Math.round(headingHeight),
            selectedRowHeight: Math.round(selectedRowHeight),
            controlsHeight: Math.round(controlsRect.height),
          },
          buffers: {
            previewSizeBuffer,
            previewHeightBuffer,
            previewControlGapBuffer: previewControlGapBuffer ?? (hasSelectedRow ? 0 : 16),
            sectionBottomBuffer,
          },
          available: {
            sectionHeight: Math.round(availableSectionHeight),
            width: Math.round(availableWidth),
            height: Math.round(availableHeight),
          },
          limits: {
            minPreviewSize,
            overflowMinPreviewSize,
            effectiveMinPreviewSize,
            maxPreviewSize,
          },
          result: {
            boundedSize: Math.round(boundedSize),
            nextSize,
            previousSize: previewSizeRef.current,
            lockSectionHeight,
          },
        };
        const traceKey = JSON.stringify(tracePayload);
        if (lastSizingTraceRef.current !== traceKey) {
          lastSizingTraceRef.current = traceKey;
          trace?.append(`${traceSizingLabel}:avatarSizing`, tracePayload);
        }
      }
      // 2026-12-21: one SHORT line (the ladybug dump cuts a trace line at ~200 characters, which hid the room's numbers in the long line above): the frame and what limited the room
      if (traceSizingLabel && trace?.enabled()) {
        const frameParentH = frame?.el.parentElement ? Math.round(frame.el.parentElement.getBoundingClientRect().height) : -1;
        const roomLine = `fh=${Math.round(frame?.rect.height ?? -1)} fmax=${Math.round(frame?.maxScreenHeight ?? -1)} fph=${frameParentH} fmb=${Math.round(frameMaxBottom)} clip=${clipBottom} avH=${Math.round(availableHeight)} bnd=${Math.round(boundedSize)} n=${nextSize} prev=${previewSizeRef.current}`;
        if (lastRoomLineRef.current !== roomLine) {
          lastRoomLineRef.current = roomLine;
          trace.append(`${traceSizingLabel}:avatarRoom`, { room: roomLine });
        }
      }
      // 2026-12-21: a growth of 1px is not taken (a shrink always is, so the picture and its buttons still fit): measuring noise of one pixel can no longer flip the picture back and forth between two sizes.
      setPreviewSize((current) => (current === nextSize || (nextSize > current && nextSize - current <= 1) ? current : nextSize));
    };

    const scheduleUpdate = () => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(updatePreviewSize);
    };

    // docs/re-architect_WIP/meritMigration.txt row 37: re-measure when the layout says it changed (the ResizeObserver on the section, its ancestors and the stage, and transitionend), not on four guessed delays after it (60, 140, 260, 420 ms).
    const scheduleTransitionUpdates = scheduleUpdate;

    const getObservedLayoutElements = () => {
      const elements = new Set<Element>([section, stage, controls]);
      const boundary = sizingBoundarySelector
        ? section.closest(sizingBoundarySelector)
        : null;

      if (boundary) elements.add(boundary);
      if (section.parentElement) elements.add(section.parentElement);
      if (headingRef.current) elements.add(headingRef.current);
      if (selectedRowRef.current) elements.add(selectedRowRef.current);

      let current = section.parentElement;
      while (current && current !== document.body && elements.size < 24) {
        elements.add(current);
        current = current.parentElement;
      }

      return Array.from(elements);
    };

    const observedElements = getObservedLayoutElements();
    const observer = new ResizeObserver(scheduleTransitionUpdates);
    observedElements.forEach((element) => {
      observer.observe(element);
      element.addEventListener('transitionend', scheduleTransitionUpdates);
    });

    scheduleTransitionUpdates();
    window.addEventListener('resize', scheduleTransitionUpdates);
    // 2026-12-10 (owner: the picture kept its old size after the display size / page zoom changed): the root's CSS zoom changes every measurement in screen px but no element's own layout size, so no ResizeObserver
    // fires for it. The root's style attribute is watched, and the zoom change is measured again (and traced, so the ladybug shows why).
    const stopRootWatch = watchRootZoom((zoomNow) => { trace?.append(`${traceSizingLabel ?? 'avatarSizing'}:rootStyleChanged`, { zoom: zoomNow }); scheduleTransitionUpdates(); });
    window.visualViewport?.addEventListener('resize', scheduleTransitionUpdates);

    return () => {
      observer.disconnect();
      stopRootWatch();
      observedElements.forEach((element) => {
        element.removeEventListener('transitionend', scheduleTransitionUpdates);
      });
      window.removeEventListener('resize', scheduleTransitionUpdates);
      window.visualViewport?.removeEventListener('resize', scheduleTransitionUpdates);
      window.cancelAnimationFrame(animationFrame);
    };
  }, [
    lockSectionHeight,
    maxPreviewSize,
    minPreviewSize,
    overflowMinPreviewSize,
    minInScreenPx,
    previewHeightBuffer,
    previewControlGapBuffer,
    previewSizeBuffer,
    sectionBottomBuffer,
    sizingBoundarySelector,
    traceSizingLabel,
    hasSelectedRow,
    resizeSignal,
    aspect,
    fitImageShape,
    imageBuffer?.t,
    imageBuffer?.b,
    imageBuffer?.l,
    imageBuffer?.r,
  ]);

  return { previewSize, sectionHeight, zoom: zoomSeen };
}
