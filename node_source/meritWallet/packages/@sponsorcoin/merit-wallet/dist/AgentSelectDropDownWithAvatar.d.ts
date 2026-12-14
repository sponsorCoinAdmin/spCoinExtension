import type { PanelName } from '@sponsorcoin/spcoin-common/panels';
interface Props {
    panelGateId?: PanelName | null;
    label?: string;
    addrPrePostSize?: number;
    /** Accepted and ignored, so existing callers do not change. */
    collapseKey?: unknown;
}
export default function AgentSelectDropDownWithAvatar({ panelGateId, label, addrPrePostSize }: Props): import("react").JSX.Element;
export {};
