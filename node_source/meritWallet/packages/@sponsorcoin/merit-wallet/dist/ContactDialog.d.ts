import React from 'react';
import type { ContactKind } from './account/form/formTypes';
export interface ContactChange {
    alias: string;
    value: string;
    visibility?: string;
    target?: string;
}
export default function ContactDialog({ kind, alias, value, visibility, target, preset, onConfirm, onClose }: {
    kind: ContactKind;
    alias: string;
    value: string;
    visibility?: string;
    target?: string; /** the standard alias and link of the row (the Recipient's website): offers the "Set default" check box */
    preset?: {
        alias: string;
        value: string;
    };
    onConfirm(change: ContactChange): void;
    onClose(): void;
}): React.JSX.Element;
