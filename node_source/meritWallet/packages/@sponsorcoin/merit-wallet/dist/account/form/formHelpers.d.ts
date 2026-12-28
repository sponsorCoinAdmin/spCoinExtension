import type { AccountFormData, AccountFormField, ContactExtraField, ContactKind, RoleMetaData } from './formTypes';
/** 2026-12-28 (owner): the extra fields of the contact rows (alias, and for the email and phone a public / private choice), kept next to the row's own value. */
export declare const CONTACT_EXTRA_FIELDS: readonly ContactExtraField[];
export declare const DEFAULT_ACCOUNT_LOGO_URL: string;
export declare const LOGO_TARGET_WIDTH_PX = 400;
export declare const LOGO_TARGET_HEIGHT_PX = 400;
export declare const LOGO_MAX_OUTPUT_BYTES: number;
export declare const LOGO_MAX_INPUT_BYTES: number;
/** The button label of a group that has no record yet and something to save ("Create Sponsor Account", "Register as Recipient", "Register as Agent", or the old "Publish Account"). */
export declare const isCreateLabel: (label: string) => boolean;
export declare const EMPTY_ROLE_META: RoleMetaData;
/** The record fields a save sends for the extras: only the ones that have something in them. */
export declare function nonEmptyExtras(p: Partial<Record<(typeof CONTACT_EXTRA_FIELDS)[number], string>>): Partial<Record<(typeof CONTACT_EXTRA_FIELDS)[number], string>>;
/** The three popup rows: the field of the value, of its alias and of its public / private choice, and how each is checked. */
/** 2026-12-28 (owner): the colour of a value in the Sponsor / Recipient / Agent tables: a required value still empty is red, one changed against what is saved is green, anything else white. */
export type ValueTone = 'required' | 'changed' | 'plain';
export { VALUE_TONE_COLOR } from '@sponsorcoin/spcoin-common/styles';
export declare const valueTone: (required: boolean, value: string | undefined, saved: string | undefined) => ValueTone;
export declare const CONTACT_ROWS: Record<ContactKind, {
    valueField: 'website' | 'email' | 'phone';
    aliasField: 'websiteAlias' | 'emailAlias' | 'phoneAlias';
    visibilityField?: 'emailVisibility' | 'phoneVisibility';
    targetField?: 'websiteTarget';
    title: string;
    aliasLabel: string;
    valueLabel: string;
    invalid: string;
}>;
/** 2026-12-28 (owner): a phone number as separate boxes: country code, area code, exchange (the first three of the seven), line number and an optional extension. It is kept as one text: "+1 415 555 0123 x45". */
export interface PhoneParts {
    country: string;
    area: string;
    exchange: string;
    line: string;
    extension: string;
}
export declare const EMPTY_PHONE_PARTS: PhoneParts;
export declare function splitPhone(value: string): PhoneParts;
export declare function joinPhone(p: PhoneParts): string;
/** The message for boxes that cannot make a number (empty when they can, or when nothing is entered). North American numbers (country code 1 or none) need all of the area code, exchange and line number. */
export declare function phonePartsError(p: PhoneParts): string;
export declare function isValidPhone(value: string): boolean;
export declare function isValidContact(kind: ContactKind, value: string): boolean;
/** A role part of a stored record as role data (anything missing or of the wrong type becomes empty). */
export declare function roleMetaFromRecord(part: unknown): RoleMetaData;
export declare function trimRoleMeta(part: RoleMetaData | undefined): RoleMetaData;
export declare const EMPTY_FORM_DATA: AccountFormData;
export declare const FORM_FIELDS: AccountFormField[];
export declare const FORM_ERROR_FOCUS_ORDER: AccountFormField[];
export declare const FIELD_MAX_LENGTHS: Partial<Record<AccountFormField, number>>;
export declare const FIELD_TITLES: {
    readonly publicKey: "Required Account on a connected Metamask Account.";
    readonly name: "Account Name, Do Not use a personal name";
    readonly symbol: "Account Symbol";
    readonly email: "Account Email";
    readonly phone: "Account Phone";
    readonly website: "Accounts Website";
    readonly description: "Account Description";
};
export declare const FIELD_PLACEHOLDERS: {
    readonly publicKey: "Required Account on a connected Metamask Account.";
    readonly name: "Account Name Title, Example: \"Save the World\"";
    readonly symbol: "Account Symbol, For Example \"WORLD\"";
    readonly email: "Account Email, do not use a personal Email";
    readonly phone: "Account Phone, do not use a personal number";
    readonly website: "Accounts Website URL";
    readonly description: "Account Description";
};
export declare function normalizeAddress(value: string): string;
export declare function ensureAbsoluteAssetURL(value: string): string;
export { withCacheBust } from '@sponsorcoin/spcoin-exchange-engine';
export declare function isValidEmail(value: string): boolean;
/** 2026-12-21 (owner): a website kept as a path on the app itself (the page shown while an account has no site of its own: /websites/missing/index.html?siteKey=...), so it opens on whichever host the app runs on, local or sponsorcoin.org. */
export declare function isAppSitePath(value: string): boolean;
/** 2026-12-27 (owner): the words a website link is shown as, and the link a Recipient starts with: its own page on this app (the missing-site page, reached through the Recipient Site tab). `origin` is the host the app runs on. */
export declare function defaultWebsiteAlias(symbol: string, name: string): string;
/** The host the app's own pages are on: this page's address, or sponsorcoin.org where the wallet has no web address of its own (an extension page). */
export declare function siteOrigin(platform: {
    siteOrigin?(): string;
}): string;
/** 2026-12-28 (owner): each kind of account has its own site tab: Recipient Site, Sponsor Site, Agent Site. */
export type SiteRole = 'recipient' | 'sponsor' | 'agent';
export declare const SITE_PATH: Record<SiteRole, string>;
export declare function defaultWebsiteLink(origin: string, address: string, role?: SiteRole): string;
export declare function isValidWebsite(value: string): boolean;
export declare function toPreviewHref(field: keyof AccountFormData, rawValue: string): string | null;
export declare function getAbsoluteFieldError(field: AccountFormField, rawValue: string): string | null;
export declare function getFieldTooLargeMessage(field: AccountFormField): string | null;
export declare function shouldBlockAdditionalInput(field: AccountFormField, currentRawValue: string, nextRawValue: string): boolean;
export declare function shouldOpenLinkFromInputClick(input: HTMLInputElement | HTMLTextAreaElement, value: string, event: React.MouseEvent<HTMLInputElement | HTMLTextAreaElement>): boolean;
export declare function trimForm(data: AccountFormData): AccountFormData;
