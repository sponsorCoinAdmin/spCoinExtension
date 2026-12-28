import { type AccountFormData, type AccountFormField, type AccountRoleView, type ContactKind, type RoleMetaData, type RoleMetaField, type RoleMetaRole } from './formTypes';
/** The part of saving an account that differs per host. */
export interface AccountFormHost {
    /** The account that signs a save for `target` (`active` = the connected account, if any): its address and a personal_sign function. Throw a readable Error when none is available. */
    signIn(target: string, active: string): Promise<{
        signerAddress: string;
        signMessage(message: string): Promise<string>;
    }>;
    /** May this signer save this target's record? Default: only when they are the same account. */
    canEdit?(signer: string, target: string): boolean;
    /** Names the signer in the "Connected account mismatch" message. */
    signerLabel?: string;
    /** Turns the picked image into the avatar to upload (resize / contain / size limits). */
    processLogo(file: File): Promise<File>;
    /** 2026-11-04 (owner decision: the image cache is the single source of truth): the account's avatar as the host's image cache holds it. When given, the form shows that, and again whenever the cache says an image changed; the record's own logo address is only the fallback. */
    resolveAvatar?(address: string): Promise<string | undefined>;
    /** The picked image was published: the host keeps it too (its own image cache), so the avatar shows from the device with no request. */
    onLogoSaved?(address: string, file: File): void;
    /**
     * 2026-11-04: called by the SAVE itself when it has succeeded, with what was saved (it used to be called from an effect of the details screen, which is unmounted while the approval page is up, so it never ran). `avatarChanged` is true when a new image was uploaded.
     */
    onSaved?(address: string, saved: AccountFormData, avatarChanged: boolean): void;
}
export interface UseAccountFormParams {
    connected: boolean;
    activeAddress?: string;
    targetAddress?: string;
    initialLogoURL?: string;
    /** A session exists without a connected wallet (the web app's Hardhat keystore on chain 31337); the loaded selection is then kept when no address is set. */
    sessionWithoutConnection?: boolean;
    /** 2026-12-19 (owner: the Agent / Recipient registry): the group the screen shows. The form saves THAT group: Sponsor = the account's own record, Recipient / Agent = their registry record. Default Sponsor. */
    role?: AccountRoleView;
    host: AccountFormHost;
}
export declare function useAccountForm({ connected, activeAddress, targetAddress, initialLogoURL, sessionWithoutConnection, role, host }: UseAccountFormParams): {
    baselineData: AccountFormData;
    shownRoleSaved: Record<string, string | undefined> | undefined;
    publicKeyTrimmed: string;
    hasDataChanges: boolean;
    hasUnsavedChanges: boolean;
    accountMode: import("./formTypes").AccountMode;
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
    publicKey: string;
    formData: {
        recipient: RoleMetaData;
        agent: RoleMetaData;
        name: string;
        symbol: string;
        email: string;
        website: string;
        phone: string;
        websiteAlias?: string;
        emailAlias?: string;
        emailVisibility?: string;
        phoneAlias?: string;
        phoneVisibility?: string;
        websiteTarget?: string;
        description: string;
    };
    errors: Partial<Record<AccountFormField | "publicKey", string>>;
    accountExists: boolean;
    roleExists: boolean;
    /** The shown Recipient / Agent group's registration has been read from the server. */
    roleLoaded: boolean;
    /** Both registries, for the radio buttons ("Register Recipient" while the account is not in the registry). */
    notRegisteredRoles: ("recipient" | "agent")[];
    handleUnregister: () => Promise<void>;
    roleBlockedReason: string | undefined;
    /** The shown Recipient / Agent group's own avatar address, when it has one. */
    roleLogoURL: string | undefined;
    /** 2026-12-28 (owner): a Recipient / Agent needs its own image: one saved for it, or one just picked. */
    roleHasImage: boolean;
    isLoadingAccount: boolean;
    isSaving: boolean;
    logoFileInputRef: import("react").RefObject<HTMLInputElement>;
    descriptionTextareaRef: import("react").MutableRefObject<HTMLTextAreaElement | null>;
    serverLogoURL: string;
    setFormData: import("react").Dispatch<import("react").SetStateAction<AccountFormData>>;
    setErrors: import("react").Dispatch<import("react").SetStateAction<Partial<Record<AccountFormField | "publicKey", string>>>>;
    handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    handleContactChange: (kind: ContactKind, change: {
        alias: string;
        value: string;
        visibility?: string;
        target?: string;
    }) => void;
    handleRoleChange: (group: RoleMetaRole, field: RoleMetaField, value: string) => void;
    handleFieldBlur: (field: AccountFormField) => void;
    handlePublicKeyChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    handlePublicKeyBlur: () => Promise<void>;
    handleSelectPublicKey: (nextAddress: string) => Promise<void>;
    handleRevertChanges: () => void;
    handleSubmit: (e: React.FormEvent) => Promise<void>;
    handleLogoFileChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
    logoPreviewSrc: string;
    invalidAddressPopupPreviousAddress: string | null;
    handleInvalidAddressContinue: () => void;
    handleInvalidAddressRevert: () => void;
};
