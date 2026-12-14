// File: src/debug/PanelSystemConfigSection.tsx
//
// 2026-12-13 (owner): TEMPORARY card at the top of the Config tab. The numeric panel system and the name-keyed one run side by side; the first check box makes the name-keyed one the authority, live (no reload); the second keeps the old one in charge while the new one shadows it and logs every disagreement. Delete it, with the old system, when the owner calls a go.
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { debugBugStyle } from '@sponsorcoin/spcoin-common/styles';
import { controlByNames, setPanelControl, compareMode, setPanelCompare, executeByNew, setPanelExecute } from '@sponsorcoin/spcoin-exchange-engine';
export function PanelSystemConfigSection() {
    const [names, setNames] = useState(() => controlByNames());
    const [compare, setCompare] = useState(() => compareMode());
    const [execute, setExecute] = useState(() => executeByNew());
    const row = (id, label, icon, on, title, onChange, disabled = false) => (_jsxs("label", { style: disabled ? { ...debugBugStyle.sectionLabel, opacity: 0.45, cursor: 'not-allowed' } : debugBugStyle.sectionLabel, children: [_jsx("span", { style: debugBugStyle.sectionIcon, "aria-hidden": "true", children: icon }), _jsx("span", { style: debugBugStyle.sectionName, children: label }), _jsxs("span", { style: debugBugStyle.sectionCheckBox(on), children: [_jsx("svg", { viewBox: "0 0 24 24", fill: "none", stroke: debugBugStyle.sectionCheckInk, strokeWidth: "4", strokeLinecap: "round", strokeLinejoin: "round", style: debugBugStyle.sectionCheckMark, "aria-hidden": "true", children: on ? _jsx("polyline", { points: "4,12.5 9.5,18 20,6" }) : _jsx("path", { d: "M5 5L19 19M19 5L5 19" }) }), _jsx("input", { type: "checkbox", id: id, title: title, style: debugBugStyle.sectionCheckInput, checked: on, disabled: disabled, onChange: (event) => onChange(event.target.checked) })] })] }));
    return (_jsxs("div", { style: debugBugStyle.sectionCard, children: [row('MERIT_PANEL_SYSTEM_CHECK', 'Name-keyed panels (temporary)', '⇄', names, 'On: the name-keyed panel system runs. Off: the numeric (old) one.', (v) => {
                const wasExecuting = executeByNew();
                setPanelControl(v);
                setNames(v);
                setCompare(compareMode());
                if (!v)
                    setExecute(false);
                // the base hook is chosen when a component mounts: leaving the executor needs a reload
                if (wasExecuting && !v)
                    window.location.reload();
            }), row('MERIT_PANEL_COMPARE_CHECK', 'Compare panel systems (temporary)', '≟', compare && !names, 'On: the old system stays in charge and the new one shadows it (every disagreement is logged in the ladybug), so nothing changes on screen. Turning it on switches the name-keyed system off.', (v) => {
                const wasExecuting = executeByNew();
                if (v && names) {
                    setPanelControl(false);
                    setNames(false);
                    setExecute(false);
                }
                setPanelCompare(v);
                setCompare(v);
                if (wasExecuting && v)
                    window.location.reload();
            }), row('MERIT_PANEL_EXECUTE_CHECK', names ? 'New navigation executes (experimental)' : 'New navigation executes (needs names on)', '▶', execute && names, 'Needs the name-keyed system on. On: the new openPanel / closePanel / validateTab do the work and check themselves against the real state; the old code is not called (except for the pending-rewards panels). Off: the old code still does the work.', (v) => {
                if (v && !names)
                    return;
                setPanelExecute(v);
                setExecute(v);
                // the base hook is chosen when a component mounts, so the change takes hold after a reload
                window.location.reload();
            }, !names)] }));
}
