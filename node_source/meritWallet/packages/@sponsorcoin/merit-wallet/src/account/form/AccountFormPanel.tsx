// File: src/account/form/AccountFormPanel.tsx
//
// 2026-10-09 (docs/nodeSourceMigrationPlan.txt row 18) -- the account editor's form table (address, name, symbol, email, website, description, Save / Revert), moved from the web app's CreateAccountFormPanel so the web app and
// the extension show one editor. What only the web app has comes in through slots: the role chips, the Private Key row (one-time key or click-to-reveal with a password step-up), the Connect button and the modal that row opens.
'use client';

import { accountTableStyle, ensureWalletPlaceholderCss, copyHover, WALLET_PLACEHOLDER_CLASS, WALLET_CLASS, withColor } from '@sponsorcoin/spcoin-common/styles';
import React, { useState, useCallback, useEffect, useRef } from 'react';
import AccountSaveButton from './AccountSaveButton';
import NoteSplitCell from '../NoteSplitCell';
import AutoTextarea from './AutoTextarea';
import ContactCell from './ContactCell';
import type { ContactChange } from '../../ContactDialog';
import { usePlatform } from '../../platform/platform';
import { useCopyFeedback } from '../../platform/useCopyFeedback';
import { Check } from 'lucide-react';
import type {
  AccountFormData,
  AccountFormErrors,
  AccountFormField,
  ContactKind,
} from './formTypes';
import { CONTACT_ROWS, defaultWebsiteAlias, ownPagePath, FIELD_PLACEHOLDERS, FIELD_TITLES, valueTone, VALUE_TONE_COLOR,
  getAbsoluteFieldError,
  isCreateLabel,
  shouldOpenLinkFromInputClick,
  toPreviewHref,
} from './formHelpers';
import CopyIcon from './CopyIcon';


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
  privateKeyRow?: (row: { zebra: 'a' | 'b' }) => React.ReactNode;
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
  noteRows?: { first: [string, string]; second?: string; removeDisabled?: boolean; removeRow?: React.ReactNode };
  /** 2026-12-19 (owner): the Update / Revert row of the note rows is not drawn while nothing in the table has changed. */
  hideActionRow?: boolean;
  /** 2026-12-08 (owner): hide the Field Name / Value header and the field rows (the rows stay mounted, only not shown); the account screen does so while none of its role boxes is checked. */
  hideFields?: boolean;
  /** 2026-12-10 (owner): the words of the grey header row ("Sponsor Field" | "Sponsor Value"); default Field Name | Value. */
  /** 2026-12-10 (owner): hide the Update / Revert row and the footer (the Sponsor group's buttons go with its table). */
  hideActions?: boolean;
  headLabels?: { name: string; value: string };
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

/** The form that holds the table: the Edit Account text row submits it, as the Edit Account button did. */
function formOf(element: HTMLElement | null): HTMLFormElement | null {
  return element ? element.closest('form') : null;
}

