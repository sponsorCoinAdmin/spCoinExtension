// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/ContactDialog.tsx
//
// 2026-12-27 / 2026-12-28 (owner): the popup of the Website, Email and Phone rows ("Edit Web Site Link", "Edit Email", "Edit Phone"), drawn like the wallet's other popups (popupStyle): an alias (the words the value is shown as) and the value
// itself; the Email and Phone ones also carry the Public / Private radio buttons (the same RadioRow the account types use). Confirm hands the three back; the host's form holds them until the account is saved. Host-independent.
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { dialogStyle, popupStyle } from '@sponsorcoin/spcoin-common/styles';
import { usePanelTree, usePanelVisible } from '@sponsorcoin/spcoin-exchange-engine';
import { AccountAvatar, RadioRow } from '@sponsorcoin/spcoin-panels';
import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import DialogPortal from './DialogPortal';
import { CONTACT_ROWS, VALUE_TONE_COLOR, isValidContact, joinPhone, phonePartsError, splitPhone } from './account/form/formHelpers';
import { PanelPopupHost, panelPopupStore } from './panelPopupStore';
import { usePlatform } from './platform/platform';
/** True from start() until the page asked for says it is shown (60 s at most), and no shorter than `minMs`. */
function useShownWait(minMs) {
    const platform = usePlatform();
    const [waiting, setWaiting] = useState(false);
    const stop = useRef(undefined);
    useEffect(() => () => stop.current?.(), []);
    useEffect(() => {
        if (!waiting)
            return undefined;
        const limit = setTimeout(() => setWaiting(false), 60000);
        return () => clearTimeout(limit);
    }, [waiting]);
    const start = () => {
        stop.current?.();
        if (!platform.onSiteLoaded)
            return;
        const from = Date.now();
        let timer;
        setWaiting(true);
        const off = platform.onSiteLoaded(() => { timer = setTimeout(() => setWaiting(false), Math.max(0, minMs - (Date.now() - from))); });
        stop.current = () => { off(); clearTimeout(timer); };
    };
    return [waiting, start];
}
export default function ContactDialog({ kind, alias, value, visibility, preset, saved, onConfirm, heading, onOpen, onCreate, onSave, onClose, saving = false, typeName = 'Page', account }) {
    const row = CONTACT_ROWS[kind];
    const [aliasValue, setAliasValue] = useState(alias);
    const [editing, setEditing] = useState(false);
    const [valueValue, setValueValue] = useState(value);
    const [shown, setShown] = useState(visibility === 'public' ? 'public' : 'private');
    // 2026-12-28 (owner): a phone number is entered in separate boxes and kept as one text
    const [parts, setParts] = useState(() => splitPhone(value));
    const isPhone = kind === 'phone';
    const trimmed = isPhone ? joinPhone(parts) : valueValue.trim();
    const error = isPhone ? phonePartsError(parts) : trimmed && !isValidContact(kind, trimmed) ? row.invalid : '';
    const setPart = (key, max) => (e) => setParts((prev) => ({ ...prev, [key]: e.target.value.replace(/\D/g, '').slice(0, max) }));
    // 2026-12-31 (owner): the link above opens the page, so the website popup's button only saves, and waits for a change
    const changed = !!saved && (aliasValue.trim() !== saved.alias.trim() || trimmed !== saved.value.trim() || (!!row.visibilityField && !!trimmed && shown !== (saved.visibility === 'public' ? 'public' : 'private')));
    // 2026-12-30 (owner): a website is shown as one link, its alias leading to its address; "Add <type> URL" opens the two boxes
    const linked = !!onOpen && !isPhone && !editing && !!trimmed && !error;
    // what "Revert Changes" puts back: the alias and URL as they were when the boxes were opened
    const [before, setBefore] = useState({ alias, value });
    // 2026-12-31 (owner): in a wallet the website, email and phone popups open in the message panel, on the screen stack (Back closes it)
    const inPanel = useContext(PanelPopupHost);
    const { openPanel, closePanel } = usePanelTree();
    const panelVisible = usePanelVisible('MESSAGE_PANEL');
    const popup = useSyncExternalStore(panelPopupStore.subscribe, panelPopupStore.getSnapshot, panelPopupStore.getServerSnapshot);
    const owner = useRef({});
    const shownInPanel = useRef(false);
    const title = heading ?? row.title;
    useEffect(() => {
        if (!inPanel)
            return undefined;
        const me = owner.current;
        panelPopupStore.open(me, title);
        openPanel('MESSAGE_PANEL', 'ContactDialog:open');
        return () => panelPopupStore.release(me);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [inPanel]);
    // Back took it off the stack
    useEffect(() => {
        if (panelVisible)
            shownInPanel.current = true;
        else if (shownInPanel.current)
            onClose();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [panelVisible]);
    // its own buttons take it off the stack BEFORE they act, so what they open (the save's approval) goes on top of the screen it came from
    const leave = () => {
        if (!inPanel)
            return;
        shownInPanel.current = false;
        panelPopupStore.release(owner.current);
        closePanel('NAV_POP:ContactDialog:close');
    };
    // 2026-12-31 (owner): leaving with something not saved asks "Save site?" (Yes saves, No leaves). The popup is left by Return; a browser Back asks the same
    const question = kind === 'website' ? 'Save site?' : 'Save changes?';
    const [warning, setWarning] = useState(false);
    const unsaved = saved ? changed : aliasValue.trim() !== alias.trim() || trimmed !== value.trim();
    useEffect(() => {
        // while Save flashes (saving, or a page or site loading), Back does nothing
        if (inPanel)
            panelPopupStore.guardBack(owner.current, () => { if (locked)
                return true; if (!unsaved || warning)
                return false; setWarning(true); return true; });
    });
    // 2026-12-31 (owner): under the mouse, the Back arrow (Return in a dialog) warns of what is not saved
    const leaveWarning = unsaved ? `Warning: ${kind === 'website' ? 'site' : 'changes'} not saved\nReturn anyway` : undefined;
    useEffect(() => { if (inPanel)
        panelPopupStore.setBackTitle(owner.current, leaveWarning); }, [inPanel, leaveWarning, popup?.owner]);
    // 2026-12-31 (owner): the two URL buttons turn green under the mouse, like Save
    const [over, setOver] = useState('');
    const pairHover = (name) => ({ onMouseEnter: () => setOver(name), onMouseLeave: () => setOver(''), style: popupStyle.pairButtonAt(over === name) });
    // 2026-12-31 (owner): a site kept on our server is flagged as made or not; an outside address cannot be checked and has no flag
    const platform = usePlatform();
    const [site, setSite] = useState();
    // 2026-12-31 (owner): on opening, Save reads "Loading <type> Data" until it is known whether the account's page (its index.html) is there, and nothing takes input meanwhile
    const [loadingData, setLoadingData] = useState(() => kind === 'website' && !!saved && !!value.trim() && !!platform.siteExists);
    useEffect(() => {
        if (!loadingData)
            return undefined;
        // a server that never answers does not keep the popup shut
        const limit = setTimeout(() => setLoadingData(false), 15000);
        return () => clearTimeout(limit);
    }, [loadingData]);
    useEffect(() => {
        if (kind !== 'website' || !trimmed || !platform.siteExists)
            return undefined;
        let cancelled = false;
        const timer = setTimeout(() => { void platform.siteExists(trimmed).then((exists) => { if (!cancelled) {
            setSite({ url: trimmed, exists });
            setLoadingData(false);
        } }); }, 250);
        return () => { cancelled = true; clearTimeout(timer); };
    }, [kind, trimmed, platform]);
    const siteState = site && site.url === trimmed ? site.exists : undefined;
    const newSite = siteState === false;
    // 2026-12-31 (owner): "Create New <type> Site" makes the missing page from the standard skeleton, for the account's own address on this server only
    // (links saved before 2026-12-31 name the index.html)
    const ownPage = !!account && trimmed.toLowerCase().replace(/\/index\.html$/, '') === `/websites/accounts/${typeName.toLowerCase()}s/${account.toLowerCase()}`;
    const canCreate = !!saved && newSite && ownPage && !!platform.createSite;
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState('');
    // 2026-12-31 (owner): with the page there and nothing to save, the button reads "Edit <type> Site" and opens it in the builder
    const canEdit = kind === 'website' && !!saved && !changed && siteState === true && !!onCreate;
    const idle = !!saved && !changed && !canCreate && !canEdit;
    // 2026-12-31 (owner): after a click on the link, Save reads "Loading <type> Site" until the site has arrived (at least a second, so it can be read)
    const [siteLoading, waitForSite] = useShownWait(1000);
    const openLink = () => { if (locked)
        return; waitForSite(); onOpen?.(trimmed); };
    // 2026-12-31 (owner): Save reads "Saving Site" in pulsing orange until the account holds the change, and turns green under the mouse
    const busy = saving && changed;
    const saveRef = useRef(null);
    // 2026-12-31 (owner): "Edit <type> Page" stays on this screen; until the page says it is shown, Save reads "Loading <type> Page" in pulsing red and nothing takes input. Pressed again it brings the open page to the front
    const [pageLoading, waitForPage] = useShownWait(1000);
    const openPage = () => { waitForPage(); onCreate?.(); };
    // 2026-12-31 (owner): while Save flashes, orange or red, the popup is modal
    const locked = loadingData || busy || creating || siteLoading || pageLoading;
    useEffect(() => {
        if (!loadingData && !busy && !creating && !siteLoading && !pageLoading)
            return undefined;
        const pulse = saveRef.current?.animate?.([{ opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }], { duration: 1100, iterations: Infinity });
        return () => pulse?.cancel();
    }, [loadingData, busy, creating, siteLoading, pageLoading]);
    const changeNow = () => ({ alias: aliasValue.trim(), value: trimmed, ...(row.visibilityField ? { visibility: shown } : {}) });
    // 2026-12-31 (owner): "Close <type> URL" saves the alias and link only, when they changed; it never makes or opens the page (index.html)
    const saveLink = () => { if (error || !saved || !changed)
        return; leave(); onSave?.(changeNow()); };
    // the panel shares its scroll with the screen under it: the popup starts at its top
    const formRef = useRef(null);
    useEffect(() => { if (inPanel)
        formRef.current?.scrollIntoView?.({ block: 'start' }); }, [inPanel, popup?.slot]);
    const content = (_jsxs("form", { ref: formRef, style: inPanel ? popupStyle.panel : popupStyle.card, onSubmit: (e) => {
            e.preventDefault();
            // 2026-12-28: a portal's events still travel up the React tree, so without this the popup's submit reached the account form around its pencil and saved the account before this Confirm had set anything
            e.stopPropagation();
            if (error || locked)
                return;
            const change = changeNow();
            if (idle)
                return;
            if (canEdit) {
                openPage();
                return;
            }
            // the account is saved only when the link or alias differs from what it holds
            const finish = () => { if (saved && !changed)
                return; leave(); if (saved)
                onSave?.(change);
            else
                onConfirm(change); };
            if (!canCreate) {
                finish();
                return;
            }
            setCreating(true);
            setCreateError('');
            void platform.createSite(account, typeName).then((made) => {
                setCreating(false);
                if (!made) {
                    setCreateError('The site was not made.');
                    return;
                }
                setSite({ url: trimmed, exists: true });
                finish();
            });
        }, children: [locked ? _jsx("div", { style: popupStyle.modalCover, "aria-hidden": "true", onClick: (e) => e.stopPropagation() }) : null, _jsxs("fieldset", { disabled: locked, "aria-busy": locked, style: popupStyle.modalFields, children: [inPanel ? null : _jsx("p", { style: popupStyle.title, children: title }), warning ? (_jsxs("div", { role: "alertdialog", "aria-label": question, style: popupStyle.card, children: [_jsx("p", { style: popupStyle.title, children: question }), _jsx("button", { type: "button", title: "Save and stay on this page", disabled: !!error, onClick: () => { setWarning(false); formRef.current?.requestSubmit(); }, style: dialogStyle.primaryButton(!!error), children: "Yes" }), _jsx("button", { type: "button", title: "Leave without saving", onClick: () => { leave(); onClose(); }, style: popupStyle.cancelButton, children: "No" })] })) : null, onOpen && !isPhone && trimmed && !error ? (_jsxs("div", { style: popupStyle.linkBlock, children: [_jsxs("div", { style: popupStyle.linkRow, children: [account ? _jsx(AccountAvatar, { account: { address: account }, mode: typeName === 'Recipient' ? 'RECIPIENT_ACCOUNT' : typeName === 'Agent' ? 'AGENT_ACCOUNT' : 'SPONSOR_ACCOUNT', className: "", style: popupStyle.linkAvatar }) : null, _jsx("div", { style: popupStyle.linkColumn, children: _jsx("div", { style: popupStyle.plainLink, children: _jsx("span", { role: "link", tabIndex: 0, title: newSite ? 'This site does not exist yet: create it' : trimmed, onClick: openLink, onKeyDown: (e) => { if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    openLink();
                                                } }, style: popupStyle.linkWords(VALUE_TONE_COLOR.plain), children: aliasValue.trim() || trimmed }) }) })] }), siteState === undefined ? null : _jsx("span", { style: popupStyle.linkHeading, children: siteState ? 'Test site exists' : "Test site doesn't exist" })] })) : null, onOpen && !isPhone ? (_jsxs("div", { style: popupStyle.pairRow, children: [_jsxs("button", { type: "button", title: linked ? 'Type or paste the address of a page' : 'Close the boxes, saving a changed alias or link', disabled: !linked && !!error, onClick: () => { setBefore({ alias: aliasValue, value: valueValue }); setEditing(linked); if (!linked)
                                    saveLink(); }, ...pairHover('url'), children: [linked ? 'Edit' : 'Close', " ", typeName, " URL"] }), editing ? _jsx("button", { type: "button", title: "Put the alias and URL back and close the boxes", onClick: () => { setAliasValue(before.alias); setValueValue(before.value); setEditing(false); }, ...pairHover('page'), children: "Revert Changes" }) : onCreate ? _jsxs("button", { type: "button", title: "Build a page for this account", onClick: openPage, ...pairHover('page'), children: ["Edit ", typeName, " Page"] }) : null] })) : null, linked ? null : (_jsxs("label", { style: popupStyle.fieldRow, children: [_jsx("span", { style: popupStyle.fieldFront, children: "Alias" }), _jsx("span", { style: popupStyle.fieldBody, children: _jsx("input", { autoFocus: !onOpen, placeholder: row.aliasLabel, "aria-label": row.aliasLabel, title: row.aliasLabel, value: aliasValue, onChange: (e) => setAliasValue(e.target.value), style: popupStyle.input }) })] })), isPhone ? (_jsxs("div", { style: popupStyle.boxRow, children: [_jsx("input", { placeholder: "+1", "aria-label": "Country Code", title: "Country Code (1 for the US and Canada)", inputMode: "numeric", value: parts.country, onChange: setPart('country', 3), style: popupStyle.box(2) }), _jsx("input", { placeholder: "Area", "aria-label": "Area Code", title: "Area Code", inputMode: "numeric", value: parts.area, onChange: setPart('area', 5), style: popupStyle.box(3) }), _jsx("input", { placeholder: "Exch", "aria-label": "Exchange", title: "Exchange (the first three digits of the local number)", inputMode: "numeric", value: parts.exchange, onChange: setPart('exchange', 4), style: popupStyle.box(3) }), _jsx("input", { placeholder: "Line", "aria-label": "Line Number", title: "Line Number (the last four digits)", inputMode: "numeric", value: parts.line, onChange: setPart('line', 8), style: popupStyle.box(3) }), _jsx("input", { placeholder: "Ext", "aria-label": "Extension", title: "Extension (optional)", inputMode: "numeric", value: parts.extension, onChange: setPart('extension', 6), style: popupStyle.box(2) })] })) : onOpen ? (
                    // 2026-12-30 (owner): "Add <type> URL" shows the box to type in, and "Create <type> URL" builds a page
                    linked ? null : (_jsxs("div", { style: popupStyle.fieldRow, children: [_jsx("span", { style: popupStyle.fieldFront, children: "URL" }), _jsx("div", { style: popupStyle.fieldBody, children: _jsx("input", { autoFocus: editing, placeholder: row.valueLabel, "aria-label": row.valueLabel, title: row.valueLabel, value: valueValue, onChange: (e) => { setEditing(true); setValueValue(e.target.value); }, style: popupStyle.input }) })] }))) : (_jsx("input", { placeholder: row.valueLabel, "aria-label": row.valueLabel, title: row.valueLabel, value: valueValue, onChange: (e) => setValueValue(e.target.value), style: popupStyle.input })), row.visibilityField ? (_jsxs("p", { style: popupStyle.warning, children: ["Never use a personal ", kind === 'email' ? 'email address' : 'phone number', ": use one made for this account.", ' ', "Hidden leaves it blank in the public copy and in other wallets; only the account's owner can click to show it. It is still saved in the account's main record on the server, so anyone who can read that record can read it.", ' ', "Public shows it to everyone."] })) : null, row.visibilityField ? (_jsxs("div", { role: "radiogroup", "aria-label": "Who can see it", style: popupStyle.radioRow, children: [_jsx(RadioRow, { label: "Public", active: shown === 'public', name: `${kind}-visibility`, value: "public", title: `Show the ${kind} to other people`, onSelect: () => setShown('public') }), _jsx(RadioRow, { label: "Hidden", active: shown === 'private', name: `${kind}-visibility`, value: "private", title: `Keep the ${kind} to the owner`, onSelect: () => setShown('private') })] })) : null, error || createError ? _jsx("p", { style: dialogStyle.error, children: error || createError }) : null, _jsxs("div", { style: popupStyle.pairRow, children: [_jsx("button", { type: "submit", ref: saveRef, disabled: loadingData || busy || creating || pageLoading || !!error || idle, onMouseEnter: () => setOver('save'), onMouseLeave: () => setOver(''), style: popupStyle.saveButton(!!error || idle, loadingData || busy || creating || siteLoading, over === 'save' && !error && !idle, pageLoading), children: pageLoading ? `Loading ${typeName} Page` : !saved ? 'Confirm' : loadingData ? `Loading ${typeName} Data` : creating ? `Creating ${typeName} Site` : busy ? (kind === 'website' ? 'Saving Site' : 'Saving') : siteLoading ? `Loading ${typeName} Site` : kind !== 'website' ? 'Save' : canCreate ? `Create New ${typeName} Site` : canEdit ? `Edit ${typeName} Site` : `Save ${typeName} Site` }), inPanel ? null : (_jsx("button", { type: "button", title: leaveWarning, onClick: () => { if (unsaved) {
                                    setWarning(true);
                                    formRef.current?.scrollIntoView?.({ block: 'start' });
                                    return;
                                } leave(); onClose(); }, style: popupStyle.returnButton, children: "Return" }))] }), preset ? (
                    // 2026-12-28 (owner): "Set default" puts the standard alias ("$Symbol: $Name") and link back; unticking brings back what the row had
                    _jsxs("label", { style: popupStyle.checkRow, title: "Use the standard alias ($Symbol: $Name) and link", children: [_jsx("input", { type: "checkbox", id: `EDIT_${kind.toUpperCase()}_SET_DEFAULT`, checked: aliasValue === preset.alias && valueValue === preset.value, onChange: (e) => { if (e.target.checked) {
                                    setAliasValue(preset.alias);
                                    setValueValue(preset.value);
                                }
                                else {
                                    setAliasValue(alias === preset.alias ? '' : alias);
                                    setValueValue(value === preset.value ? '' : value);
                                } } }), "Set default"] })) : null] })] }));
    const id = `EDIT_${kind.toUpperCase()}_DIALOG`;
    if (inPanel)
        return popup?.owner === owner.current && popup.slot ? createPortal(_jsx("div", { id: id, onClick: (e) => e.stopPropagation(), children: content }), popup.slot) : null;
    return (_jsx(DialogPortal, { children: _jsx("div", { id: id, role: "dialog", "aria-modal": "true", style: dialogStyle.backdrop, onClick: (e) => e.stopPropagation(), children: content }) }));
}
