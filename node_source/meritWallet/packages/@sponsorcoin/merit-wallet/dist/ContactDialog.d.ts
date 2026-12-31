import React from 'react';
import type { ContactKind } from './account/form/formTypes';
export interface ContactChange {
    alias: string;
    value: string;
    visibility?: string;
}
export default function ContactDialog({ kind, alias, value, visibility, preset, saved, onConfirm, heading, onOpen, onCreate, onSave, onClose, saving, typeName, account }: {
    account?: string; /** the account is being saved with this popup's change */
    saving?: boolean; /** website: the kind of account, named on the two URL buttons (Sponsor, Recipient, Agent) */
    typeName?: string; /** on a saved account: what it holds now. The button then reads Save, and saves the account once something differs */
    saved?: {
        alias: string;
        value: string;
        visibility?: string;
    }; /** the popup's title, when the row's own is not enough */
    heading?: string; /** website: the host's page builder for this account; absent where there is none */
    onCreate?(): void; /** website: follow the link as typed */
    onOpen?(value: string): void;
    onSave?(change: ContactChange): void;
    kind: ContactKind;
    alias: string;
    value: string;
    visibility?: string; /** the standard alias and link of the row (the Recipient's website): offers the "Set default" check box */
    preset?: {
        alias: string;
        value: string;
    };
    onConfirm(change: ContactChange): void;
    onClose(): void;
}): React.JSX.Element | null;
