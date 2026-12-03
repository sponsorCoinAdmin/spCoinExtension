import { type CSSProperties, type KeyboardEventHandler } from 'react';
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
export default function PasswordField({ placeholder, value, onChange, autoComplete, ariaLabel, autoFocus, onKeyDown, style }: PasswordFieldProps): import("react").JSX.Element;
