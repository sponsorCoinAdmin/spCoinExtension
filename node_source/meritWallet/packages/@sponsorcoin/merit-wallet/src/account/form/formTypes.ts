// File: src/account/form/formTypes.ts
//
// 2026-10-09 (docs/nodeSourceMigrationPlan.txt row 18) -- the account editor form types. Moved from the web app's CreateAccount folder so the web app and the extension share one account editor.
/** 2026-12-10 (owner): the contact data of one role of the account (the Recipient or the Agent), saved as its own part of the account record. */
export interface RoleMetaData {
  /** 2026-12-21 (owner: every field editable): a Recipient / Agent may carry its own name and symbol; left alone they are the Sponsor account's. */
  name?: string;
  symbol?: string;
  email: string;
  website: string;
  /** 2026-12-28 (owner): the phone number, a contact row like the email. */
  phone: string;
  /** 2026-12-27 (owner): the words the website link is shown as (a recipient's default is "$Symbol: $Name"); the link itself is `website`. */
  websiteAlias?: string;
  /** 2026-12-28 (owner): the words the email / phone is shown as, and whether it is shown to other people ('public') or kept to the owner ('private'); the popups of the Email and Phone rows set them. */
  emailAlias?: string;
  emailVisibility?: string;
  phoneAlias?: string;
  phoneVisibility?: string;
  /** how the website link opens: 'app' (in the wallet's own site view) or 'tab' (a browser tab) */
  websiteTarget?: string;
  description: string;
}

export type RoleMetaField = keyof RoleMetaData;
export type RoleMetaRole = 'recipient' | 'agent';
/** 2026-12-19: which of the three groups the account screen shows (the Sponsor / Recipient / Agent radio buttons). */
export type AccountRoleView = 'sponsor' | 'recipient' | 'agent';
/**
 * 2026-12-19 (owner): where a Recipient / Agent group is, in the order of its life. NotRegistered: only the gold bar, "Register Account as Recipient" (a click opens the group); Registering: the rows are open to enter the data of a new
 * registration; Updating: registered, with changes waiting to be saved (the Update button); Registered: the rows and the Unregister button. `Loading` is the moment before the server has said whether the account is registered (nothing is offered yet).
 */
export type RoleRegistrationPhase = 'Loading' | 'NotRegistered' | 'Registering' | 'Updating' | 'Registered';

export interface AccountFormData {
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
  /** how the website link opens: 'app' (in the wallet's own site view) or 'tab' (a browser tab) */
  websiteTarget?: string;
  description: string;
  recipient: RoleMetaData;
  agent: RoleMetaData;
}

export type AccountFormField = 'name' | 'symbol' | 'email' | 'phone' | 'website' | 'description';
/** 2026-12-28 (owner): the extra fields of the contact rows (alias, and for the email and phone a public / private choice), kept next to the row's own value. */
export type ContactExtraField = 'websiteAlias' | 'emailAlias' | 'emailVisibility' | 'phoneAlias' | 'phoneVisibility' | 'websiteTarget';
/** The three rows with a popup: which value, alias and public / private fields each one owns. */
export type ContactKind = 'website' | 'email' | 'phone';
export type AccountFormErrors = Partial<Record<AccountFormField | 'publicKey', string>>;

export type AccountMode = 'create' | 'edit' | 'update';

