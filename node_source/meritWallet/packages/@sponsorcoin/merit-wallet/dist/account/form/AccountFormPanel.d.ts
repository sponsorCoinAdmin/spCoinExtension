import React from 'react';
import type { ContactChange } from '../../ContactDialog';
import type { AccountFormData, AccountFormErrors, AccountFormField, ContactKind } from './formTypes';
interface Props {
    idPrefix?: string;
    formHeading?: string;
    topRowContent?: React.ReactNode;
    connected: boolean;
    publicKey: string;
    publicKeyLocked?: boolean;
    /** The host's role chips (RoleTableComponent in the web app), shown on the right of the "Value" header. */
    roleTable?: React.ReactNode;
    /** The host's Private Key row (the web app's reveal / one-time-key row), rendered as table cells; it is given the zebra and cell classes of this table. Optional: the extension shows none. */
    privateKeyRow?: (row: {
        zebra: 'a' | 'b';
    }) => React.ReactNode;
    /** The host's Connect button, shown instead of the Save / Revert buttons while not connected. */
    connectButton?: React.ReactNode;
    /** Anything the host needs after the table (the web app's password modal for the private key). */
    footer?: React.ReactNode;
    /** 2026-11-09 (owner: no unnecessary wrappers): no box of its own: the heading (if any), the table and the footer are returned as they are, to be placed in the base layout's table block. The table is one element, a flex item of that block. */
    bare?: boolean;
    formData: AccountFormData;
    errors: AccountFormErrors;
    descriptionTextareaRef: React.RefObject<HTMLTextAreaElement>;
    inputLocked: boolean;
    isLoading: boolean;
    loadingInputMessage: string;
    isSaving: boolean;
    isEditMode: boolean;
    submitLabel: string;
    hasUnsavedChanges: boolean;
    canCreateMissingAccount: boolean;
    disableSubmit: boolean;
    disableRevert: boolean;
    isRevertNoop: boolean;
    errorValueDisplay?: boolean;
    onPublicKeyChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    onPublicKeyBlur: () => void | Promise<void>;
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    onFieldBlur: (field: AccountFormField) => void;
    onRevert: () => void;
    /** The Save / Edit button is drawn elsewhere (the account detail screen puts it in the picture's button row). */
    hideSaveButton?: boolean;
    /** 2026-12-08 (owner): rows drawn at the top of the table, above the grey Field Name / Value header (the account screen's "Display Account Meta Data" title and role boxes). */
    aboveHeader?: React.ReactNode;
    /** 2026-12-10 (owner, step 1): two plain text rows at the end of the table, under the Description row (not actionable): `first` is one row of two cells, `second` one row spanning both columns. The buttons stay below. */
    noteRows?: {
        first: [string, string];
        second?: string;
        removeDisabled?: boolean;
        removeRow?: React.ReactNode;
    };
    /** 2026-12-19 (owner): the Update / Revert row of the note rows is not drawn while nothing in the table has changed. */
    hideActionRow?: boolean;
    /** 2026-12-08 (owner): hide the Field Name / Value header and the field rows (the rows stay mounted, only not shown); the account screen does so while none of its role boxes is checked. */
    hideFields?: boolean;
    /** 2026-12-10 (owner): the words of the grey header row ("Sponsor Field" | "Sponsor Value"); default Field Name | Value. */
    /** 2026-12-10 (owner): hide the Update / Revert row and the footer (the Sponsor group's buttons go with its table). */
    hideActions?: boolean;
    headLabels?: {
        name: string;
        value: string;
    };
    /** The role the table is about ("Sponsor"): the Email row reads "Email" (not "Email Address"). Omitted: "Email Address", "Website". */
    fieldPrefix?: string;
    /** 2026-12-10 (owner): the placeholders of the Email, Website and Description inputs when empty (default "Optional"). */
    optionalPlaceholders?: Partial<Record<'name' | 'symbol' | 'email' | 'phone' | 'website' | 'description', string>>;
    /** 2026-12-28 (owner): what the account has saved; a value that differs from it is drawn green. */
    baselineData?: Partial<Record<string, unknown>>;
    /** 2026-12-27 / 2026-12-28 (owner): the Email, Phone and Website rows show their value as its alias with a pencil that opens the row's popup; this takes what the popup confirmed. Omitted: the rows are plain text boxes. */
    onContactChange?: (kind: ContactKind, change: ContactChange) => void;
    /** The account is saved and editable: the Website popup opens the link, or saves. */
    savesFromPopup?: boolean;
    /** 2026-12-10 (owner): more table groups drawn under the Update / Revert row and the footer (the account screen's Recipient and Agent groups, each with its own button rows). */
    belowButtons?: React.ReactNode;
    /** 2026-12-09 (owner): draw the footer as the last row of the table (under Update Account / Revert Changes) instead of under it. */
    footerInTable?: boolean;
    /** 2026-12-10 (owner): a last row drawn in the table (the account screen's "Not Account Owner" notice). */
    lastRow?: React.ReactNode;
    /** The words of the second button. Default "Revert Changes"; the Add New Account screen says "Cancel". */
    revertLabel?: string;
}
export default function CreateAccountFormPanel({ idPrefix, formHeading, topRowContent, connected, publicKey, publicKeyLocked, roleTable, privateKeyRow, connectButton, footer, bare, formData, errors, descriptionTextareaRef, inputLocked, isLoading, loadingInputMessage, isSaving, isEditMode, submitLabel, hasUnsavedChanges, disableSubmit, disableRevert, isRevertNoop, errorValueDisplay, onPublicKeyChange, onPublicKeyBlur, onChange, onFieldBlur, onRevert, revertLabel, hideSaveButton, aboveHeader, noteRows, hideActionRow, hideFields, headLabels, fieldPrefix, hideActions, optionalPlaceholders, baselineData, onContactChange, savesFromPopup, belowButtons, footerInTable, lastRow, }: Props): React.JSX.Element;
export {};
