// File: src/account/form/formHelpers.ts
//
// 2026-10-09 (docs/nodeSourceMigrationPlan.txt row 18) -- constants and pure helpers of the account editor form. Moved from the web app's CreateAccount folder so the web app and the extension share one account editor.
import type { AccountFormData, AccountFormField, ContactExtraField, ContactKind, RoleMetaData } from './formTypes';

/** 2026-12-28 (owner): the extra fields of the contact rows (alias, and for the email and phone a public / private choice), kept next to the row's own value. */
export const CONTACT_EXTRA_FIELDS: readonly ContactExtraField[] = ['websiteAlias', 'emailAlias', 'emailVisibility', 'phoneAlias', 'phoneVisibility', 'websiteTarget'];
import { ANONYMOUS_ACCOUNT_AVATAR_URL } from '@sponsorcoin/spcoin-feeds/accounts';

export const DEFAULT_ACCOUNT_LOGO_URL = ANONYMOUS_ACCOUNT_AVATAR_URL; // single source: spcoin-feeds
export const LOGO_TARGET_WIDTH_PX = 400;
export const LOGO_TARGET_HEIGHT_PX = 400;
export const LOGO_MAX_OUTPUT_BYTES = 500 * 1024;
export const LOGO_MAX_INPUT_BYTES = 25 * 1024 * 1024;

/** The button label of a group that has no record yet and something to save ("Create Sponsor Account", "Register as Recipient", "Register as Agent", or the old "Publish Account"). */
export const isCreateLabel = (label: string): boolean => /^(Create |Register as |Publish Account)/.test(label);

export const EMPTY_ROLE_META: RoleMetaData = { email: '', website: '', phone: '', description: '' };

/** 2026-12-28 (owner): the extra contact fields present on a record (anything of the wrong type is left out). */
function extrasFromRecord(p: Record<string, unknown>): Partial<Record<(typeof CONTACT_EXTRA_FIELDS)[number], string>> {
  const out: Partial<Record<(typeof CONTACT_EXTRA_FIELDS)[number], string>> = {};
  for (const f of CONTACT_EXTRA_FIELDS) if (typeof p[f] === 'string') out[f] = p[f] as string;
  return out;
}
function trimExtras(p: Partial<Record<(typeof CONTACT_EXTRA_FIELDS)[number], string>>): Partial<Record<(typeof CONTACT_EXTRA_FIELDS)[number], string>> {
  const out: Partial<Record<(typeof CONTACT_EXTRA_FIELDS)[number], string>> = {};
  for (const f of CONTACT_EXTRA_FIELDS) if (p[f] !== undefined) out[f] = String(p[f]).trim();
  return out;
}
/** The record fields a save sends for the extras: only the ones that have something in them. */
export function nonEmptyExtras(p: Partial<Record<(typeof CONTACT_EXTRA_FIELDS)[number], string>>): Partial<Record<(typeof CONTACT_EXTRA_FIELDS)[number], string>> {
  const out: Partial<Record<(typeof CONTACT_EXTRA_FIELDS)[number], string>> = {};
  for (const f of CONTACT_EXTRA_FIELDS) if (p[f]) out[f] = p[f];
  return out;
}

/** The three popup rows: the field of the value, of its alias and of its public / private choice, and how each is checked. */
/** 2026-12-28 (owner): the colour of a value in the Sponsor / Recipient / Agent tables: a required value still empty is red, one changed against what is saved is green, anything else white. */
export type ValueTone = 'required' | 'changed' | 'plain';
export const VALUE_TONE_COLOR: Record<ValueTone, string> = { required: '#ef4444', changed: '#4ade80', plain: '#ffffff' };
export const valueTone = (required: boolean, value: string | undefined, saved: string | undefined): ValueTone => (required && !(value ?? '').trim() ? 'required' : (value ?? '').trim() !== (saved ?? '').trim() ? 'changed' : 'plain');
export const CONTACT_ROWS: Record<ContactKind, { valueField: 'website' | 'email' | 'phone'; aliasField: 'websiteAlias' | 'emailAlias' | 'phoneAlias'; visibilityField?: 'emailVisibility' | 'phoneVisibility'; targetField?: 'websiteTarget'; title: string; aliasLabel: string; valueLabel: string; invalid: string }> = {
  website: { valueField: 'website', aliasField: 'websiteAlias', targetField: 'websiteTarget', title: 'Edit Web Site Link', aliasLabel: 'Website Alias', valueLabel: 'WebSite Link', invalid: 'Invalid website URL' },
  email: { valueField: 'email', aliasField: 'emailAlias', visibilityField: 'emailVisibility', title: 'Edit Email', aliasLabel: 'Email Alias', valueLabel: 'Email Address', invalid: 'Invalid email address' },
  phone: { valueField: 'phone', aliasField: 'phoneAlias', visibilityField: 'phoneVisibility', title: 'Edit Phone', aliasLabel: 'Phone Alias', valueLabel: 'Phone Number', invalid: 'Invalid phone number' },
};

