import type { AccountFormData, AccountMode, AccountRoleView } from './formTypes';
interface Params {
    connected: boolean;
    publicKey: string;
    accountExists: boolean;
    formData: AccountFormData;
    baselineData: AccountFormData;
    logoFile: File | null;
    /** The group shown (default: the Sponsor group, the account's own record). */
    role?: AccountRoleView;
    /** The shown Recipient / Agent group has a registry record. */
    roleExists?: boolean;
    /** The shown Recipient / Agent group's fields differ from its record. */
    roleChanged?: boolean;
    /** Why the shown Recipient / Agent group cannot be saved yet (a missing mandatory field, or the account itself is not saved), or undefined when it can. */
    roleBlockedReason?: string;
    isLoadingAccount: boolean;
    isSaving: boolean;
}
export declare function useAccountFormDerivedState({ connected, publicKey, accountExists, formData, baselineData, logoFile, role, roleExists, roleChanged, roleBlockedReason, isLoadingAccount, isSaving, }: Params): {
    publicKeyTrimmed: string;
    hasDataChanges: boolean;
    hasUnsavedChanges: boolean;
    accountMode: AccountMode;
    submitLabel: string;
    isRevertNoop: boolean;
    pageTitle: string;
    isLoading: boolean;
    isEditMode: boolean;
    isActive: boolean;
    canCreateMissingAccount: boolean;
    disableSubmit: boolean;
    disableRevert: boolean;
    submitBlockedReason: string | undefined;
};
export {};
