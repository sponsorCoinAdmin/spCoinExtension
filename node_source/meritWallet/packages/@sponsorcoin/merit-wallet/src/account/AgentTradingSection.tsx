// File: src/account/AgentTradingSection.tsx
// 2026-12-08 (owner): the agent account's trading record on the Account Details screen: its Zero X and 1inch API keys, the account that receives the fee on trades made through it, and the fee rate of each engine (a slider from 0 to 1%, the slippage panel's own look).
// An "Agent" checkbox opens it: a section of its own that starts closed (open when the account already has agent settings saved). Unchecking only hides it; saved settings stay. Every part of it is optional: whatever is left empty, a trade through this agent uses the platform's key and fee.
// Saving is signed by the agent account itself (the account service refuses anyone else); a key is never shown back, only whether one is saved.
'use client';

import { useEffect, useState } from 'react';
import { AGENT_FEE_MAX_RATE, AGENT_FEE_STEP, type AgentFieldsUpdate, type AgentPublicView } from '@sponsorcoin/spcoin-common/agent';
import { agentTradingClass, configSlippagePanelClass } from '@sponsorcoin/spcoin-common/styles';
import { loadAgentView, saveAgentRecord } from '@sponsorcoin/spcoin-exchange-engine';

type Engine = 'zeroX' | 'oneInch';
const ENGINES: { id: Engine; label: string }[] = [{ id: 'zeroX', label: 'Zero X' }, { id: 'oneInch', label: '1inch' }];
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const MAX_BPS = Math.round(AGENT_FEE_MAX_RATE * 10_000);
const STEP_BPS = Math.round(AGENT_FEE_STEP * 10_000);
const percent = (bps: number) => `${(bps / 100).toFixed(2)}%`;

interface Draft { feeBps: Record<Engine, number>; deposit: Record<Engine, string>; key: Record<Engine, string>; clearKey: Record<Engine, boolean> }
const emptyDraft = (view?: AgentPublicView): Draft => ({
  feeBps: { zeroX: Math.round((view?.zeroXFeeRate ?? 0) * 10_000), oneInch: Math.round((view?.oneInchFeeRate ?? 0) * 10_000) },
  deposit: { zeroX: view?.zeroXDepositAccount ?? '', oneInch: view?.oneInchDepositAccount ?? '' },
  key: { zeroX: '', oneInch: '' },
  clearKey: { zeroX: false, oneInch: false },
});

export interface AgentTradingSectionProps {
  /** The agent account whose record this is. */
  address: string;
  /** May this wallet sign for the account now? When false the section is read-only. */
  editable: boolean;
  /** The host's sign-in for the account: resolves its address and personal_sign. */
  signIn(target: string, active: string): Promise<{ signerAddress: string; signMessage(message: string): Promise<string> }>;
  /** The connected / signing account, when the host has one. */
  activeAddress?: string;
}

