import React from 'react';
import { type ContactChange } from '../../ContactDialog';
import { type ValueTone } from './formHelpers';
import type { ContactKind } from './formTypes';
export default function ContactCell({ id, kind, alias, value, visibility, target, siteRole, placeholder, editable, preset, tone, onConfirm }: {
    id: string;
    kind: ContactKind;
    alias: string;
    value: string;
    visibility?: string; /** website only: 'app' opens the link in the wallet's own site view (the default), 'tab' in a browser tab */
    target?: string; /** which site tab the link belongs to: Recipient Site, Sponsor Site or Agent Site */
    siteRole?: 'recipient' | 'sponsor' | 'agent';
    placeholder: string;
    editable: boolean; /** What the popup starts with while the row is empty (the Recipient's website preset). */
    preset?: {
        alias: string;
        value: string;
    }; /** red = required and empty, green = changed, white otherwise */
    tone?: ValueTone;
    onConfirm(change: ContactChange): void;
}): React.JSX.Element;
