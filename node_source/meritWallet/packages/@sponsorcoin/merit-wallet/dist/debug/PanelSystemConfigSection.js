// File: src/debug/PanelSystemConfigSection.tsx
//
// 2026-12-14 (stage 3): the three modes are one choice, so the card is one three-way pick (old alone / compare / new alone); the leftover 'names on, execute off' state can no longer be chosen.
// 2026-12-13 (owner): TEMPORARY card at the top of the Config tab. The numeric panel system and the name-keyed one run side by side; the first check box makes the name-keyed one the authority, live (no reload); the second keeps the old one in charge while the new one shadows it and logs every disagreement. Delete it, with the old system, when the owner calls a go.
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { debugBugStyle } from '@sponsorcoin/spcoin-common/styles';
import { controlByNames, setPanelControl, compareMode, setPanelCompare, executeByNew, setPanelExecute } from '@sponsorcoin/spcoin-exchange-engine';
const currentMode = () => (controlByNames() ? (executeByNew() ? 'new' : 'old') : compareMode() ? 'compare' : 'old');
export function PanelSystemConfigSection() {
    const [mode, setMode] = useState(() => currentMode());
    const choose = (next) => {
        if (next === mode)
            return;
        const wasExecuting = executeByNew();
        if (next === 'new') {
            setPanelCompare(false);
            setPanelControl(true);
            setPanelExecute(true);
        }
        else {
            setPanelExecute(false);
            setPanelControl(false);
            setPanelCompare(next === 'compare');
        }
        setMode(next);
        // the base hook is chosen when a component mounts: entering or leaving the executor needs a reload
        if (wasExecuting !== (next === 'new'))
            window.location.reload();
    };
    const row = (id, label, icon, value, title) => {
        const on = mode === value;
        return (_jsxs("label", { style: debugBugStyle.sectionLabel, children: [_jsx("span", { style: debugBugStyle.sectionIcon, "aria-hidden": "true", children: icon }), _jsx("span", { style: debugBugStyle.sectionName, children: label }), _jsxs("span", { style: debugBugStyle.sectionCheckBox(on), children: [_jsx("svg", { viewBox: "0 0 24 24", fill: "none", stroke: debugBugStyle.sectionCheckInk, strokeWidth: "4", strokeLinecap: "round", strokeLinejoin: "round", style: debugBugStyle.sectionCheckMark, "aria-hidden": "true", children: on ? _jsx("polyline", { points: "4,12.5 9.5,18 20,6" }) : _jsx("path", { d: "M5 5L19 19M19 5L5 19" }) }), _jsx("input", { type: "checkbox", id: id, title: title, style: debugBugStyle.sectionCheckInput, checked: on, onChange: () => choose(value) })] })] }));
    };
    return (_jsxs("div", { style: debugBugStyle.sectionCard, children: [row('MERIT_PANEL_OLD_CHECK', 'Old panel system alone', '⇄', 'old', 'The old numeric panel system does all the work, as before. The name-keyed system is not used.'), row('MERIT_PANEL_COMPARE_CHECK', 'Compare: old in charge, new shadows it', '≟', 'compare', 'The old system stays in charge and the name-keyed one shadows it; every disagreement is logged in the ladybug. Nothing changes on screen.'), row('MERIT_PANEL_NEW_CHECK', 'New panel system alone', '▶', 'new', 'The name-keyed system does all the work on its own name-keyed store and saved state; the old numeric system is not touched or compared (the ladybug verdict reads n/a). Reloads the page.')] }));
}
