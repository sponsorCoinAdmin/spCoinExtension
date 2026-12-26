// File: node_source/spCoinPanels/packages/@sponsorcoin/spcoin-panels/src/ReadOnlyMetaDataTable.tsx
//
// 2026-09-22, real migration — promoted verbatim from the web app's real
// components/shared/ReadOnlyMetaDataTable.tsx. Pure, fully-controlled
// presentational table, zero coupling of any kind.
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { metaTableStyle } from '@sponsorcoin/spcoin-common/styles';
import { LoadableImage } from '@sponsorcoin/spcoin-panels';
export default function ReadOnlyMetaDataTable({ rows, logoURL, logoAlt = '', logoVisible = true, id, logoVariant = 'default', }) {
    const logoShown = logoVisible && !!logoURL;
    // 2026-11-09 (owner: no unnecessary wrappers): the table is ONE element; with no logo above it, it is all there is (the id and the class go on it)
    const table = (_jsxs("div", { id: logoShown ? undefined : id, style: metaTableStyle.table, children: [_jsxs("div", { style: metaTableStyle.contents, children: [_jsx("div", { style: metaTableStyle.head, children: "Field Name" }), _jsx("div", { style: metaTableStyle.head, children: "Value" })] }), rows.map(({ label, value }, index) => {
                const zebra = index % 2 === 0 ? 'a' : 'b';
                const isLast = index === rows.length - 1;
                return (_jsxs("div", { style: metaTableStyle.contents, children: [_jsx("div", { style: metaTableStyle.label(zebra, isLast), children: label }), _jsx("div", { style: metaTableStyle.value(zebra, isLast), children: value })] }, label));
            })] }));
    if (!logoShown)
        return table;
    return (_jsxs("div", { id: id, style: metaTableStyle.root, children: [_jsx("div", { style: metaTableStyle.logoBox(logoVariant), children: _jsx(LoadableImage, { src: logoURL, size: "LG", alt: logoAlt, style: metaTableStyle.logoImage(logoVariant) }) }), table] }));
}
