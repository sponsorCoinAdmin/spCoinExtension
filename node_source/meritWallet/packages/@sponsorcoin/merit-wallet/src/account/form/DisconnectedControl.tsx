// File: src/account/form/DisconnectedControl.tsx
// 2026-10-09 (row 18) -- the disabled control the account editor shows while not connected; moved from the web app.
'use client';

import { avatarControlsStyle } from '@sponsorcoin/spcoin-common/styles';

interface Props {
  message: string;
}

export default function DisconnectedControl({ message }: Props) {
  return (
    <button
      type="button"
      disabled
      aria-disabled="true"
      style={avatarControlsStyle.disconnected}
    >
      <span style={avatarControlsStyle.disconnectedMessage}>{message}</span>
    </button>
  );
}
