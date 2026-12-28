import React from 'react';
export default function WebsiteLinkCell({ id, alias, link, placeholder, editable, onConfirm }: {
    id: string;
    alias: string;
    link: string;
    placeholder: string;
    editable: boolean;
    onConfirm(alias: string, link: string): void;
}): React.JSX.Element;