export default function AgentTradingSection({ address, editable, signIn, activeAddress }: AgentTradingSectionProps) {
  const [view, setView] = useState<AgentPublicView | undefined>(undefined);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setView(undefined); setDraft(emptyDraft()); setMessage(''); setOpen(false);
    void loadAgentView(address).then((loaded) => {
      if (cancelled) return;
      setView(loaded); setDraft(emptyDraft(loaded));
      if (loaded && (loaded.hasZeroXKey || loaded.hasOneInchKey || loaded.zeroXFeeRate || loaded.oneInchFeeRate || loaded.zeroXDepositAccount || loaded.oneInchDepositAccount)) setOpen(true);
    });
    return () => { cancelled = true; };
  }, [address]);

  const depositError = (engine: Engine): string => {
    const value = draft.deposit[engine].trim();
    if (value && !ADDRESS.test(value)) return 'Not a valid account address';
    if (draft.feeBps[engine] > 0 && !value) return 'A fee needs the account that receives it';
    return '';
  };
  const base = emptyDraft(view);
  const changed = ENGINES.some(({ id }) => draft.feeBps[id] !== base.feeBps[id] || draft.deposit[id].trim().toLowerCase() !== base.deposit[id].toLowerCase() || draft.key[id].trim() !== '' || draft.clearKey[id]);
  const invalid = ENGINES.some(({ id }) => depositError(id) !== '');

  const save = async () => {
    setMessage('');
    setSaving(true);
    try {
      const fields: AgentFieldsUpdate = {};
      for (const { id } of ENGINES) {
        if (draft.feeBps[id] !== base.feeBps[id]) fields[`${id}FeeRate` as const] = draft.feeBps[id] / 10_000;
        if (draft.deposit[id].trim().toLowerCase() !== base.deposit[id].toLowerCase()) fields[`${id}DepositAccount` as const] = draft.deposit[id].trim() || null;
        if (draft.key[id].trim()) fields[`${id}Key` as const] = draft.key[id].trim();
        else if (draft.clearKey[id]) fields[`${id}Key` as const] = null;
      }
      const { signerAddress, signMessage } = await signIn(address, activeAddress ?? address);
      if (signerAddress.toLowerCase() !== address.toLowerCase()) throw new Error('Only this agent account can change its trading record.');
      const saved = await saveAgentRecord(address, fields, signMessage);
      setView(saved); setDraft(emptyDraft(saved)); setMessage('Saved.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not save the agent record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={agentTradingClass.section} id="agent-trading-section">
      <label className={agentTradingClass.header} title="Optional: this account's own API keys, fee accounts and fee rates for trades made through it" htmlFor="agent-trading-checkbox">
        <span>Agent <span className={agentTradingClass.optional}>(optional trading settings)</span></span>
        <input type="checkbox" id="agent-trading-checkbox" className={agentTradingClass.checkbox} checked={open} onChange={(e) => setOpen(e.target.checked)} />
      </label>
      {open ? <>
      <div className={agentTradingClass.note}>Everything here is optional. Anything left empty uses the platform's key and fee.</div>
      {ENGINES.map(({ id, label }) => {
        const hasKey = id === 'zeroX' ? view?.hasZeroXKey : view?.hasOneInchKey;
        const err = depositError(id);
        return (
          <div key={id} className="flex flex-col gap-[6px]">
            <div className={agentTradingClass.engine}>{label}</div>
            <div className={agentTradingClass.keyRow}>
              <input
                type="password"
                autoComplete="off"
                spellCheck={false}
                disabled={!editable || saving || draft.clearKey[id]}
                value={draft.key[id]}
                onChange={(e) => setDraft({ ...draft, key: { ...draft.key, [id]: e.target.value } })}
                placeholder={hasKey ? `${label} API key saved (type to replace)` : `${label} API key`}
                title={`${label} API key: kept on the server, never shown again`}
                className={agentTradingClass.input}
              />
              {hasKey && editable ? (
                <button type="button" className={agentTradingClass.clear} disabled={saving} onClick={() => setDraft({ ...draft, key: { ...draft.key, [id]: '' }, clearKey: { ...draft.clearKey, [id]: !draft.clearKey[id] } })}>
                  {draft.clearKey[id] ? 'Keep' : 'Clear'}
                </button>
              ) : null}
            </div>
            <input
              type="text"
              spellCheck={false}
              disabled={!editable || saving}
              value={draft.deposit[id]}
              onChange={(e) => setDraft({ ...draft, deposit: { ...draft.deposit, [id]: e.target.value } })}
              placeholder={`${label} deposit account (receives the fee)`}
              title={`The account that receives the ${label} fee on trades made through this agent`}
              className={err ? agentTradingClass.inputError : agentTradingClass.input}
            />
            {err ? <div className={agentTradingClass.error}>{err}</div> : null}
            <div className={configSlippagePanelClass.divCONFIGSLIPPAGEPANEL}>
              <input
                type="range"
                title={`${label} fee on trades made through this agent`}
                className={configSlippagePanelClass.input}
                min={0}
                max={MAX_BPS}
                step={STEP_BPS}
                disabled={!editable || saving}
                value={draft.feeBps[id]}
                onChange={(e) => setDraft({ ...draft, feeBps: { ...draft.feeBps, [id]: Number(e.target.value) } })}
              />
              <div className={configSlippagePanelClass.div} />
              <div className={configSlippagePanelClass.div2}>Fee:<div>{percent(draft.feeBps[id])}</div></div>
            </div>
          </div>
        );
      })}
      <div className={agentTradingClass.note}>The fee is the most an agent charges on a trade made through it, up to {percent(MAX_BPS)}. It is shown to the trader before they confirm. Saving is signed by this account.</div>
      {editable ? <button type="button" className={agentTradingClass.save} disabled={!changed || invalid || saving} onClick={() => void save()}>{saving ? 'Saving...' : 'Save Agent Trading'}</button> : null}
      {message ? <div className={message === 'Saved.' ? agentTradingClass.note : agentTradingClass.error}>{message}</div> : null}
      </> : null}
    </div>
  );
}
