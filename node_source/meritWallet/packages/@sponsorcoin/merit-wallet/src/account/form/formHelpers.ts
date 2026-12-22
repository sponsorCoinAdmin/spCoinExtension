// File: src/account/form/formHelpers.ts
//
// 2026-10-09 (docs/nodeSourceMigrationPlan.txt row 18) -- constants and pure helpers of the account editor form. Moved from the web app's CreateAccount folder so the web app and the extension share one account editor.
import type { AccountFormData, AccountFormField, RoleMetaData } from './formTypes';
import { ANONYMOUS_ACCOUNT_AVATAR_URL } from '@sponsorcoin/spcoin-feeds/accounts';

export const DEFAULT_ACCOUNT_LOGO_URL = ANONYMOUS_ACCOUNT_AVATAR_URL; // single source: spcoin-feeds
export const LOGO_TARGET_WIDTH_PX = 400;
export const LOGO_TARGET_HEIGHT_PX = 400;
export const LOGO_MAX_OUTPUT_BYTES = 500 * 1024;
export const LOGO_MAX_INPUT_BYTES = 25 * 1024 * 1024;

/** The button label of a group that has no record yet and something to save ("Create Sponsor Account", "Register as Recipient", "Register as Agent", or the old "Publish Account"). */
export const isCreateLabel = (label: string): boolean => /^(Create |Register as |Publish Account)/.test(label);

export const EMPTY_ROLE_META: RoleMetaData = { email: '', website: '', description: '' };

/** A role part of a stored record as role data (anything missing or of the wrong type becomes empty). */
export function roleMetaFromRecord(part: unknown): RoleMetaData {
  const p = (part && typeof part === 'object' ? part : {}) as Record<string, unknown>;
  return { ...(typeof p.name === 'string' ? { name: p.name } : {}), ...(typeof p.symbol === 'string' ? { symbol: p.symbol } : {}), email: typeof p.email === 'string' ? p.email : '', website: typeof p.website === 'string' ? p.website : '', description: typeof p.description === 'string' ? p.description : '' };
}

export function trimRoleMeta(part: RoleMetaData | undefined): RoleMetaData {
  const p = part ?? EMPTY_ROLE_META;
  return { ...(p.name !== undefined ? { name: p.name.trim() } : {}), ...(p.symbol !== undefined ? { symbol: p.symbol.trim() } : {}), email: (p.email ?? '').trim(), website: (p.website ?? '').trim(), description: (p.description ?? '').trim() };
}

export const EMPTY_FORM_DATA: AccountFormData = {
  name: '',
  symbol: '',
  email: '',
  website: '',
  description: '',
  recipient: { ...EMPTY_ROLE_META },
  agent: { ...EMPTY_ROLE_META },
};

export const FORM_FIELDS: AccountFormField[] = [
  'name',
  'symbol',
  'email',
  'website',
  'description',
];

export const FORM_ERROR_FOCUS_ORDER: AccountFormField[] = [
  'name',
  'symbol',
  'email',
  'website',
  'description',
];

export const FIELD_MAX_LENGTHS: Partial<Record<AccountFormField, number>> = {
  name: 50,
  symbol: 10,
  email: 256,
  website: 256,
  description: 1024,
};

export const FIELD_TITLES = {
  publicKey: 'Required Account on a connected Metamask Account.',
  name: 'Account Name, Do Not use a personal name',
  symbol: 'Account Symbol',
  email: 'Account Email',
  website: 'Accounts Website',
  description: 'Account Description',
} as const;

export const FIELD_PLACEHOLDERS = {
  publicKey: 'Required Account on a connected Metamask Account.',
  name: 'Account Name Title, Example: "Save the World"',
  symbol: 'Account Symbol, For Example "WORLD"',
  email: 'Account Email, do not use a personal Email',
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

export function isValidWebsite(value: string): boolean {
  if (!value) return true;
  if (value.startsWith('/assets/') || value.startsWith('assets/') || isAppSitePath(value)) return true;
  try {
    const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
      ? value
      : `https://${value}`;
    const url = new URL(candidate);
    const hostname = String(url.hostname || '').toLowerCase();
    const hasDot = hostname.includes('.');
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
      const hasDot = hostname.includes('.');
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
    description: data.description.trim(),
    recipient: trimRoleMeta(data.recipient),
    agent: trimRoleMeta(data.agent),
  };
}