/** 2026-12-28 (owner): a phone number as separate boxes: country code, area code, exchange (the first three of the seven), line number and an optional extension. It is kept as one text: "+1 415 555 0123 x45". */
export interface PhoneParts { country: string; area: string; exchange: string; line: string; extension: string }
export const EMPTY_PHONE_PARTS: PhoneParts = { country: '', area: '', exchange: '', line: '', extension: '' };

export function splitPhone(value: string): PhoneParts {
  const v = String(value ?? '').trim();
  if (!v) return { ...EMPTY_PHONE_PARTS };
  const m = /^(?:\+\s*(\d{1,3})[\s.-]*)?\(?(\d{3})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?:\s*(?:x|ext\.?)\s*(\d{1,6}))?$/i.exec(v);
  if (m) return { country: m[1] ?? '', area: m[2], exchange: m[3], line: m[4], extension: m[5] ?? '' };
  // an older free-text number that does not fit the boxes is kept whole in the last one, so nothing typed before is lost
  return { ...EMPTY_PHONE_PARTS, line: v };
}

export function joinPhone(p: PhoneParts): string {
  const core = [p.area, p.exchange, p.line].filter(Boolean).join(' ');
  if (!core && !p.country) return '';
  return `${p.country ? `+${p.country} ` : ''}${core}${p.extension ? ` x${p.extension}` : ''}`.trim();
}

/** The message for boxes that cannot make a number (empty when they can, or when nothing is entered). North American numbers (country code 1 or none) need all of the area code, exchange and line number. */
export function phonePartsError(p: PhoneParts): string {
  const any = p.country || p.area || p.exchange || p.line || p.extension;
  if (!any) return '';
  if (!p.country || p.country === '1') {
    if (p.area.length !== 3 || p.exchange.length !== 3 || p.line.length !== 4) return 'Enter a 3 digit area code, 3 digit exchange and 4 digit line number';
  }
  return isValidPhone(joinPhone(p)) ? '' : 'Invalid phone number';
}

export function isValidPhone(value: string): boolean {
  const v = String(value ?? '').trim().replace(/\s*x\s*\d+$/i, '');
  if (!v) return true;
  const digits = v.replace(/\D/g, '');
  return /^\+?[0-9 ()\-.]+$/.test(v) && digits.length >= 5 && digits.length <= 15;
}

export function isValidContact(kind: ContactKind, value: string): boolean {
  const v = String(value ?? '').trim();
  if (!v) return true;
  return kind === 'email' ? isValidEmail(v) : kind === 'phone' ? isValidPhone(v) : isValidWebsite(v);
}

/** A role part of a stored record as role data (anything missing or of the wrong type becomes empty). */
export function roleMetaFromRecord(part: unknown): RoleMetaData {
  const p = (part && typeof part === 'object' ? part : {}) as Record<string, unknown>;
  return { ...(typeof p.name === 'string' ? { name: p.name } : {}), ...(typeof p.symbol === 'string' ? { symbol: p.symbol } : {}), email: typeof p.email === 'string' ? p.email : '', website: typeof p.website === 'string' ? p.website : '', phone: typeof p.phone === 'string' ? p.phone : '', ...extrasFromRecord(p), description: typeof p.description === 'string' ? p.description : '' };
}

