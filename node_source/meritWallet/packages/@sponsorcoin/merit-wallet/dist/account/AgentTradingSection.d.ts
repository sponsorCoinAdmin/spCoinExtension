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
}
export default function AgentTradingSection({ address, editable, signIn, activeAddress }: AgentTradingSectionProps): import("react").JSX.Element;
