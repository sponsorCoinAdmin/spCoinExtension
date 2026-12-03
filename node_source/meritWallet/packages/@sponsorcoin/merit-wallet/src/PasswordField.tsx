// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/PasswordField.tsx
//
// 2026-12-03 (owner: "all hidden fields need the display text eye icon"): ONE password box with the show / hide eye, used by every panel that asks for a password
// (create, import, restore, recover, change password, the unlock prompt, the vault password gate). Delete and the approval dialogs already had their own eye.
'use client';

import { dialogStyle, formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { Eye, EyeOff } from 'lucide-react';
import { useState, type CSSProperties, type KeyboardEventHandler } from 'react';

export interface PasswordFieldProps {
  placeholder: string;
  value: string;
  onChange(next: string): void;
  autoComplete: string;
  ariaLabel?: string;
  autoFocus?: boolean;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  /** The panel's own box style; room for the eye is added on the right. Default: the form kit input. */
  style?: CSSProperties;
}

export default function PasswordField({ placeholder, value, onChange, autoComplete, ariaLabel, autoFocus, onKeyDown, style }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const base = style ? { ...style, paddingRight: 36 } : formKitStyle.inputWithEye;
  return (
    <div style={dialogStyle.inputWrap as CSSProperties}>
      <input
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        aria-label={ariaLabel ?? placeholder}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        style={base}
      />
      <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Hide password' : 'Show password'} title={visible ? 'Hide password' : 'Show password'} style={dialogStyle.eyeButton as CSSProperties}>
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}
