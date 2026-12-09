import React from 'react';
export interface MetaDataRow {
    label: string;
    value: React.ReactNode;
}
export interface ReadOnlyMetaDataTableProps {
    rows: MetaDataRow[];
    logoURL?: string;
    logoAlt?: string;
    logoVisible?: boolean;
    id?: string;
    /** 'default' = the framed square logo card; 'info' = the full-width badge of the Merit info panel. */
    logoVariant?: 'default' | 'info';
}
export default function ReadOnlyMetaDataTable({ rows, logoURL, logoAlt, logoVisible, id, logoVariant, }: ReadOnlyMetaDataTableProps): React.JSX.Element;
