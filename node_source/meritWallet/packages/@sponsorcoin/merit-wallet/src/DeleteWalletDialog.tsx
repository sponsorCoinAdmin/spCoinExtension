// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/DeleteWalletDialog.tsx
//
// 2026-10-08 -- the confirmation popup for deleting the wallet from this device: it asks for the wallet password and deletes only when the host says
// the password is right. Host-independent: the host supplies confirmDelete(password), which throws a readable message for a wrong password.
//
// 2026-10-22 (owner request): the submit button itself carries the whole state (see dialogStyle.deleteConfirmButton's own doc comment) -- blue
// "Password Required" while empty, still blue with the host's confirmLabel once something is typed (nothing here can know the password is RIGHT
// before the server says so, so typing alone never turns it green), a quick double red/blue flash on a wrong password then solid red with the
// server's own message for a few seconds before it reverts on its own, and green only once the server actually confirms the password and the
// delete succeeds. A wrong password is kept, not cleared (the same rule the login screen follows), so a typo can be fixed instead of retyped. An
// eye icon toggles the field between masked and plain text.
'use client';

import { dialogStyle, popupStyle, mergeStyle, tableDataScaleZoomStyle } from '@sponsorcoin/spcoin-common/styles';
import { useMessagePanelsScale, usePinchMessagePanels } from '@sponsorcoin/spcoin-panels';
import { Eye, EyeOff } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import DialogPortal from './DialogPortal';

const FLASH_STEP_MS = 150;
const FLASH_STEPS = 4; // two full red/green cycles
const ERROR_SHOWN_MS = 5000; // how long the solid red state stays, after the flash settles

/**
 * 2026-10-11 (docs/design/accountAuthDesign.txt 14.3, item V5): `warning` carries the host's wording for what is lost (the default says the wallet is removed from this device); `title` and `confirmLabel` keep a
 * host's own words (the web's development keystore says "Remove Account"); `footnote` is optional small print under the buttons.
 */
export default function DeleteWalletDialog({ confirmDelete, onClose, warning, title = 'Delete wallet', confirmLabel = 'Delete wallet', footnote }: { confirmDelete(password: string): Promise<void>; onClose(): void; warning?: React.ReactNode; title?: string; confirmLabel?: string; footnote?: string }) {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [errorNonce, setErrorNonce] = useState(0);
  const [flashOn, setFlashOn] = useState(false);
  const [errorSettled, setErrorSettled] = useState(false);
  const [busy, setBusy] = useState(false);
  // only the server knows whether the password is right: green appears here, and only here, once confirmDelete actually resolves.
  const [success, setSuccess] = useState(false);
  // 2026-12-28 (owner): follows the Message Panels slider, pinch and Ctrl+scroll like the Config pages, and scrolls when it is taller than the view
  const scale = useMessagePanelsScale();
  const pinch = usePinchMessagePanels();

  // one failed submit runs the flash, then the solid error, then clears itself -- a SECOND failure (even with the identical message) must restart the
  // whole sequence, which is why this keys off a nonce rather than the error text (two equal strings would not re-trigger a dependent effect).
  useEffect(() => {
    if (errorNonce === 0) return;
    setErrorSettled(false);
    setFlashOn(true);
    let step = 1;
    const flashTimer = setInterval(() => {
      step += 1;
      setFlashOn((v) => !v);
      if (step >= FLASH_STEPS) {
        clearInterval(flashTimer);
        setErrorSettled(true);
      }
    }, FLASH_STEP_MS);
    const revertTimer = setTimeout(() => {
      setError('');
      setErrorSettled(false);
    }, FLASH_STEPS * FLASH_STEP_MS + ERROR_SHOWN_MS);
    return () => {
      clearInterval(flashTimer);
      clearTimeout(revertTimer);
    };
  }, [errorNonce]);

  const variant: 'empty' | 'typed' | 'flash' | 'error' | 'success' = success ? 'success' : error ? (errorSettled ? 'error' : 'flash') : password ? 'typed' : 'empty';
  const label = success ? 'Deleted' : busy ? 'Deleting…' : error ? error : password ? confirmLabel : 'Password Required';

  return (
    <DialogPortal>
    <div
      id="DELETE_WALLET_DIALOG"
      role="dialog"
      aria-modal="true"
      ref={pinch.ref}
      style={mergeStyle(mergeStyle(dialogStyle.backdrop, dialogStyle.scrollBackdrop), pinch.style)}
    >
      <form
        style={mergeStyle(mergeStyle(popupStyle.card, dialogStyle.scrollCard), tableDataScaleZoomStyle(scale))}
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          confirmDelete(password)
            .then(() => setSuccess(true))
            .catch((err: unknown) => {
              setError(err instanceof Error ? err.message : 'The wallet could not be deleted.');
              setErrorNonce((n) => n + 1);
            })
            .finally(() => setBusy(false));
        }}
      >
        <p style={popupStyle.title}>{title}</p>
        <p style={dialogStyle.warning}>
          {warning ?? 'This deletes the wallet and all its accounts from this device. You can only get them back with your Secret Recovery Phrase (imported accounts need their private keys).'}
        </p>
        <div style={dialogStyle.inputWrap}>
          <input
            type={visible ? 'text' : 'password'}
            autoFocus
            autoComplete="current-password"
            placeholder="Enter your password to confirm"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={dialogStyle.input}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            title={visible ? 'Hide password' : 'Show password'}
            style={dialogStyle.eyeButton}
          >
            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <button type="submit" disabled={busy || !password} style={dialogStyle.deleteConfirmButton(variant, flashOn, busy)}>
          {label}
        </button>
        <button type="button" onClick={onClose} style={popupStyle.cancelButton}>
          Cancel
        </button>
        {footnote && <p style={dialogStyle.footnote}>{footnote}</p>}
      </form>
    </div>
    </DialogPortal>
  );
}
