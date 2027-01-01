// File: node_source/client/@meritWallets/meritWeb/src/CloseConfirm.tsx
//
// 2026-11-27 (owner: "i see no popup?"): the question the wallet's X asks before it closes the window (see closeWindow.ts). The wallet's own dialog look; nothing is lost by closing, the message says so.
// 2026-11-27 (owner): red frame, a yellow centered title, and the card sits in the middle of the WALLET, not of a tall window: the wallet's content is top-justified (about 700px of it), so the card is centered in the top 700px of the window.
import type { CSSProperties } from 'react';
import { dialogStyle } from '@sponsorcoin/spcoin-common/styles';

// the shared styles come from a package with its own copy of the CSS types; the shapes are the same
const css = (style: unknown) => style as CSSProperties;

const WALLET_HEIGHT = 700;

export default function CloseConfirm({ onConfirm, onCancel }: { onConfirm(): void; onCancel(): void }) {
  return (
    <div role="dialog" aria-modal="true" style={{ ...css(dialogStyle.backdrop), alignItems: 'flex-start', justifyContent: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: `min(100%, ${WALLET_HEIGHT}px)` }}>
        <div style={{ ...css(dialogStyle.formCard), border: '2px solid #ef4444' }}>
          <p style={{ ...css(dialogStyle.title), color: '#FFD700', textAlign: 'center' }}>Close Merit Wallet?</p>
          <p style={css(dialogStyle.message)}>Your wallet stays on this device, encrypted with your password.</p>
          <button type="button" autoFocus onClick={onConfirm} style={css(dialogStyle.primaryButton(false))}>
            Close
          </button>
          <button type="button" onClick={onCancel} style={css(dialogStyle.cancelButton)}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