export default function CreateAccountFormPanel({
  idPrefix = '',
  formHeading = 'Account Meta Data',
  topRowContent,
  connected,
  publicKey,
  publicKeyLocked = false,
  roleTable,
  privateKeyRow,
  connectButton,
  footer,
  bare = false,
  formData,
  errors,
  descriptionTextareaRef,
  inputLocked,
  isLoading,
  loadingInputMessage,
  isSaving,
  isEditMode,
  submitLabel,
  hasUnsavedChanges,
  disableSubmit,
  disableRevert,
  isRevertNoop,
  errorValueDisplay = false,
  onPublicKeyChange,
  onPublicKeyBlur,
  onChange,
  onFieldBlur,
  onRevert,
  revertLabel = 'Revert Changes',
  hideSaveButton = false,
  aboveHeader,
  noteRows,
  hideActionRow = false,
  hideFields = false,
  headLabels,
  fieldPrefix,
  hideActions = false,
  optionalPlaceholders,
  baselineData,
  onContactChange,
  savesFromPopup,
  belowButtons,
  footerInTable = false,
  lastRow,
}: Props) {
  const [hoveredInput, setHoveredInput] = useState<string | null>(null);
  const [hoveringLinkTextField, setHoveringLinkTextField] = useState<
    AccountFormField | null
  >(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const [hoverTarget, setHoverTarget] = useState<'createAccount' | 'revertChanges' | null>(
    null,
  );
  const { copiedKey: copiedField, copy } = useCopyFeedback();
  const platform = usePlatform();
  const handleCopyAddress = useCallback(() => {
    if (!publicKey) return;
    copy(publicKey, 'address');
  }, [publicKey, copy]);
  const handleCopyField = useCallback((fieldName: string, value: string) => {
    if (!value) return;
    copy(value, fieldName);
  }, [copy]);

  useEffect(() => { ensureWalletPlaceholderCss(); }, []);
  const zebraA = 'a' as const;
  const zebraB = 'b' as const;
  const disconnectedInputMessage =
    'Connection Required and input is prohibited until connection is established.';
  const disconnectedMetaMaskMessage = 'Wallet Connection Required';
  const lockedInputMessage = isLoading ? loadingInputMessage : disconnectedInputMessage;
  const isLoadingField = (fieldName: string): boolean => isLoading && hoveredInput === fieldName;
  const fieldId = (fieldName: string) => `${idPrefix}${fieldName}`;

  const formFieldRows: {
    label: string;
    name: AccountFormField;
    labelTitle: string;
  }[] = [
    { label: 'Name', name: 'name', labelTitle: FIELD_TITLES.name },
    { label: 'Symbol', name: 'symbol', labelTitle: FIELD_TITLES.symbol },
    { label: fieldPrefix ? 'Email' : 'Email Address', name: 'email', labelTitle: FIELD_TITLES.email },
    { label: 'Website', name: 'website', labelTitle: FIELD_TITLES.website },
    { label: 'Phone', name: 'phone', labelTitle: FIELD_TITLES.phone },
  ];

  const content = (
    <>
      {formHeading || topRowContent ? (
        <div style={accountTableStyle.headingBox}>
          {formHeading ? (
            <div style={accountTableStyle.headingGrid}>
              <h2 style={accountTableStyle.heading}>
                {formHeading}
              </h2>
            </div>
          ) : null}
          {topRowContent ? <div style={accountTableStyle.topRow(!!formHeading)}>{topRowContent}</div> : null}
        </div>
      ) : null}
        <div ref={tableRef} style={accountTableStyle.table({ footer: !!footer, bare, flatTop: !!aboveHeader })} data-account-form-ready={isLoading ? 'false' : 'true'}>
          {aboveHeader}
          <div style={accountTableStyle.fieldsWrap(hideFields)}>
          <div style={accountTableStyle.contents}>
            <div style={accountTableStyle.headName}>{headLabels?.name ?? 'Field Name'}</div>
            <div style={accountTableStyle.headValue}>
              <span>{headLabels?.value ?? 'Value'}</span>
              {roleTable}
            </div>
          </div>

          <div style={accountTableStyle.contents}>
            <div style={accountTableStyle.label(zebraA)}>Address</div>
            <div style={accountTableStyle.value(zebraA)}>
              <div style={accountTableStyle.inputLine}>
                <AutoTextarea
                  id={fieldId('publicKey')}
                  name="publicKey"
                  value={connected ? publicKey : disconnectedMetaMaskMessage}
                  readOnly={!connected || inputLocked || publicKeyLocked}
                  placeholder={
                    !connected
                      ? disconnectedMetaMaskMessage
                      : hoveredInput === 'publicKey'
                      ? FIELD_PLACEHOLDERS.publicKey
                      : 'Required'
                  }
                  title={
                    !connected
                      ? disconnectedMetaMaskMessage
                      : errors.publicKey
                      ? `Required for Code Account Operations | Error: ${errors.publicKey}`
                      : 'Required for Code Account Operations'
                  }
                  className={WALLET_PLACEHOLDER_CLASS.required}
                  style={accountTableStyle.input({ wrap: true, disconnected: !connected, valueError: errorValueDisplay, error: !!errors.publicKey, loading: isLoadingField('publicKey') })}
                  onChange={onPublicKeyChange}
                  onBlur={onPublicKeyBlur}
                  onMouseEnter={() => setHoveredInput('publicKey')}
                  onMouseLeave={() => setHoveredInput(null)}
                />
                {connected && publicKey ? (
                  <button
                    type="button"
                    onClick={handleCopyAddress}
                    title="Copy address"
                    style={accountTableStyle.copyButton}
                    {...copyHover}
                  >
                    {copiedField === 'address' ? <Check style={accountTableStyle.copiedIcon} /> : <CopyIcon />}
                  </button>
                ) : null}
              </div>
              {errors.publicKey ? (
                <p style={accountTableStyle.errorText}>{errors.publicKey}</p>
              ) : null}
            </div>
          </div>

          {privateKeyRow ? privateKeyRow({ zebra: zebraB }) : null}

          {formFieldRows.map(({ label, name, labelTitle }, index) => (
            <div style={accountTableStyle.contents} key={name}>
              <div
                style={accountTableStyle.label((index + 2 + (privateKeyRow ? 1 : 0)) % 2 === 0 ? zebraB : zebraA)}
                title={labelTitle}
              >
                {label}
              </div>
              <div className={WALLET_CLASS.editCell} style={accountTableStyle.value((index + 2 + (privateKeyRow ? 1 : 0)) % 2 === 0 ? zebraB : zebraA)}>
                {(() => {
                  const key = name;
                  const href = toPreviewHref(key, String(formData[key] ?? ''));
                  const isLinkField = key === 'email' || key === 'website';
                  const absoluteFieldError = getAbsoluteFieldError(
                    key,
                    String(formData[key] ?? ''),
                  );
                  const fieldError = absoluteFieldError ?? errors[key];
                  const composedTitle = fieldError
                    ? `${labelTitle} | Error: ${fieldError}`
                    : labelTitle;

                  const fieldValue = String(formData[key] ?? '');
                  const showCopy = isLinkField && !!fieldValue;

                  return (
                    <>
                      <div style={accountTableStyle.inputLine}>
                        {(key === 'website' || key === 'email' || key === 'phone') && onContactChange ? (
                          <ContactCell account={publicKey} id={fieldId(name)} siteRole="sponsor" kind={key} alias={String(formData[CONTACT_ROWS[key].aliasField] ?? '')} value={connected ? String(formData[key] ?? '') : ''} visibility={CONTACT_ROWS[key].visibilityField ? formData[CONTACT_ROWS[key].visibilityField!] : undefined} placeholder={optionalPlaceholders?.[key] ?? 'Optional'} preset={key === 'website' ? { alias: defaultWebsiteAlias('sponsor', String(formData.symbol ?? ''), String(formData.name ?? '')), value: ownPagePath(publicKey, 'sponsor') } : undefined} tone={valueTone(false, String(formData[key] ?? ''), String(baselineData?.[key] ?? '')) === 'changed' || valueTone(false, String(formData[CONTACT_ROWS[key].aliasField] ?? ''), String(baselineData?.[CONTACT_ROWS[key].aliasField] ?? '')) === 'changed' ? 'changed' : 'plain'} editable={connected && !inputLocked} saved={savesFromPopup ? { alias: String(baselineData?.[CONTACT_ROWS[key].aliasField] ?? ''), value: String(baselineData?.[key] ?? ''), visibility: CONTACT_ROWS[key].visibilityField ? String(baselineData?.[CONTACT_ROWS[key].visibilityField!] ?? '') : undefined } : undefined} onConfirm={(change) => onContactChange(key, change)} />
                        ) : (
                        <AutoTextarea
                          id={fieldId(name)}
                          name={name}
                          value={connected ? formData[key] : ''}
                          onChange={onChange}
                          readOnly={inputLocked}
                          placeholder={hoveredInput === name ? inputLocked ? lockedInputMessage : FIELD_PLACEHOLDERS[key] : optionalPlaceholders?.[name as keyof typeof optionalPlaceholders] ?? 'Optional'}
                          title={composedTitle}
                          className={WALLET_PLACEHOLDER_CLASS.plain}
                          style={withColor(accountTableStyle.input({ wrap: true, valueError: errorValueDisplay, link: !!(isLinkField && href && hoveringLinkTextField === key), error: !!fieldError, loading: isLoadingField(name) }), VALUE_TONE_COLOR[valueTone(false, String(formData[key] ?? ''), String(baselineData?.[key] ?? ''))])}
                          onClick={(e) => {
                            // 2026-12-21 (owner: the website in a view-only table was not clickable): opening a link is not editing, so a locked (view-only) field opens its link too; only the cursor placement is left out
                            if (!href) return;
                            const clickedOnText = shouldOpenLinkFromInputClick(
                              e.currentTarget,
                              String(formData[key] ?? ''),
                              e,
                            );
                            if (!clickedOnText) {
                              if (inputLocked) return;
                              const inputEl = e.currentTarget;
                              inputEl.focus();
                              inputEl.setSelectionRange(inputEl.value.length, inputEl.value.length);
                              return;
                            }
                            if (href.startsWith('mailto:')) {
                              platform.openUrl(href, { sameTab: true });
                              return;
                            }
                            // a website opens where the host shows sites (the web app's own page; the browser platform's new window otherwise, an app path resolved on its own host)
                            if (key === 'website' && platform.openSite) platform.openSite(href, { role: 'sponsor' });
                            else platform.openUrl(href);
                          }}
                          onMouseEnter={() => setHoveredInput(name)}
                          onMouseMove={(e) => {
                            setHoveredInput(name);
                            if (!href) {
                              if (hoveringLinkTextField === key) {
                                setHoveringLinkTextField(null);
                              }
                              return;
                            }
                            const overText = shouldOpenLinkFromInputClick(
                              e.currentTarget,
                              String(formData[key] ?? ''),
                              e,
                            );
                            setHoveringLinkTextField(overText ? key : null);
                          }}
                          onMouseLeave={() => {
                            setHoveredInput(null);
                            if (hoveringLinkTextField === key) {
                              setHoveringLinkTextField(null);
                            }
                          }}
                          onBlur={() => onFieldBlur(key)}
                        />
                        )}
                        {showCopy ? (
                          <button
                            type="button"
                            title={`Copy ${label}`}
                            onClick={() => handleCopyField(name, fieldValue)}
                            style={accountTableStyle.copyButton}
                    {...copyHover}
                          >
                            {copiedField === name ? <Check style={accountTableStyle.copiedIcon} /> : <CopyIcon />}
                          </button>
                        ) : null}
                      </div>
                      {fieldError ? (
                        <p style={accountTableStyle.errorText}>{fieldError}</p>
                      ) : null}
                    </>
                  );
                })()}
              </div>
            </div>
          ))}

          <div className={WALLET_CLASS.editCell} style={accountTableStyle.descriptionRow(zebraB, !!lastRow || !!noteRows)}>
            <div style={accountTableStyle.descriptionLabel}>Description:</div>
            <div style={accountTableStyle.descriptionBox}>
              <textarea
                id={fieldId('description')}
                name="description"
                ref={descriptionTextareaRef}
                value={connected ? formData.description : ''}
                onChange={onChange}
                readOnly={inputLocked}
                rows={1}
                placeholder={hoveredInput === 'description' ? inputLocked ? lockedInputMessage : FIELD_PLACEHOLDERS.description : optionalPlaceholders?.description ?? 'Optional'}
                title={formData.description && errors.description ? `Account Description | Error: ${errors.description}` : 'Account Description'}
                className={WALLET_PLACEHOLDER_CLASS.plain}
                style={withColor(accountTableStyle.input({ valueError: errorValueDisplay, tail: true, error: !!errors.description, loading: isLoadingField('description') }), VALUE_TONE_COLOR[valueTone(false, String(formData.description ?? ''), String(baselineData?.description ?? ''))])}
                onMouseEnter={() => setHoveredInput('description')}
                onMouseLeave={() => setHoveredInput(null)}
                onBlur={() => onFieldBlur('description')}
              />
              {errors.description ? (
                <p style={accountTableStyle.errorText}>{errors.description}</p>
              ) : null}
            </div>
          </div>
          {lastRow}
          {noteRows ? (
            <>
              {hideActionRow ? null : <div style={accountTableStyle.noteSplitRow}>
                <NoteSplitCell
                  label={isSaving ? 'Saving...' : noteRows.first[0]}
                  state={isSaving ? 'saving' : !isCreateLabel(submitLabel) && !hasUnsavedChanges ? 'noChange' : isEditMode && disableSubmit ? 'blocked' : 'idle'}
                  title={isCreateLabel(submitLabel) ? undefined : !hasUnsavedChanges ? 'No changes to Update' : submitLabel}
                  onPress={() => { if (!disableSubmit && isEditMode && !isSaving) formOf(tableRef.current)?.requestSubmit(); }}
                />
                <NoteSplitCell
                  label={noteRows.first[1]}
                  state={isRevertNoop ? 'noChange' : isEditMode && disableRevert ? 'blocked' : 'idle'}
                  title={disableRevert || !hasUnsavedChanges ? 'No changes to revert' : 'Revert all pending changes'}
                  onPress={() => { if (disableRevert || isRevertNoop) return; onRevert(); }}
                />
              </div>}
              {noteRows.removeRow ?? (noteRows.second ? <div style={accountTableStyle.noteRemoveRow(noteRows.removeDisabled)}>{noteRows.second}</div> : null)}
            </>
          ) : null}

          </div>

          {hideActions ? null : !connected ? (
            <div style={accountTableStyle.buttonRowOuter(!!belowButtons, false)}>{connectButton ?? null}</div>
          ) : noteRows ? null : (
            <div style={accountTableStyle.buttonRowOuter(!!belowButtons)}>
              {hideSaveButton ? null : (
                <AccountSaveButton submitLabel={submitLabel} isEditMode={isEditMode} isSaving={isSaving} hasUnsavedChanges={hasUnsavedChanges} disableSubmit={disableSubmit} />
              )}
              <button
                type="button"
                aria-disabled={disableRevert}
                style={accountTableStyle.button({ state: hoverTarget === 'revertChanges' ? (isRevertNoop ? 'blocked' : 'go') : isRevertNoop ? 'noChange' : isEditMode && disableRevert ? 'blocked' : 'idle' })}
                title={
                  disableRevert || !hasUnsavedChanges
                    ? 'No changes to revert'
                    : 'Revert all pending changes'
                }
                disabled={disableRevert}
                onClick={() => {
                  if (isRevertNoop) return;
                  onRevert();
                }}
                onMouseEnter={() => {
                  setHoverTarget('revertChanges');
                }}
                onMouseLeave={() => {
                  setHoverTarget(null);
                }}
              >
                {revertLabel}
              </button>
            </div>
          )}
          {footerInTable && !hideActions && !noteRows ? footer : null}
          {belowButtons}
        </div>

      {footerInTable ? null : footer}
    </>
  );
  return content;
}