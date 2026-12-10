import React from 'react';
export interface AgentTradingSectionProps {
    /** The agent account whose record this is. */
    address: string;
    /** May this wallet sign for the account now? When false the section is read-only. */
    editable: boolean;
    /** The host's sign-in for the account: resolves its address and personal_sign. */
    signIn(target: string, active: string): Promise<{
        signerAddress: string;
        signMessage(message: string): Promise<string>;
    }>;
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
export default function AgentTradingSection({ address, editable, signIn, activeAddress, open, apiRef, onPendingChange, rowOffset }: AgentTradingSectionProps): React.JSX.Element | null;
