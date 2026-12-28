import React from 'react';
export default function WebsiteLinkDialog({ alias, link, onConfirm, onClose }: {
    alias: string;
    link: string;
    onConfirm(alias: string, link: string): void;
    onClose(): void;
}): React.JSX.Element;
