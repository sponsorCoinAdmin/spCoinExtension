// File: node_source/spCoinPanels/packages/@sponsorcoin/spcoin-panels/src/ReadOnlyMetaDataTable.tsx
//
// 2026-09-22, real migration — promoted verbatim from the web app's real
// components/shared/ReadOnlyMetaDataTable.tsx. Pure, fully-controlled
// presentational table, zero coupling of any kind.

'use client';

import React from 'react';
import { metaTableStyle } from '@sponsorcoin/spcoin-common/styles';
import { LoadableImage } from '@sponsorcoin/spcoin-panels';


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

export default function ReadOnlyMetaDataTable({
  rows,
  logoURL,
  logoAlt = '',
  logoVisible = true,
  id,
  logoVariant = 'default',
}: ReadOnlyMetaDataTableProps) {
  const logoShown = logoVisible && !!logoURL;
  // 2026-11-09 (owner: no unnecessary wrappers): the table is ONE element; with no logo above it, it is all there is (the id and the class go on it)
  const table = (
    <div id={logoShown ? undefined : id} style={metaTableStyle.table}>
      <div style={metaTableStyle.contents}>
        <div style={metaTableStyle.head}>
          Field Name
        </div>
        <div style={metaTableStyle.head}>
          Value
        </div>
      </div>

      {rows.map(({ label, value }, index) => {
        const zebra = index % 2 === 0 ? 'a' : 'b';
        const isLast = index === rows.length - 1;
        return (
          <div style={metaTableStyle.contents} key={label}>
            <div style={metaTableStyle.label(zebra, isLast)}>
              {label}
            </div>
            <div style={metaTableStyle.value(zebra, isLast)}>
              {value}
            </div>
          </div>
        );
      })}
    </div>
  );
  if (!logoShown) return table;
  return (
    <div id={id} style={metaTableStyle.root}>
      <div style={metaTableStyle.logoBox(logoVariant)}>
        <LoadableImage
          src={logoURL}
          size="MD"
          alt={logoAlt}
          style={metaTableStyle.logoImage(logoVariant)}
        />
      </div>
      {table}
    </div>
  );
}
