import React from 'react';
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
export default function AvatarPicture({ boxStyle, hasImage, src, alt, onLoad, onFailed, crop, cropAspect }: AvatarPictureProps): React.JSX.Element;