export function trimRoleMeta(part: RoleMetaData | undefined): RoleMetaData {
  const p = part ?? EMPTY_ROLE_META;
  return { ...(p.name !== undefined ? { name: p.name.trim() } : {}), ...(p.symbol !== undefined ? { symbol: p.symbol.trim() } : {}), email: (p.email ?? '').trim(), website: (p.website ?? '').trim(), phone: (p.phone ?? '').trim(), ...trimExtras(p), description: (p.description ?? '').trim() };
}

export const EMPTY_FORM_DATA: AccountFormData = {
  name: '',
  symbol: '',
  email: '',
  website: '',
  phone: '',
  description: '',
  recipient: { ...EMPTY_ROLE_META },
  agent: { ...EMPTY_ROLE_META },
};

export const FORM_FIELDS: AccountFormField[] = [
  'name',
  'symbol',
  'email',
  'website',
  'phone',
  'description',
];

export const FORM_ERROR_FOCUS_ORDER: AccountFormField[] = [
  'name',
  'symbol',
  'email',
  'website',
  'phone',
  'description',
];

export const FIELD_MAX_LENGTHS: Partial<Record<AccountFormField, number>> = {
  name: 50,
  symbol: 10,
  email: 256,
  phone: 32,
  website: 256,
  description: 1024,
};

export const FIELD_TITLES = {
  publicKey: 'Required Account on a connected Metamask Account.',
  name: 'Account Name, Do Not use a personal name',
  symbol: 'Account Symbol',
  email: 'Account Email',
  phone: 'Account Phone',
  website: 'Accounts Website',
  description: 'Account Description',
} as const;

export const FIELD_PLACEHOLDERS = {
  publicKey: 'Required Account on a connected Metamask Account.',
  name: 'Account Name Title, Example: "Save the World"',
  symbol: 'Account Symbol, For Example "WORLD"',
  email: 'Account Email, do not use a personal Email',
  phone: 'Account Phone, do not use a personal number',
  website: 'Accounts Website URL',
  description: 'Account Description',
} as const;


export function normalizeAddress(value: string): string {
  return `0x${String(value).replace(/^0[xX]/, '').toLowerCase()}`;
}

export function ensureAbsoluteAssetURL(value: string): string {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return DEFAULT_ACCOUNT_LOGO_URL;
  if (trimmed.startsWith('/')) return trimmed;
  if (trimmed.startsWith('assets/')) return `/${trimmed}`;
  return trimmed;
}

// withCacheBust lives in the engine (the account list uses it too); re-exported for the form.
export { withCacheBust } from '@sponsorcoin/spcoin-exchange-engine';

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** 2026-12-21 (owner): a website kept as a path on the app itself (the page shown while an account has no site of its own: /websites/missing/index.html?siteKey=...), so it opens on whichever host the app runs on, local or sponsorcoin.org. */
export function isAppSitePath(value: string): boolean {
  return value.startsWith('/websites/');
}

/** 2026-12-27 (owner): the words a website link is shown as, and the link a Recipient starts with: its own page on this app (the missing-site page, reached through the Recipient Site tab). `origin` is the host the app runs on. */
export function defaultWebsiteAlias(symbol: string, name: string): string {
  const s = String(symbol ?? '').trim();
  const n = String(name ?? '').trim();
  return s && n ? `${s}: ${n}` : s || n;
}
/** The host the app's own pages are on: this page's address, or sponsorcoin.org where the wallet has no web address of its own (an extension page). */
export function siteOrigin(): string {
  return typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol) ? window.location.origin : 'https://sponsorcoin.org';
}
/** 2026-12-28 (owner): each kind of account has its own site tab: Recipient Site, Sponsor Site, Agent Site. */
export type SiteRole = 'recipient' | 'sponsor' | 'agent';
export const SITE_PATH: Record<SiteRole, string> = { recipient: '/RecipientSite', sponsor: '/SponsorSite', agent: '/AgentSite' };
export function defaultWebsiteLink(origin: string, address: string, role: SiteRole = 'recipient'): string {
  return `${String(origin ?? '').replace(/\/+$/, '')}${SITE_PATH[role]}?url=/websites/missing/index.html?siteKey=${String(address ?? '').trim()}`;
}

