// File: AnonymousAvatar.tsx
// 2026-10-03, on request ("if there is no agent, the avatar should be
// Anonymous.png ... this should be global for all accountSelectDropDowns") —
// the one placeholder every account-style dropdown (Account/Agent/Recipient
// pills, the wallet account header) shows when there is no account avatar to
// show. Before, each decided on its own: a blank dark circle when nothing was
// selected, or QuestionRed.png (the "missing logo" glyph) for a cleared
// selection.
//
// The default is an absolute path, not an import, so this package stays free of
// any app's asset pipeline: the web app serves it from public/, and the
// extension ships the same file at assets/miscellaneous/Anonymous.png (listed in
// its manifest's web_accessible_resources) so the same path resolves there too.
// A host with a different layout can override it per component via
// `anonymousIconSrc`.
//
// Inline styles only (no Tailwind), same reasoning as every other component in
// this package.

'use client';

import { type CSSProperties } from 'react';
import { panelBoxStyle } from '@sponsorcoin/spcoin-common/styles';
import { ANONYMOUS_ACCOUNT_AVATAR_URL } from '@sponsorcoin/spcoin-feeds/accounts';
import { LoadableImage } from '@sponsorcoin/spcoin-panels';

// Single source of truth: spcoin-feeds' ANONYMOUS_ACCOUNT_AVATAR_URL.
export const ANONYMOUS_ACCOUNT_ICON_SRC = ANONYMOUS_ACCOUNT_AVATAR_URL;

export interface AnonymousAvatarProps {
  src?: string;
  alt?: string;
}

/** 2026-12-17 (owner: a missing avatar is Anonymous.png, never a broken-image box): an account picture that shows the standard Anonymous picture when its own address fails to load (a 404, an offline server). */
export function AccountPicture({ src, alt = '', style, fallbackSrc = ANONYMOUS_ACCOUNT_ICON_SRC }: { src: string; alt?: string; style?: CSSProperties; /** What shows when src fails: Anonymous for an account, the missing-picture symbol for a network or token. */ fallbackSrc?: string }) {
  // 2026-12-24 (owner: rows spin after login; dump: the wallet list drew a plain <img> of the ORIGINAL avatar.png, which the preload never loads, and none of the picture logic ran): the shared picture component at the SMALL size, the file the preload warms; a failed picture shows the fallback.
  return <LoadableImage src={src} size="SM" alt={alt} style={style} fallbackSrc={fallbackSrc} />;
}

export default function AnonymousAvatar({
  src = ANONYMOUS_ACCOUNT_ICON_SRC,
  alt = 'No account selected',
}: AnonymousAvatarProps) {
  return <LoadableImage src={src} alt={alt} style={panelBoxStyle.fitImage} />;
}
