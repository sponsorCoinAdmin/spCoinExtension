// File: src/account/form/formTypes.ts
//
// 2026-10-09 (docs/nodeSourceMigrationPlan.txt row 18) -- the account editor form types. Moved from the web app's CreateAccount folder so the web app and the extension share one account editor.
/** 2026-12-10 (owner): the contact data of one role of the account (the Recipient or the Agent), saved as its own part of the account record. */
export interface RoleMetaData {
  email: string;
  website: string;
  description: string;
}

export type RoleMetaField = keyof RoleMetaData;
export type RoleMetaRole = 'recipient' | 'agent';

export interface AccountFormData {
  name: string;
  symbol: string;
  email: string;
  website: string;
  description: string;
  recipientNetwork: number[];
  recipient: RoleMetaData;
  agent: RoleMetaData;
}

export type AccountFormField = 'name' | 'symbol' | 'email' | 'website' | 'description';
export type AccountFormErrors = Partial<Record<AccountFormField | 'publicKey', string>>;

export type AccountMode = 'create' | 'edit' | 'update';

