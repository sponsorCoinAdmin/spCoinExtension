// File: src/account/form/AvatarPicture.tsx
//
// 2026-11-09 (owner: "the button row exists twice, can we merge this?"): the picture box of an avatar / logo, written once. The detail screens' image block (account/DetailImageBlock.tsx) and the avatar panel (the web's Edit / Create
// Account pages, AccountAvatarPanel.tsx) both draw it: a box of the given size and class with the picture in it, or the standard Anonymous.png (2026-11-12, owner: not the words "No logo found on server") when there is none.
'use client';

import React, { useState } from 'react';
import { avatarControlsStyle, avatarPictureCropStyle } from '@sponsorcoin/spcoin-common/styles';
import { ANONYMOUS_ACCOUNT_AVATAR_URL } from '@sponsorcoin/spcoin-feeds/accounts';
import type { ImageContentBox } from './imageContentBox';

export interface AvatarPictureProps {
  boxStyle: React.CSSProperties;
  /** Is there a picture to show? (the URL below may be an image-cache answer that is not there yet) */
  hasImage: boolean;
  src: string;
  alt: string;
  onLoad?: React.ReactEventHandler<HTMLImageElement>;
  /** 2026-12-21: told when the picture failed to load and Anonymous is drawn instead (the ladybug dump says so). */
  onFailed?: (src: string) => void;
  /** Show only this part of the picture (its visible pixels), filling the box. */
  crop?: ImageContentBox;
  /** width / height of the cropped part: the box takes this shape at whatever width it has, so the picture is never stretched. */
  cropAspect?: number;
}

export default function AvatarPicture({ boxStyle, hasImage, src, alt, onLoad, onFailed, crop, cropAspect }: AvatarPictureProps) {
  // 2026-12-17 (owner: a picture the server does not have must show Anonymous.png, not a broken-image box with its alt text): the address that failed to load is remembered, and that picture is drawn as Anonymous instead
  const [failedSrc, setFailedSrc] = useState<string | undefined>(undefined);
  const usable = hasImage && failedSrc !== src;
  return (
    <div style={cropAspect ? avatarPictureCropStyle.box({ ...avatarControlsStyle.previewBox, ...boxStyle }) : { ...avatarControlsStyle.previewBox, ...boxStyle }}>
      {(() => {
        const shownSrc = usable ? src : ANONYMOUS_ACCOUNT_AVATAR_URL;
        const shownAlt = usable ? alt : 'No picture';
        const onError = usable ? () => { setFailedSrc(src); onFailed?.(src); } : undefined;
        // 2026-11-24 (owner): the standard Anonymous picture is trimmed to its pixels exactly like a chosen one, so every logo box looks the same
        const shown = crop ?? (cropAspect ? { x0: 0, y0: 0, x1: 1, y1: 1 } : undefined);
        return shown
          ? <div style={avatarPictureCropStyle.viewport(cropAspect)}><img src={shownSrc} onLoad={onLoad} onError={onError} alt={shownAlt} style={avatarPictureCropStyle.image(shown)} /></div>
          : <img src={shownSrc} onLoad={onLoad} onError={onError} alt={shownAlt} style={avatarControlsStyle.previewImage} />;
      })()}
    </div>
  );
}