export function isValidWebsite(value: string): boolean {
  if (!value) return true;
  if (value.startsWith('/assets/') || value.startsWith('assets/') || isAppSitePath(value)) return true;
  try {
    const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
      ? value
      : `https://${value}`;
    const url = new URL(candidate);
    const hostname = String(url.hostname || '').toLowerCase();
    // 2026-12-27 (owner): the app's own page on a local host (http://localhost:3000/...) is a valid link too
    const hasDot = hostname.includes('.') || (hostname === 'localhost' && /^https?:\/\//i.test(value));
    return /^https?:$/i.test(url.protocol) && hasDot;
  } catch {
    return false;
  }
}

export function toPreviewHref(
  field: keyof AccountFormData,
  rawValue: string,
): string | null {
  const value = String(rawValue ?? '').trim();
  if (!value) return null;

  if (field === 'email') {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    return emailOk ? `mailto:${value}` : null;
  }

  if (field === 'website') {
    if (value.startsWith('/assets/') || isAppSitePath(value)) return value;
    if (value.startsWith('assets/')) return `/${value}`;
    try {
      const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
        ? value
        : `https://${value}`;
      const url = new URL(candidate);
      const hostname = String(url.hostname || '').toLowerCase();
      const hasDot = hostname.includes('.') || (hostname === 'localhost' && /^https?:\/\//i.test(value));
      if (!/^https?:$/i.test(url.protocol) || !hasDot) return null;
      return candidate;
    } catch {
      return null;
    }
  }

  return null;
}

export function getAbsoluteFieldError(
  field: AccountFormField,
  rawValue: string,
): string | null {
  const raw = String(rawValue ?? '');
  if (field === 'name' && raw.length > 50) return 'Name too large';
  if (field === 'symbol' && raw.length > 10) return 'Symbol too large';
  return null;
}

export function getFieldTooLargeMessage(field: AccountFormField): string | null {
  if (field === 'name') return 'Name too large';
  if (field === 'symbol') return 'Symbol too large';
  if (field === 'email') return 'Email too large';
  if (field === 'website') return 'Website too large';
  if (field === 'description') return 'Description too large';
  return null;
}

export function shouldBlockAdditionalInput(
  field: AccountFormField,
  currentRawValue: string,
  nextRawValue: string,
): boolean {
  const maxLen = FIELD_MAX_LENGTHS[field];
  if (!maxLen) return false;
  const currentLen = String(currentRawValue ?? '').length;
  const nextLen = String(nextRawValue ?? '').length;
  if (currentLen > maxLen) return nextLen >= currentLen;
  return nextLen > maxLen;
}

let textMeasureCtx: CanvasRenderingContext2D | null = null;

export function shouldOpenLinkFromInputClick(
  input: HTMLInputElement | HTMLTextAreaElement,
  value: string,
  event: React.MouseEvent<HTMLInputElement | HTMLTextAreaElement>,
): boolean {
  const raw = String(value ?? '');
  if (!raw) return false;

  const style = window.getComputedStyle(input);
  const paddingLeft = parseFloat(style.paddingLeft || '0') || 0;
  const paddingRight = parseFloat(style.paddingRight || '0') || 0;
  const font = style.font || `${style.fontSize} ${style.fontFamily}`;

  textMeasureCtx ??= document.createElement('canvas').getContext('2d');
  const ctx = textMeasureCtx;
  if (!ctx) return false;
  ctx.font = font;

  const measured = ctx.measureText(raw).width;
  const textWidth = Math.min(
    measured,
    Math.max(0, input.clientWidth - paddingLeft - paddingRight),
  );

  const rect = input.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  return clickX >= paddingLeft && clickX <= paddingLeft + textWidth;
}

export function trimForm(data: AccountFormData): AccountFormData {
  return {
    name: data.name.trim(),
    symbol: data.symbol.trim(),
    email: data.email.trim(),
    website: data.website.trim(),
    phone: (data.phone ?? '').trim(),
    ...trimExtras(data),
    description: data.description.trim(),
    recipient: trimRoleMeta(data.recipient),
    agent: trimRoleMeta(data.agent),
  };
}
