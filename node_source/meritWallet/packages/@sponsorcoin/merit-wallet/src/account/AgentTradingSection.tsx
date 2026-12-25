// File: src/account/AgentTradingSection.tsx
// 2026-12-08 (owner): the agent account's trading record on the Account Details screen: its Zero X and 1inch API keys, the account that receives the fee on trades made through it, and the fee rate of each engine (a slider from 0 to 1%, the slippage panel's own look).
// The "Register as Agent" checkbox of the account table opens it (2026-12-08). Unchecking only hides it; saved settings stay. Every part of it is optional: whatever is left empty, a trade through this agent uses the platform's key and fee.
// Saving is signed by the agent account itself (the account service refuses anyone else); a key is never shown back, only whether one is saved.
'use client';

import { STATIC_INFO_ICON_URL } from '@sponsorcoin/spcoin-feeds/shared';
import React, { useEffect, useState } from 'react';
import { AGENT_FEE_MAX_RATE, AGENT_FEE_STEP, type AgentFieldsUpdate, type AgentPublicView } from '@sponsorcoin/spcoin-common/agent';
import { accountTableStyle, agentRowsStyle, ensureWalletPlaceholderCss, WALLET_PLACEHOLDER_CLASS, type TableZebra } from '@sponsorcoin/spcoin-common/styles';
import { RadioRow } from '@sponsorcoin/spcoin-panels';
import AutoTextarea from './form/AutoTextarea';
import { loadAgentView, saveAgentRecord } from '@sponsorcoin/spcoin-exchange-engine';

type Engine = 'zeroX' | 'oneInch';
const ENGINES: { id: Engine; label: string }[] = [{ id: 'zeroX', label: 'Zero X' }, { id: 'oneInch', label: '1inch' }];
/** Where an agent gets each engine's API key. */
const KEY_LINKS: Record<Engine, { name: string; url: string }> = { zeroX: { name: 'ZeroX', url: 'https://dashboard.0x.org' }, oneInch: { name: '1Inch', url: 'https://business.1inch.com/portal' } };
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

/** 2026-12-11 (owner): an empty deposit starts as the account's own address (shown, and saved with the next save). */
const startDraft = (address: string, view?: AgentPublicView): Draft => {
  const d = emptyDraft(view);
  return { ...d, deposit: { zeroX: d.deposit.zeroX || address, oneInch: d.deposit.oneInch || address } };
};

export interface AgentTradingSectionProps {
  /** The agent account whose record this is. */
  address: string;
  /** May this wallet sign for the account now? When false the section is read-only. */
  editable: boolean;
  /** The host's sign-in for the account: resolves its address and personal_sign. */
  signIn(target: string, active: string): Promise<{ signerAddress: string; signMessage(message: string): Promise<string> }>;
  /** The connected / signing account, when the host has one. */
  activeAddress?: string;
  /** Shown only while the account's "Register as Agent" box is checked (2026-12-08, owner: that box opens this section; it has no checkbox of its own). */
  open: boolean;
  /** 2026-12-09 (owner: no Save Agent Trading button): the screen's Update Account button saves these fields too. This handle gives it the pending state and the save; it is empty while the section is closed. */
  apiRef?: React.MutableRefObject<AgentTradingApi | null>;
  /** Told whenever the pending state changes (so the screen shows its Update Account button). */
  onPendingChange?: (pending: boolean) => void;
  /** 2026-12-10: the rows above it (the agent's own table) already used this many zebra colours, so its first row continues the alternation. */
  rowOffset?: number;
}

export interface AgentTradingApi {
  /** Something is changed and valid enough to save. */
  pending: boolean;
  /** Something is changed but not valid (the section shows why). */
  invalid: boolean;
  /** Signs and saves the changed fields; true when saved. */
  save(): Promise<boolean>;
}

