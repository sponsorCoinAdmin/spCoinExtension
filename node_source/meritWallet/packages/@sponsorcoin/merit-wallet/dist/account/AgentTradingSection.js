// File: src/account/AgentTradingSection.tsx
// 2026-12-08 (owner): the agent account's trading record on the Account Details screen: its Zero X and 1inch API keys, the account that receives the fee on trades made through it, and the fee rate of each engine (a slider from 0 to 1%, the slippage panel's own look).
// The "Register as Agent" checkbox of the account table opens it (2026-12-08). Unchecking only hides it; saved settings stay. Every part of it is optional: whatever is left empty, a trade through this agent uses the platform's key and fee.
// Saving is signed by the agent account itself (the account service refuses anyone else); a key is never shown back, only whether one is saved.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { STATIC_INFO_ICON_URL } from '@sponsorcoin/spcoin-feeds/shared';
import React, { useEffect, useState } from 'react';
import { AGENT_FEE_MAX_RATE, AGENT_FEE_STEP } from '@sponsorcoin/spcoin-common/agent';
import { accountTableStyle, agentRowsStyle, ensureWalletPlaceholderCss, WALLET_PLACEHOLDER_CLASS } from '@sponsorcoin/spcoin-common/styles';
import { RadioRow } from '@sponsorcoin/spcoin-panels';
import AutoTextarea from './form/AutoTextarea';
import { loadAgentView, saveAgentRecord } from '@sponsorcoin/spcoin-exchange-engine';
const ENGINES = [{ id: 'zeroX', label: 'Zero X' }, { id: 'oneInch', label: '1inch' }];
/** Where an agent gets each engine's API key. */
const KEY_LINKS = { zeroX: { name: 'ZeroX', url: 'https://dashboard.0x.org' }, oneInch: { name: '1Inch', url: 'https://business.1inch.com/portal' } };
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const MAX_BPS = Math.round(AGENT_FEE_MAX_RATE * 10000);
const STEP_BPS = Math.round(AGENT_FEE_STEP * 10000);
const percent = (bps) => `${(bps / 100).toFixed(2)}%`;
const emptyDraft = (view) => ({
    feeBps: { zeroX: Math.round((view?.zeroXFeeRate ?? 0) * 10000), oneInch: Math.round((view?.oneInchFeeRate ?? 0) * 10000) },
    deposit: { zeroX: view?.zeroXDepositAccount ?? '', oneInch: view?.oneInchDepositAccount ?? '' },
    key: { zeroX: '', oneInch: '' },
    clearKey: { zeroX: false, oneInch: false },
});
/** 2026-12-11 (owner): an empty deposit starts as the account's own address (shown, and saved with the next save). */
const startDraft = (address, view) => {
    const d = emptyDraft(view);
    return { ...d, deposit: { zeroX: d.deposit.zeroX || address, oneInch: d.deposit.oneInch || address } };
};
export default function AgentTradingSection({ address, editable, signIn, activeAddress, open, apiRef, onPendingChange, rowOffset = 0 }) {
    const [view, setView] = useState(undefined);
    const [draft, setDraft] = useState(() => startDraft(address));
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    // 2026-12-11 (owner): two linked radios (at most one on, both may be off, off at the start): the selected engine's rows are the ones shown; the info marks show the notes
    const [engine, setEngine] = useState(null);
    const [infoOpen, setInfoOpen] = useState(false);
    const [feeInfoOpen, setFeeInfoOpen] = useState(false);
    useEffect(() => {
        let cancelled = false;
        setView(undefined);
        setDraft(startDraft(address));
        setMessage('');
        void loadAgentView(address).then((loaded) => {
            if (cancelled)
                return;
            setView(loaded);
            setDraft(startDraft(address, loaded));
        });
        return () => { cancelled = true; };
    }, [address]);
    const depositError = (engine) => {
        const value = draft.deposit[engine].trim();
        if (value && !ADDRESS.test(value))
            return 'Not a valid account address';
        if (draft.feeBps[engine] > 0 && !value)
            return 'A fee needs the account that receives it';
        return '';
    };
    const base = emptyDraft(view);
    // the filled-in address alone is not a change; it is saved along with the next one
    const depositChanged = (id) => {
        const now = draft.deposit[id].trim().toLowerCase();
        return now !== base.deposit[id].toLowerCase() && !(base.deposit[id] === '' && now === address.toLowerCase());
    };
    const changed = ENGINES.some(({ id }) => draft.feeBps[id] !== base.feeBps[id] || depositChanged(id) || draft.key[id].trim() !== '' || draft.clearKey[id]);
    const invalid = ENGINES.some(({ id }) => depositError(id) !== '');
    const save = async () => {
        setMessage('');
        setSaving(true);
        try {
            const fields = {};
            for (const { id } of ENGINES) {
                if (draft.feeBps[id] !== base.feeBps[id])
                    fields[`${id}FeeRate`] = draft.feeBps[id] / 10000;
                if (draft.deposit[id].trim().toLowerCase() !== base.deposit[id].toLowerCase())
                    fields[`${id}DepositAccount`] = draft.deposit[id].trim() || null;
                if (draft.key[id].trim())
                    fields[`${id}Key`] = draft.key[id].trim();
                else if (draft.clearKey[id])
                    fields[`${id}Key`] = null;
            }
            const { signerAddress, signMessage } = await signIn(address, activeAddress ?? address);
            if (signerAddress.toLowerCase() !== address.toLowerCase())
                throw new Error('Only this agent account can change its trading record.');
            const saved = await saveAgentRecord(address, fields, signMessage);
            setView(saved);
            setDraft(startDraft(address, saved));
            setMessage('Saved.');
            return true;
        }
        catch (err) {
            setMessage(err instanceof Error ? err.message : 'Could not save the agent record.');
            return false;
        }
        finally {
            setSaving(false);
        }
    };
    const pending = open && changed && !invalid;
    const saveRef = React.useRef(save);
    saveRef.current = save;
    useEffect(() => {
        if (apiRef)
            apiRef.current = open ? { pending, invalid: open && changed && invalid, save: () => saveRef.current() } : null;
        onPendingChange?.(pending);
        return () => { if (apiRef)
            apiRef.current = null; };
    });
    if (!open)
        return null;
    // 2026-12-09 (owner): the agent data is drawn as more rows of the account table (same label / value cells, alternating row colours), under the Revert Changes row. Every row is a grid child of that table, so each cell has its own colour.
    ensureWalletPlaceholderCss();
    let rowNo = rowOffset;
    const row = (key, label, value) => {
        const zebra = (rowNo++ % 2 === 0 ? 'a' : 'b');
        return (_jsxs("div", { style: accountTableStyle.contents, children: [_jsx("div", { style: agentRowsStyle.labelCell(zebra), children: label }), _jsx("div", { style: agentRowsStyle.valueCell(zebra), children: value })] }, key));
    };
    const wide = (key, content) => {
        const zebra = (rowNo++ % 2 === 0 ? 'a' : 'b');
        return _jsx("div", { style: accountTableStyle.wideRow(zebra), children: content }, key);
    };
    // the small "i" notation above the end of a label; pressing it shows or hides its note
    const infoMark = (id, label, isOpen, toggle) => (_jsx("button", { type: "button", id: id, "aria-label": label, title: label, onClick: toggle, style: agentRowsStyle.infoButton, children: _jsx("img", { src: STATIC_INFO_ICON_URL, alt: "", width: 7.7, height: 7.7, style: agentRowsStyle.infoImage(isOpen) }) }));
    return (_jsxs("div", { style: accountTableStyle.contents, id: "agent-trading-section", children: [_jsxs("div", { style: agentRowsStyle.feeHeader((rowNo++ % 2 === 0 ? 'a' : 'b')), children: [_jsxs("span", { style: agentRowsStyle.feeTitle, children: ["Trading Fee Management", infoMark('AGENT_FEE_INFO', 'About trading fees', infoOpen, () => setInfoOpen((o) => !o))] }), _jsxs("span", { style: agentRowsStyle.feeChoices, children: [_jsx(RadioRow, { toggle: true, label: "Zero X", name: "agent-fee-engine", value: "zeroX", active: engine === 'zeroX', title: "Show the Zero X trading fee rows", onSelect: () => { setEngine(engine === 'zeroX' ? null : 'zeroX'); setFeeInfoOpen(false); } }), _jsx(RadioRow, { toggle: true, label: "1Inch", name: "agent-fee-engine", value: "oneInch", active: engine === 'oneInch', title: "Show the 1inch trading fee rows", onSelect: () => { setEngine(engine === 'oneInch' ? null : 'oneInch'); setFeeInfoOpen(false); } })] })] }, "switches"), infoOpen ? wide('note', _jsx("div", { style: agentRowsStyle.note, children: "Everything here is optional. Anything left empty uses the platform's key and fee." })) : null, ENGINES.filter(({ id }) => id === engine).map(({ id, label }) => {
                const hasKey = id === 'zeroX' ? view?.hasZeroXKey : view?.hasOneInchKey;
                const err = depositError(id);
                return (_jsxs(React.Fragment, { children: [row(`${id}-key`, `${label} API Key`, (_jsxs("div", { style: agentRowsStyle.keyRow, children: [_jsx("input", { type: "password", autoComplete: "off", spellCheck: false, disabled: !editable || saving || draft.clearKey[id], value: draft.key[id], onChange: (e) => setDraft({ ...draft, key: { ...draft.key, [id]: e.target.value } }), placeholder: hasKey ? 'Saved (type to replace)' : 'Optional', title: `${label} API key: kept on the server, never shown again`, className: WALLET_PLACEHOLDER_CLASS.muted, style: agentRowsStyle.input(false) }), hasKey && editable ? (_jsx("button", { type: "button", style: agentRowsStyle.clear, disabled: saving, onClick: () => setDraft({ ...draft, key: { ...draft.key, [id]: '' }, clearKey: { ...draft.clearKey, [id]: !draft.clearKey[id] } }), children: draft.clearKey[id] ? 'Keep' : 'Clear' })) : null] }))), row(`${id}-deposit`, `${label} Deposit`, (_jsxs(_Fragment, { children: [_jsx(AutoTextarea, { spellCheck: false, disabled: !editable || saving, value: draft.deposit[id], onChange: (e) => setDraft({ ...draft, deposit: { ...draft.deposit, [id]: e.target.value } }), placeholder: "Account that receives the fee", title: `The account that receives the ${label} fee on trades made through this agent`, className: WALLET_PLACEHOLDER_CLASS.muted, style: agentRowsStyle.input(!!err, true) }), err ? _jsx("div", { style: agentRowsStyle.error, children: err }) : null] }))), row(`${id}-fee`, (_jsxs("span", { style: agentRowsStyle.feeTitle, children: [`${label} Fee: ${percent(draft.feeBps[id])}`, infoMark(`AGENT_${id}_FEE_INFO`, `About the ${label} fee`, feeInfoOpen, () => setFeeInfoOpen((o) => !o))] })), (_jsx("div", { style: agentRowsStyle.slider, children: _jsx("input", { type: "range", title: `${label} fee on trades made through this agent`, style: agentRowsStyle.sliderInput, min: 0, max: MAX_BPS, step: STEP_BPS, disabled: !editable || saving, value: draft.feeBps[id], onChange: (e) => setDraft({ ...draft, feeBps: { ...draft.feeBps, [id]: Number(e.target.value) } }) }) })))] }, id));
            }), feeInfoOpen && engine ? wide('fee-note', (_jsxs("div", { style: agentRowsStyle.note, children: ["The fee is the most an agent charges on a trade made through it, up to ", percent(MAX_BPS), ". It is shown to the trader before they confirm. Saving is signed by this account.", _jsx("div", { children: _jsxs("a", { href: KEY_LINKS[engine].url, target: "_blank", rel: "noreferrer", title: KEY_LINKS[engine].url, style: agentRowsStyle.keyLink, children: ["Get Your ", KEY_LINKS[engine].name, " Key Here"] }) })] }))) : null, message ? wide('message', _jsx("div", { style: message === 'Saved.' ? agentRowsStyle.note : agentRowsStyle.error, children: message })) : null] }));
}
