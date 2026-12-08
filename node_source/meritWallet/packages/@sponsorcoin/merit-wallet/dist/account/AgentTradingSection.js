// File: src/account/AgentTradingSection.tsx
// 2026-12-08 (owner): the agent account's trading record on the Account Details screen: its Zero X and 1inch API keys, the account that receives the fee on trades made through it, and the fee rate of each engine (a slider from 0 to 1%, the slippage panel's own look).
// An "Agent" checkbox opens it: a section of its own that starts closed (open when the account already has agent settings saved). Unchecking only hides it; saved settings stay. Every part of it is optional: whatever is left empty, a trade through this agent uses the platform's key and fee.
// Saving is signed by the agent account itself (the account service refuses anyone else); a key is never shown back, only whether one is saved.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { AGENT_FEE_MAX_RATE, AGENT_FEE_STEP } from '@sponsorcoin/spcoin-common/agent';
import { agentTradingClass, configSlippagePanelClass } from '@sponsorcoin/spcoin-common/styles';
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
export default function AgentTradingSection({ address, editable, signIn, activeAddress }) {
    const [view, setView] = useState(undefined);
    const [draft, setDraft] = useState(() => emptyDraft());
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [open, setOpen] = useState(false);
    useEffect(() => {
        let cancelled = false;
        setView(undefined);
        setDraft(emptyDraft());
        setMessage('');
        setOpen(false);
        void loadAgentView(address).then((loaded) => {
            if (cancelled)
                return;
            setView(loaded);
            setDraft(emptyDraft(loaded));
            if (loaded && (loaded.hasZeroXKey || loaded.hasOneInchKey || loaded.zeroXFeeRate || loaded.oneInchFeeRate || loaded.zeroXDepositAccount || loaded.oneInchDepositAccount))
                setOpen(true);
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
        }
        catch (err) {
            setMessage(err instanceof Error ? err.message : 'Could not save the agent record.');
        }
        finally {
            setSaving(false);
        }
    };
    return (_jsxs("div", { className: agentTradingClass.section, id: "agent-trading-section", children: [_jsxs("label", { className: agentTradingClass.header, title: "Optional: this account's own API keys, fee accounts and fee rates for trades made through it", htmlFor: "agent-trading-checkbox", children: [_jsxs("span", { children: ["Agent ", _jsx("span", { className: agentTradingClass.optional, children: "(optional trading settings)" })] }), _jsx("input", { type: "checkbox", id: "agent-trading-checkbox", className: agentTradingClass.checkbox, checked: open, onChange: (e) => setOpen(e.target.checked) })] }), open ? _jsxs(_Fragment, { children: [_jsx("div", { className: agentTradingClass.note, children: "Everything here is optional. Anything left empty uses the platform's key and fee." }), ENGINES.map(({ id, label }) => {
                        const hasKey = id === 'zeroX' ? view?.hasZeroXKey : view?.hasOneInchKey;
                        const err = depositError(id);
                        return (_jsxs("div", { className: "flex flex-col gap-[6px]", children: [_jsx("div", { className: agentTradingClass.engine, children: label }), _jsxs("div", { className: agentTradingClass.keyRow, children: [_jsx("input", { type: "password", autoComplete: "off", spellCheck: false, disabled: !editable || saving || draft.clearKey[id], value: draft.key[id], onChange: (e) => setDraft({ ...draft, key: { ...draft.key, [id]: e.target.value } }), placeholder: hasKey ? `${label} API key saved (type to replace)` : `${label} API key`, title: `${label} API key: kept on the server, never shown again`, className: agentTradingClass.input }), hasKey && editable ? (_jsx("button", { type: "button", className: agentTradingClass.clear, disabled: saving, onClick: () => setDraft({ ...draft, key: { ...draft.key, [id]: '' }, clearKey: { ...draft.clearKey, [id]: !draft.clearKey[id] } }), children: draft.clearKey[id] ? 'Keep' : 'Clear' })) : null] }), _jsx("input", { type: "text", spellCheck: false, disabled: !editable || saving, value: draft.deposit[id], onChange: (e) => setDraft({ ...draft, deposit: { ...draft.deposit, [id]: e.target.value } }), placeholder: `${label} deposit account (receives the fee)`, title: `The account that receives the ${label} fee on trades made through this agent`, className: err ? agentTradingClass.inputError : agentTradingClass.input }), err ? _jsx("div", { className: agentTradingClass.error, children: err }) : null, _jsxs("div", { className: configSlippagePanelClass.divCONFIGSLIPPAGEPANEL, children: [_jsx("input", { type: "range", title: `${label} fee on trades made through this agent`, className: configSlippagePanelClass.input, min: 0, max: MAX_BPS, step: STEP_BPS, disabled: !editable || saving, value: draft.feeBps[id], onChange: (e) => setDraft({ ...draft, feeBps: { ...draft.feeBps, [id]: Number(e.target.value) } }) }), _jsx("div", { className: configSlippagePanelClass.div }), _jsxs("div", { className: configSlippagePanelClass.div2, children: ["Fee:", _jsx("div", { children: percent(draft.feeBps[id]) })] })] })] }, id));
                    }), _jsxs("div", { className: agentTradingClass.note, children: ["The fee is the most an agent charges on a trade made through it, up to ", percent(MAX_BPS), ". It is shown to the trader before they confirm. Saving is signed by this account."] }), editable ? _jsx("button", { type: "button", className: agentTradingClass.save, disabled: !changed || invalid || saving, onClick: () => void save(), children: saving ? 'Saving...' : 'Save Agent Trading' }) : null, message ? _jsx("div", { className: message === 'Saved.' ? agentTradingClass.note : agentTradingClass.error, children: message }) : null] }) : null] }));
}