export default function AgentTradingSection({ address, editable, signIn, activeAddress, open, apiRef, onPendingChange, rowOffset = 0 }: AgentTradingSectionProps) {
  const [view, setView] = useState<AgentPublicView | undefined>(undefined);
  const [draft, setDraft] = useState<Draft>(() => startDraft(address));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  // 2026-12-11 (owner): two linked radios (at most one on, both may be off, off at the start): the selected engine's rows are the ones shown; the info marks show the notes
  const [engine, setEngine] = useState<Engine | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [feeInfoOpen, setFeeInfoOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setView(undefined); setDraft(startDraft(address)); setMessage('');
    void loadAgentView(address).then((loaded) => {
      if (cancelled) return;
      setView(loaded); setDraft(startDraft(address, loaded));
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
  // the filled-in address alone is not a change; it is saved along with the next one
  const depositChanged = (id: Engine) => {
    const now = draft.deposit[id].trim().toLowerCase();
    return now !== base.deposit[id].toLowerCase() && !(base.deposit[id] === '' && now === address.toLowerCase());
  };
  const changed = ENGINES.some(({ id }) => draft.feeBps[id] !== base.feeBps[id] || depositChanged(id) || draft.key[id].trim() !== '' || draft.clearKey[id]);
  const invalid = ENGINES.some(({ id }) => depositError(id) !== '');

  const save = async (): Promise<boolean> => {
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
      setView(saved); setDraft(startDraft(address, saved)); setMessage('Saved.');
      return true;
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not save the agent record.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const pending = open && changed && !invalid;
  const saveRef = React.useRef(save);
  saveRef.current = save;
  useEffect(() => {
    if (apiRef) apiRef.current = open ? { pending, invalid: open && changed && invalid, save: () => saveRef.current() } : null;
    onPendingChange?.(pending);
    return () => { if (apiRef) apiRef.current = null; };
  });
  if (!open) return null;
  // 2026-12-09 (owner): the agent data is drawn as more rows of the account table (same label / value cells, alternating row colours), under the Revert Changes row. Every row is a grid child of that table, so each cell has its own colour.
  ensureWalletPlaceholderCss();
  let rowNo = rowOffset;
  const row = (key: string, label: React.ReactNode, value: React.ReactNode) => {
    const zebra = (rowNo++ % 2 === 0 ? 'a' : 'b') as TableZebra;
    return (
      <div style={accountTableStyle.contents} key={key}>
        <div style={agentRowsStyle.labelCell(zebra)}>{label}</div>
        <div style={agentRowsStyle.valueCell(zebra)}>{value}</div>
      </div>
    );
  };
  const wide = (key: string, content: React.ReactNode) => {
    const zebra = (rowNo++ % 2 === 0 ? 'a' : 'b') as TableZebra;
    return <div key={key} style={accountTableStyle.wideRow(zebra)}>{content}</div>;
  };
  // the small "i" notation above the end of a label; pressing it shows or hides its note
  const infoMark = (id: string, label: string, isOpen: boolean, toggle: () => void) => (
    <button type="button" id={id} aria-label={label} title={label} onClick={toggle} style={agentRowsStyle.infoButton}>
      <img src={STATIC_INFO_ICON_URL} alt="" width={7.7} height={7.7} style={agentRowsStyle.infoImage(isOpen)} />
    </button>
  );
  return (
    <div style={accountTableStyle.contents} id="agent-trading-section">
      <div key="switches" style={agentRowsStyle.feeHeader((rowNo++ % 2 === 0 ? 'a' : 'b') as TableZebra)}>
        <span style={agentRowsStyle.feeTitle}>
          Trading Fee Management
          {infoMark('AGENT_FEE_INFO', 'About trading fees', infoOpen, () => setInfoOpen((o) => !o))}
        </span>
        <span style={agentRowsStyle.feeChoices}>
          <RadioRow toggle label="Zero X" name="agent-fee-engine" value="zeroX" active={engine === 'zeroX'} title="Show the Zero X trading fee rows" onSelect={() => { setEngine(engine === 'zeroX' ? null : 'zeroX'); setFeeInfoOpen(false); }} />
          <RadioRow toggle label="1Inch" name="agent-fee-engine" value="oneInch" active={engine === 'oneInch'} title="Show the 1inch trading fee rows" onSelect={() => { setEngine(engine === 'oneInch' ? null : 'oneInch'); setFeeInfoOpen(false); }} />
        </span>
      </div>
      {infoOpen ? wide('note', <div style={agentRowsStyle.note}>Everything here is optional. Anything left empty uses the platform's key and fee.</div>) : null}
      {ENGINES.filter(({ id }) => id === engine).map(({ id, label }) => {
        const hasKey = id === 'zeroX' ? view?.hasZeroXKey : view?.hasOneInchKey;
        const err = depositError(id);
        return (
          <React.Fragment key={id}>
            {row(`${id}-key`, `${label} API Key`, (
              <div style={agentRowsStyle.keyRow}>
                <input
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={!editable || saving || draft.clearKey[id]}
                  value={draft.key[id]}
                  onChange={(e) => setDraft({ ...draft, key: { ...draft.key, [id]: e.target.value } })}
                  placeholder={hasKey ? 'Saved (type to replace)' : 'Optional'}
                  title={`${label} API key: kept on the server, never shown again`}
                  className={WALLET_PLACEHOLDER_CLASS.muted}
                  style={agentRowsStyle.input(false)}
                />
                {hasKey && editable ? (
                  <button type="button" style={agentRowsStyle.clear} disabled={saving} onClick={() => setDraft({ ...draft, key: { ...draft.key, [id]: '' }, clearKey: { ...draft.clearKey, [id]: !draft.clearKey[id] } })}>
                    {draft.clearKey[id] ? 'Keep' : 'Clear'}
                  </button>
                ) : null}
              </div>
            ))}
            {row(`${id}-deposit`, `${label} Deposit`, (
              <>
                <AutoTextarea
                  spellCheck={false}
                  disabled={!editable || saving}
                  value={draft.deposit[id]}
                  onChange={(e) => setDraft({ ...draft, deposit: { ...draft.deposit, [id]: e.target.value } })}
                  placeholder="Account that receives the fee"
                  title={`The account that receives the ${label} fee on trades made through this agent`}
                  className={WALLET_PLACEHOLDER_CLASS.muted}
                  style={agentRowsStyle.input(!!err, true)}
                />
                {err ? <div style={agentRowsStyle.error}>{err}</div> : null}
              </>
            ))}
            {row(`${id}-fee`, (<span style={agentRowsStyle.feeTitle}>{`${label} Fee: ${percent(draft.feeBps[id])}`}{infoMark(`AGENT_${id}_FEE_INFO`, `About the ${label} fee`, feeInfoOpen, () => setFeeInfoOpen((o) => !o))}</span>), (
              <div style={agentRowsStyle.slider}>
                <input
                  type="range"
                  title={`${label} fee on trades made through this agent`}
                  style={agentRowsStyle.sliderInput}
                  min={0}
                  max={MAX_BPS}
                  step={STEP_BPS}
                  disabled={!editable || saving}
                  value={draft.feeBps[id]}
                  onChange={(e) => setDraft({ ...draft, feeBps: { ...draft.feeBps, [id]: Number(e.target.value) } })}
                />
              </div>
            ))}
          </React.Fragment>
        );
      })}
      {feeInfoOpen && engine ? wide('fee-note', (
        <div style={agentRowsStyle.note}>
          The fee is the most an agent charges on a trade made through it, up to {percent(MAX_BPS)}. It is shown to the trader before they confirm. Saving is signed by this account.
          <div><a href={KEY_LINKS[engine].url} target="_blank" rel="noreferrer" title={KEY_LINKS[engine].url} style={agentRowsStyle.keyLink}>Get Your {KEY_LINKS[engine].name} Key Here</a></div>
        </div>
      )) : null}
      {message ? wide('message', <div style={message === 'Saved.' ? agentRowsStyle.note : agentRowsStyle.error}>{message}</div>) : null}
    </div>
  );
}
