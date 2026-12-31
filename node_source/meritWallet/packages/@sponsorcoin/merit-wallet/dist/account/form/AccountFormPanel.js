// File: src/account/form/AccountFormPanel.tsx
//
// 2026-10-09 (docs/nodeSourceMigrationPlan.txt row 18) -- the account editor's form table (address, name, symbol, email, website, description, Save / Revert), moved from the web app's CreateAccountFormPanel so the web app and
// the extension show one editor. What only the web app has comes in through slots: the role chips, the Private Key row (one-time key or click-to-reveal with a password step-up), the Connect button and the modal that row opens.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { accountTableStyle, ensureWalletPlaceholderCss, copyHover, WALLET_PLACEHOLDER_CLASS, WALLET_CLASS, withColor } from '@sponsorcoin/spcoin-common/styles';
import { useState, useCallback, useEffect, useRef } from 'react';
import AccountSaveButton from './AccountSaveButton';
import NoteSplitCell from '../NoteSplitCell';
import AutoTextarea from './AutoTextarea';
import ContactCell from './ContactCell';
import { usePlatform } from '../../platform/platform';
import { useCopyFeedback } from '../../platform/useCopyFeedback';
import { Check } from 'lucide-react';
import { CONTACT_ROWS, defaultWebsiteAlias, ownPagePath, FIELD_PLACEHOLDERS, FIELD_TITLES, valueTone, VALUE_TONE_COLOR, getAbsoluteFieldError, isCreateLabel, shouldOpenLinkFromInputClick, toPreviewHref, } from './formHelpers';
import CopyIcon from './CopyIcon';
/** The form that holds the table: the Edit Account text row submits it, as the Edit Account button did. */
function formOf(element) {
    return element ? element.closest('form') : null;
}
export default function CreateAccountFormPanel({ idPrefix = '', formHeading = 'Account Meta Data', topRowContent, connected, publicKey, publicKeyLocked = false, roleTable, privateKeyRow, connectButton, footer, bare = false, formData, errors, descriptionTextareaRef, inputLocked, isLoading, loadingInputMessage, isSaving, isEditMode, submitLabel, hasUnsavedChanges, disableSubmit, disableRevert, isRevertNoop, errorValueDisplay = false, onPublicKeyChange, onPublicKeyBlur, onChange, onFieldBlur, onRevert, revertLabel = 'Revert Changes', hideSaveButton = false, aboveHeader, noteRows, hideActionRow = false, hideFields = false, headLabels, fieldPrefix, hideActions = false, optionalPlaceholders, baselineData, onContactChange, savesFromPopup, belowButtons, footerInTable = false, lastRow, }) {
    const [hoveredInput, setHoveredInput] = useState(null);
    const [hoveringLinkTextField, setHoveringLinkTextField] = useState(null);
    const tableRef = useRef(null);
    const [hoverTarget, setHoverTarget] = useState(null);
    const { copiedKey: copiedField, copy } = useCopyFeedback();
    const platform = usePlatform();
    const handleCopyAddress = useCallback(() => {
        if (!publicKey)
            return;
        copy(publicKey, 'address');
    }, [publicKey, copy]);
    const handleCopyField = useCallback((fieldName, value) => {
        if (!value)
            return;
        copy(value, fieldName);
    }, [copy]);
    useEffect(() => { ensureWalletPlaceholderCss(); }, []);
    const zebraA = 'a';
    const zebraB = 'b';
    const disconnectedInputMessage = 'Connection Required and input is prohibited until connection is established.';
    const disconnectedMetaMaskMessage = 'Wallet Connection Required';
    const lockedInputMessage = isLoading ? loadingInputMessage : disconnectedInputMessage;
    const isLoadingField = (fieldName) => isLoading && hoveredInput === fieldName;
    const fieldId = (fieldName) => `${idPrefix}${fieldName}`;
    const formFieldRows = [
        { label: 'Name', name: 'name', labelTitle: FIELD_TITLES.name },
        { label: 'Symbol', name: 'symbol', labelTitle: FIELD_TITLES.symbol },
        { label: fieldPrefix ? 'Email' : 'Email Address', name: 'email', labelTitle: FIELD_TITLES.email },
        { label: 'Website', name: 'website', labelTitle: FIELD_TITLES.website },
        { label: 'Phone', name: 'phone', labelTitle: FIELD_TITLES.phone },
    ];
    const content = (_jsxs(_Fragment, { children: [formHeading || topRowContent ? (_jsxs("div", { style: accountTableStyle.headingBox, children: [formHeading ? (_jsx("div", { style: accountTableStyle.headingGrid, children: _jsx("h2", { style: accountTableStyle.heading, children: formHeading }) })) : null, topRowContent ? _jsx("div", { style: accountTableStyle.topRow(!!formHeading), children: topRowContent }) : null] })) : null, _jsxs("div", { ref: tableRef, style: accountTableStyle.table({ footer: !!footer, bare, flatTop: !!aboveHeader }), "data-account-form-ready": isLoading ? 'false' : 'true', children: [aboveHeader, _jsxs("div", { style: accountTableStyle.fieldsWrap(hideFields), children: [_jsxs("div", { style: accountTableStyle.contents, children: [_jsx("div", { style: accountTableStyle.headName, children: headLabels?.name ?? 'Field Name' }), _jsxs("div", { style: accountTableStyle.headValue, children: [_jsx("span", { children: headLabels?.value ?? 'Value' }), roleTable] })] }), _jsxs("div", { style: accountTableStyle.contents, children: [_jsx("div", { style: accountTableStyle.label(zebraA), children: "Address" }), _jsxs("div", { style: accountTableStyle.value(zebraA), children: [_jsxs("div", { style: accountTableStyle.inputLine, children: [_jsx(AutoTextarea, { id: fieldId('publicKey'), name: "publicKey", value: connected ? publicKey : disconnectedMetaMaskMessage, readOnly: !connected || inputLocked || publicKeyLocked, placeholder: !connected
                                                            ? disconnectedMetaMaskMessage
                                                            : hoveredInput === 'publicKey'
                                                                ? FIELD_PLACEHOLDERS.publicKey
                                                                : 'Required', title: !connected
                                                            ? disconnectedMetaMaskMessage
                                                            : errors.publicKey
                                                                ? `Required for Code Account Operations | Error: ${errors.publicKey}`
                                                                : 'Required for Code Account Operations', className: WALLET_PLACEHOLDER_CLASS.required, style: accountTableStyle.input({ wrap: true, disconnected: !connected, valueError: errorValueDisplay, error: !!errors.publicKey, loading: isLoadingField('publicKey') }), onChange: onPublicKeyChange, onBlur: onPublicKeyBlur, onMouseEnter: () => setHoveredInput('publicKey'), onMouseLeave: () => setHoveredInput(null) }), connected && publicKey ? (_jsx("button", { type: "button", onClick: handleCopyAddress, title: "Copy address", style: accountTableStyle.copyButton, ...copyHover, children: copiedField === 'address' ? _jsx(Check, { style: accountTableStyle.copiedIcon }) : _jsx(CopyIcon, {}) })) : null] }), errors.publicKey ? (_jsx("p", { style: accountTableStyle.errorText, children: errors.publicKey })) : null] })] }), privateKeyRow ? privateKeyRow({ zebra: zebraB }) : null, formFieldRows.map(({ label, name, labelTitle }, index) => (_jsxs("div", { style: accountTableStyle.contents, children: [_jsx("div", { style: accountTableStyle.label((index + 2 + (privateKeyRow ? 1 : 0)) % 2 === 0 ? zebraB : zebraA), title: labelTitle, children: label }), _jsx("div", { className: WALLET_CLASS.editCell, style: accountTableStyle.value((index + 2 + (privateKeyRow ? 1 : 0)) % 2 === 0 ? zebraB : zebraA), children: (() => {
                                            const key = name;
                                            const href = toPreviewHref(key, String(formData[key] ?? ''));
                                            const isLinkField = key === 'email' || key === 'website';
                                            const absoluteFieldError = getAbsoluteFieldError(key, String(formData[key] ?? ''));
                                            const fieldError = absoluteFieldError ?? errors[key];
                                            const composedTitle = fieldError
                                                ? `${labelTitle} | Error: ${fieldError}`
                                                : labelTitle;
                                            const fieldValue = String(formData[key] ?? '');
                                            const showCopy = isLinkField && !!fieldValue;
                                            return (_jsxs(_Fragment, { children: [_jsxs("div", { style: accountTableStyle.inputLine, children: [(key === 'website' || key === 'email' || key === 'phone') && onContactChange ? (_jsx(ContactCell, { account: publicKey, id: fieldId(name), siteRole: "sponsor", kind: key, alias: String(formData[CONTACT_ROWS[key].aliasField] ?? ''), value: connected ? String(formData[key] ?? '') : '', visibility: CONTACT_ROWS[key].visibilityField ? formData[CONTACT_ROWS[key].visibilityField] : undefined, placeholder: optionalPlaceholders?.[key] ?? 'Optional', preset: key === 'website' ? { alias: defaultWebsiteAlias('sponsor', String(formData.symbol ?? ''), String(formData.name ?? '')), value: ownPagePath(publicKey, 'sponsor') } : undefined, tone: valueTone(false, String(formData[key] ?? ''), String(baselineData?.[key] ?? '')) === 'changed' || valueTone(false, String(formData[CONTACT_ROWS[key].aliasField] ?? ''), String(baselineData?.[CONTACT_ROWS[key].aliasField] ?? '')) === 'changed' ? 'changed' : 'plain', editable: connected && !inputLocked, saved: savesFromPopup ? { alias: String(baselineData?.[CONTACT_ROWS[key].aliasField] ?? ''), value: String(baselineData?.[key] ?? ''), visibility: CONTACT_ROWS[key].visibilityField ? String(baselineData?.[CONTACT_ROWS[key].visibilityField] ?? '') : undefined } : undefined, onConfirm: (change) => onContactChange(key, change) })) : (_jsx(AutoTextarea, { id: fieldId(name), name: name, value: connected ? formData[key] : '', onChange: onChange, readOnly: inputLocked, placeholder: hoveredInput === name ? inputLocked ? lockedInputMessage : FIELD_PLACEHOLDERS[key] : optionalPlaceholders?.[name] ?? 'Optional', title: composedTitle, className: WALLET_PLACEHOLDER_CLASS.plain, style: withColor(accountTableStyle.input({ wrap: true, valueError: errorValueDisplay, link: !!(isLinkField && href && hoveringLinkTextField === key), error: !!fieldError, loading: isLoadingField(name) }), VALUE_TONE_COLOR[valueTone(false, String(formData[key] ?? ''), String(baselineData?.[key] ?? ''))]), onClick: (e) => {
                                                                    // 2026-12-21 (owner: the website in a view-only table was not clickable): opening a link is not editing, so a locked (view-only) field opens its link too; only the cursor placement is left out
                                                                    if (!href)
                                                                        return;
                                                                    const clickedOnText = shouldOpenLinkFromInputClick(e.currentTarget, String(formData[key] ?? ''), e);
                                                                    if (!clickedOnText) {
                                                                        if (inputLocked)
                                                                            return;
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
                                                                    if (key === 'website' && platform.openSite)
                                                                        platform.openSite(href, { role: 'sponsor' });
                                                                    else
                                                                        platform.openUrl(href);
                                                                }, onMouseEnter: () => setHoveredInput(name), onMouseMove: (e) => {
                                                                    setHoveredInput(name);
                                                                    if (!href) {
                                                                        if (hoveringLinkTextField === key) {
                                                                            setHoveringLinkTextField(null);
                                                                        }
                                                                        return;
                                                                    }
                                                                    const overText = shouldOpenLinkFromInputClick(e.currentTarget, String(formData[key] ?? ''), e);
                                                                    setHoveringLinkTextField(overText ? key : null);
                                                                }, onMouseLeave: () => {
                                                                    setHoveredInput(null);
                                                                    if (hoveringLinkTextField === key) {
                                                                        setHoveringLinkTextField(null);
                                                                    }
                                                                }, onBlur: () => onFieldBlur(key) })), showCopy ? (_jsx("button", { type: "button", title: `Copy ${label}`, onClick: () => handleCopyField(name, fieldValue), style: accountTableStyle.copyButton, ...copyHover, children: copiedField === name ? _jsx(Check, { style: accountTableStyle.copiedIcon }) : _jsx(CopyIcon, {}) })) : null] }), fieldError ? (_jsx("p", { style: accountTableStyle.errorText, children: fieldError })) : null] }));
                                        })() })] }, name))), _jsxs("div", { className: WALLET_CLASS.editCell, style: accountTableStyle.descriptionRow(zebraB, !!lastRow || !!noteRows), children: [_jsx("div", { style: accountTableStyle.descriptionLabel, children: "Description:" }), _jsxs("div", { style: accountTableStyle.descriptionBox, children: [_jsx("textarea", { id: fieldId('description'), name: "description", ref: descriptionTextareaRef, value: connected ? formData.description : '', onChange: onChange, readOnly: inputLocked, rows: 1, placeholder: hoveredInput === 'description' ? inputLocked ? lockedInputMessage : FIELD_PLACEHOLDERS.description : optionalPlaceholders?.description ?? 'Optional', title: formData.description && errors.description ? `Account Description | Error: ${errors.description}` : 'Account Description', className: WALLET_PLACEHOLDER_CLASS.plain, style: withColor(accountTableStyle.input({ valueError: errorValueDisplay, tail: true, error: !!errors.description, loading: isLoadingField('description') }), VALUE_TONE_COLOR[valueTone(false, String(formData.description ?? ''), String(baselineData?.description ?? ''))]), onMouseEnter: () => setHoveredInput('description'), onMouseLeave: () => setHoveredInput(null), onBlur: () => onFieldBlur('description') }), errors.description ? (_jsx("p", { style: accountTableStyle.errorText, children: errors.description })) : null] })] }), lastRow, noteRows ? (_jsxs(_Fragment, { children: [hideActionRow ? null : _jsxs("div", { style: accountTableStyle.noteSplitRow, children: [_jsx(NoteSplitCell, { label: isSaving ? 'Saving...' : noteRows.first[0], state: isSaving ? 'saving' : !isCreateLabel(submitLabel) && !hasUnsavedChanges ? 'noChange' : isEditMode && disableSubmit ? 'blocked' : 'idle', title: isCreateLabel(submitLabel) ? undefined : !hasUnsavedChanges ? 'No changes to Update' : submitLabel, onPress: () => { if (!disableSubmit && isEditMode && !isSaving)
                                                    formOf(tableRef.current)?.requestSubmit(); } }), _jsx(NoteSplitCell, { label: noteRows.first[1], state: isRevertNoop ? 'noChange' : isEditMode && disableRevert ? 'blocked' : 'idle', title: disableRevert || !hasUnsavedChanges ? 'No changes to revert' : 'Revert all pending changes', onPress: () => { if (disableRevert || isRevertNoop)
                                                    return; onRevert(); } })] }), noteRows.removeRow ?? (noteRows.second ? _jsx("div", { style: accountTableStyle.noteRemoveRow(noteRows.removeDisabled), children: noteRows.second }) : null)] })) : null] }), hideActions ? null : !connected ? (_jsx("div", { style: accountTableStyle.buttonRowOuter(!!belowButtons, false), children: connectButton ?? null })) : noteRows ? null : (_jsxs("div", { style: accountTableStyle.buttonRowOuter(!!belowButtons), children: [hideSaveButton ? null : (_jsx(AccountSaveButton, { submitLabel: submitLabel, isEditMode: isEditMode, isSaving: isSaving, hasUnsavedChanges: hasUnsavedChanges, disableSubmit: disableSubmit })), _jsx("button", { type: "button", "aria-disabled": disableRevert, style: accountTableStyle.button({ state: hoverTarget === 'revertChanges' ? (isRevertNoop ? 'blocked' : 'go') : isRevertNoop ? 'noChange' : isEditMode && disableRevert ? 'blocked' : 'idle' }), title: disableRevert || !hasUnsavedChanges
                                    ? 'No changes to revert'
                                    : 'Revert all pending changes', disabled: disableRevert, onClick: () => {
                                    if (isRevertNoop)
                                        return;
                                    onRevert();
                                }, onMouseEnter: () => {
                                    setHoverTarget('revertChanges');
                                }, onMouseLeave: () => {
                                    setHoverTarget(null);
                                }, children: revertLabel })] })), footerInTable && !hideActions && !noteRows ? footer : null, belowButtons] }), footerInTable ? null : footer] }));
    return content;
}
