import { type CSSProperties } from 'react';
export declare const ANONYMOUS_ACCOUNT_ICON_SRC: string;
export interface AnonymousAvatarProps {
    src?: string;
    alt?: string;
}
/** 2026-12-17 (owner: a missing avatar is Anonymous.png, never a broken-image box): an account picture that shows the standard Anonymous picture when its own address fails to load (a 404, an offline server). */
export declare function AccountPicture({ src, alt, style, fallbackSrc }: {
    src: string;
    alt?: string;
    style?: CSSProperties; /** What shows when src fails: Anonymous for an account, the missing-picture symbol for a network or token. */
    fallbackSrc?: string;
}): import("react").JSX.Element;
export default function AnonymousAvatar({ src, alt, }: AnonymousAvatarProps): import("react").JSX.Element;
