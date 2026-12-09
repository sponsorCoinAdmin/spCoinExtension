// File: src/account/AgentTradingSection.tsx
// 2026-12-08 (owner): the agent account's trading record on the Account Details screen: its Zero X and 1inch API keys, the account that receives the fee on trades made through it, and the fee rate of each engine (a slider from 0 to 1%, the slippage panel's own look).
// The "Register as Agent" checkbox of the account table opens it (2026-12-08). Unchecking only hides it; saved settings stay. Every part of it is optional: whatever is left empty, a trade through this agent uses the platform's key and fee.
// Saving is signed by the agent account itself (the account service refuses anyone else); a key is never shown back, only whether one is saved.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import React, { useEffect, useState } from 'react';
import { AGENT_FEE_MAX_RATE, AGENT_FEE_STEP } from '@sponsorcoin/spcoin-common/agent';
import { accountTableStyle, agentRowsStyle, ensureWalletPlaceholderCss, WALLET_PLACEHOLDER_CLASS } from '@sponsorcoin/spcoin-common/styles';
import { loadAgentView, saveAgentRecord } from '@sponsorcoin/spcoin-exchange-engine';
const ENGINES = [{ id: 'zeroX', label: 'Zero X' }, { id: 'oneInch', label: '1inch' }];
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
export default function AgentTradingSection({ address, editable, signIn, activeAddress, open, apiRef, onPendingChange }) {
    const [view, setView] = useState(undefined);
    const [draft, setDraft] = useState(() => emptyDraft());
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    useEffect(() => {
        let cancelled = false;
        setView(undefined);
        setDraft(emptyDraft());
        setMessage('');
        void loadAgentView(address).then((loaded) => {
            if (cancelled)
                return;
            setView(loaded);
            setDraft(emptyDraft(loaded));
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
    const changed = ENGINES.some(({ id }) => draft.feeBps[id] !== base.feeBps[id] || draft.deposit[id].trim().toLowerCase() !== base.deposit[id].toLowerCase() || draft.key[id].trim() !== '' || draft.clearKey[id]);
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
            setDraft(emptyDraft(saved));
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
    let rowNo = 0;
    const row = (key, label, value) => {
        const zebra = (rowNo++ % 2 === 0 ? 'a' : 'b');
        return (_jsxs("div", { style: accountTableStyle.contents, children: [_jsx("div", { style: accountTableStyle.label(zebra), children: label }), _jsx("div", { style: accountTableStyle.value(zebra), children: value })] }, key));
    };
    const wide = (key, content) => {
        const zebra = (rowNo++ % 2 === 0 ? 'a' : 'b');
        return _jsx("div", { style: accountTableStyle.wideRow(zebra), children: content }, key);
    };
    return (_jsxs("div", { style: accountTableStyle.contents, id: "agent-trading-section", children: [wide('note', _jsx("div", { style: agentRowsStyle.note, children: "Everything here is optional. Anything left empty uses the platform's key and fee." })), ENGINES.map(({ id, label }) => {
                const hasKey = id === 'zeroX' ? view?.hasZeroXKey : view?.hasOneInchKey;
                const err = depositError(id);
                return (_jsxs(React.Fragment, { children: [row(`${id}-key`, `${label} API Key`, (_jsxs("div", { style: agentRowsStyle.keyRow, children: [_jsx("input", { type: "password", autoComplete: "off", spellCheck: false, disabled: !editable || saving || draft.clearKey[id], value: draft.key[id], onChange: (e) => setDraft({ ...draft, key: { ...draft.key, [id]: e.target.value } }), placeholder: hasKey ? 'Saved (type to replace)' : 'Optional', title: `${label} API key: kept on the server, never shown again`, className: WALLET_PLACEHOLDER_CLASS.muted, style: agentRowsStyle.input(false) }), hasKey && editable ? (_jsx("button", { type: "button", style: agentRowsStyle.clear, disabled: saving, onClick: () => setDraft({ ...draft, key: { ...draft.key, [id]: '' }, clearKey: { ...draft.clearKey, [id]: !draft.clearKey[id] } }), children: draft.clearKey[id] ? 'Keep' : 'Clear' })) : null] }))), row(`${id}-deposit`, `${label} Deposit`, (_jsxs(_Fragment, { children: [_jsx("input", { type: "text", spellCheck: false, disabled: !editable || saving, value: draft.deposit[id], onChange: (e) => setDraft({ ...draft, deposit: { ...draft.deposit, [id]: e.target.value } }), placeholder: "Account that receives the fee", title: `The account that receives the ${label} fee on trades made through this agent`, className: WALLET_PLACEHOLDER_CLASS.muted, style: agentRowsStyle.input(!!err) }), err ? _jsx("div", { style: agentRowsStyle.error, children: err }) : null] }))), row(`${id}-fee`, `${label} Fee`, (_jsxs("div", { style: agentRowsStyle.slider, children: [_jsx("input", { type: "range", title: `${label} fee on trades made through this agent`, style: agentRowsStyle.sliderInput, min: 0, max: MAX_BPS, step: STEP_BPS, disabled: !editable || saving, value: draft.feeBps[id], onChange: (e) => setDraft({ ...draft, feeBps: { ...draft.feeBps, [id]: Number(e.target.value) } }) }), _jsx("div", { style: agentRowsStyle.sliderGap }), _jsxs("div", { style: agentRowsStyle.sliderFee, children: ["Fee:", _jsx("div", { children: percent(draft.feeBps[id]) })] })] })))] }, id));
            }), wide('fee-note', _jsxs("div", { style: agentRowsStyle.note, children: ["The fee is the most an agent charges on a trade made through it, up to ", percent(MAX_BPS), ". It is shown to the trader before they confirm. Saving is signed by this account."] })), message ? wide('message', _jsx("div", { style: message === 'Saved.' ? agentRowsStyle.note : agentRowsStyle.error, children: message })) : null] }));
}
