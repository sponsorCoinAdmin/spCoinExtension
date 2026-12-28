// File: src/account/form/useAccountFormDerivedState.ts
//
// 2026-10-09 (docs/nodeSourceMigrationPlan.txt row 18) -- what the form derives from its state. Moved from the web app's CreateAccount folder so the web app and the extension share one account editor.
// 2026-12-19 (owner: the Agent / Recipient registry): the form acts on the group that is shown. The Sponsor group saves the account's own record; the Recipient and Agent groups each save their own registry record. So the button label
// ("Create / Update  Sponsor / Recipient / Agent Account"), "has unsaved changes" and "can submit" are all about the shown group.
'use client';

import { useMemo } from 'react';
import type {
  AccountFormData,
  AccountMode,
  AccountRoleView,
} from './formTypes';
import { CONTACT_EXTRA_FIELDS, trimForm } from './formHelpers';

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

const ROLE_WORD: Record<AccountRoleView, string> = { sponsor: 'Sponsor', recipient: 'Recipient', agent: 'Agent' };

export function useAccountFormDerivedState({
  connected,
  publicKey,
  accountExists,
  formData,
  baselineData,
  logoFile,
  role = 'sponsor',
  roleExists = false,
  roleChanged = false,
  roleBlockedReason,
  isLoadingAccount,
  isSaving,
}: Params) {
  const publicKeyTrimmed = publicKey.trim();

  // the Sponsor group's own fields (the account record): the Recipient and Agent fields are not part of it
  const hasDataChanges = useMemo(() => {
    const current = trimForm(formData);
    const baseline = trimForm(baselineData);
    return (
      current.name !== baseline.name ||
      current.symbol !== baseline.symbol ||
      current.email !== baseline.email ||
      current.website !== baseline.website ||
      current.phone !== baseline.phone ||
      CONTACT_EXTRA_FIELDS.some((f) => (current[f] ?? '') !== (baseline[f] ?? '')) ||
      current.description !== baseline.description
    );
  }, [formData, baselineData]);

  const isRole = role !== 'sponsor';
  const hasUnsavedChanges = isRole ? roleChanged || !!logoFile : hasDataChanges || !!logoFile;

  const accountMode: AccountMode = useMemo(() => {
    if (!connected || !publicKeyTrimmed) return 'create';
    if (!(isRole ? roleExists : accountExists)) return 'create';
    return hasUnsavedChanges ? 'update' : 'edit';
  }, [connected, publicKeyTrimmed, accountExists, isRole, roleExists, hasUnsavedChanges]);

  // 2026-12-19 (owner): nothing to save: just the group's name ("Sponsor Account", "Recipient Account", "Agent Account"). Something to save: no record yet = "Create Sponsor Account" / "Register as Recipient" / "Register as Agent"; a record there = "Update Sponsor / Recipient / Agent Account".
  const submitLabel = !hasUnsavedChanges ? `${ROLE_WORD[role]} Account` : (isRole ? roleExists : accountExists) ? `Update ${ROLE_WORD[role]} Account` : isRole ? `Register as ${ROLE_WORD[role]}` : 'Create Sponsor Account';
  const isRevertNoop = !hasUnsavedChanges;
  const pageTitle = 'Edit Account';

  const isLoading = isLoadingAccount || isSaving;
  const isEditMode = !isLoadingAccount && !isSaving;
  const isActive = connected && !isLoading;
  const canCreateMissingAccount =
    connected && !!publicKeyTrimmed && !accountExists;
  const disableSubmit = !connected || !publicKeyTrimmed || (isRole && !!roleBlockedReason);
  const disableRevert = !connected;

  return {
    publicKeyTrimmed,
    hasDataChanges,
    hasUnsavedChanges,
    accountMode,
    submitLabel,
    isRevertNoop,
    pageTitle,
    isLoading,
    isEditMode,
    isActive,
    canCreateMissingAccount,
    disableSubmit,
    disableRevert,
    submitBlockedReason: isRole ? roleBlockedReason : undefined,
  };
}
