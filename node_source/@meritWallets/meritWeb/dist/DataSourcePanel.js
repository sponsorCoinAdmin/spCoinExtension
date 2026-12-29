import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// File: src/DataSourcePanel.tsx
//
// 2026-12-12 (docs/design/dataCentralizationDesign.txt appendix A): the Config tab's Update Top Tokens section. Tick the sites to update; the site this wallet is open on (the Popup on localhost, Prod on sponsorcoin.org) is ticked to start with. With ONE site ticked the list is built on that site. With SEVERAL, it is built once on the open site (or the first ticked one when the open site is not ticked) and then SENT to each other ticked site (src/topTokensShare.ts), not built again there. The work shows in MESSAGE_PANEL, newest line first: the job's log, then "PUSHING to <site>" for every send. (This replaced the Source dropdown: the wallet reads and publishes accounts to the site it is open on.)
import React, { useState } from 'react';
import { STATUS } from '@sponsorcoin/spcoin-common/context';
import { invalidateTokenListCache, useExchangeContext, usePanelTree } from '@sponsorcoin/spcoin-exchange-engine';
import { configSectionStyle, smallYellowButton, smallYellowButtonStyle, testSitesStyle, statusCheckBox } from '@sponsorcoin/spcoin-common/styles';
import { activeSiteId, dataSourceChoices, dataSourceUrl, readDataSourceId, subscribeDataSource, updateSites, writeDataSourceId } from './accountServer';
import { progressMessage, readTopTokensProgress, readTopTokensStatus, startTopTokensUpdate } from './topTokensUpdate';
import { shareTopTokens } from './topTokensShare';
import { reloadFromServer } from './reloadFromServer';
let runToken = 0;
const siteName = (id) => updateSites().find((s) => s.id === id)?.name ?? id;
const siteLabel = (id) => `${siteName(id)} (${dataSourceUrl(id).replace(/^https?:\/\//, '')})`;
/** which ticked site builds and which receive the copy */
export function planUpdate(ticked, active) {
    if (ticked.length === 0)
        return null;
    const build = ticked.length === 1 ? ticked[0] : ticked.includes(active) ? active : ticked[0];
    return { build, send: ticked.filter((t) => t !== build) };
}
function TopTokensUpdate({ signIn }) {
    const active = activeSiteId();
    const [ticked, setTicked] = useState([active]);
    const [busy, setBusy] = useState(false);
    const [line, setLine] = useState(null);
    const { setErrorMessage } = useExchangeContext();
    const { openPanel } = usePanelTree();
    const toggle = (id) => { setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id])); setLine(null); };
    // opening MESSAGE_PANEL hides Config, which unmounts this component: the work below must not depend on it, so the run is keyed by a module-level token
    const run = async () => {
        const plan = planUpdate(ticked, active);
        if (!plan) {
            setLine({ ok: false, message: 'Tick at least one site.' });
            return;
        }
        const me = ++runToken;
        const all = [];
        const title = `Update Top Tokens: ${plan.send.length ? `${siteName(plan.build)} -> ${plan.send.map(siteName).join(', ')}` : siteName(plan.build)}`;
        let opened = false;
        const show = (running) => {
            if (me !== runToken)
                return;
            setErrorMessage({ errCode: 0, msg: progressMessage(title, all, running), source: 'TopTokensUpdate', status: STATUS.INFO });
            if (!opened) {
                openPanel('MESSAGE_PANEL', 'TopTokensUpdate');
                opened = true;
            }
        };
        const buildUrl = dataSourceUrl(plan.build);
        setBusy(true);
        const started = await startTopTokensUpdate(buildUrl);
        setLine(started);
        // 429: the site finished a run a moment ago; its lists are current, so sharing goes on
        if (!started.ok && started.status !== 429) {
            setBusy(false);
            return;
        }
        all.push(started.status === 429 ? `${siteName(plan.build)} was built a moment ago; using its current lists` : `Building on ${siteName(plan.build)}`);
        show(true);
        let since = 0;
        for (;;) {
            const answer = await readTopTokensProgress(buildUrl, since);
            if (me !== runToken)
                return;
            since = answer.next;
            all.push(...answer.lines);
            show(true);
            if (!answer.ok || !answer.running)
                break;
            await new Promise((r) => setTimeout(r, 1500));
        }
        invalidateTokenListCache();
        for (const id of plan.send) {
            if (me !== runToken)
                return;
            if (!signIn) {
                all.push(`${siteName(id)}: this wallet cannot sign in, nothing sent`);
                continue;
            }
            await shareTopTokens(buildUrl, { name: siteName(id), url: dataSourceUrl(id) }, { sign: signIn, log: (l) => { all.push(l); show(true); } });
        }
        show(false);
        setBusy(false);
    };
    const check = async () => {
        setBusy(true);
        const answers = await Promise.all(ticked.map(async (id) => `${siteName(id)}: ${(await readTopTokensStatus(dataSourceUrl(id))).message}`));
        setLine({ ok: true, message: answers.join('\n') });
        setBusy(false);
    };
    const s = smallYellowButton;
    const button = (id, label, onClick) => (_jsx("button", { type: "button", id: id, disabled: busy, onClick: onClick, style: smallYellowButtonStyle.button(s.background, s.color, s.fontSize, s.lineHeight, s.fontWeight, s.borderRadius, s.padding, busy), children: label }));
    return (_jsxs("div", { id: "TOP_TOKENS_UPDATE", style: configSectionStyle.column(6), children: [_jsxs("p", { style: configSectionStyle.note, children: ["Tick the sites to update. One site: its top-100 Ethereum and Base lists (icons and details) are built there. Several: built once on ", siteName(active), " and sent to the others."] }), _jsx("div", { style: { ...configSectionStyle.column(4), paddingLeft: 8 }, role: "group", "aria-label": "Sites to update", children: updateSites().map((site) => (_jsxs("label", { style: testSitesStyle.check, children: [_jsx("input", { type: "checkbox", name: "topTokensSite", value: site.id, checked: ticked.includes(site.id), onChange: () => toggle(site.id), style: statusCheckBox(ticked.includes(site.id)) }), siteLabel(site.id), site.id === active ? ' - open site' : ''] }, site.id))) }), _jsxs("div", { style: configSectionStyle.buttonsWrap, children: [button('TOP_TOKENS_UPDATE_BUTTON', 'Update Top Tokens', () => void run()), button('TOP_TOKENS_STATUS_BUTTON', 'Check', () => void check())] }), line ? _jsx("p", { id: "TOP_TOKENS_UPDATE_RESULT", style: { ...(line.ok ? configSectionStyle.good : configSectionStyle.bad), whiteSpace: 'pre-line' }, children: line.message }) : null] }));
}
/** 2026-12-16 (owner): where this wallet reads its token lists, pictures and network settings. Offered only on a localhost page (sponsorcoin.org or Localhost); on sponsorcoin.org there is nothing to choose, as it cannot reach a localhost. */
function DataSourceChoice() {
    const current = React.useSyncExternalStore(subscribeDataSource, readDataSourceId, () => 'prod');
    const choices = dataSourceChoices();
    if (choices.length === 0)
        return null;
    const picked = current === 'prod' || current === 'test' ? 'prod' : choices[1].id;
    return (_jsxs("div", { id: "DATA_SOURCE_CHOICE", style: configSectionStyle.column(4), children: [_jsx("p", { style: configSectionStyle.note, children: "Data source: where the token lists, pictures and network settings are read from. If it cannot be reached, the lists built into this wallet are used." }), _jsx("div", { style: { ...configSectionStyle.column(4), paddingLeft: 8 }, role: "radiogroup", "aria-label": "Data source", children: choices.map((c) => (_jsxs("label", { style: testSitesStyle.check, children: [_jsx("input", { type: "radio", name: "dataSource", value: c.id, checked: picked === c.id, onChange: () => writeDataSourceId(c.id) }), c.id === 'prod' ? c.name : `${c.name} (${c.url.replace(/^https?:\/\//, '')})`] }, c.id))) })] }));
}
/** 2026-12-16 (owner: refresh data in place, keep the reload separate): the page reload the header's refresh button used to do (2026-11-20). It fetches the page again from the server, ignoring the browser's saved copy, then reloads, so a deployed wallet's new code is picked up. */
function ReloadWalletCode() {
    const [busy, setBusy] = useState(false);
    return (_jsxs("div", { id: "RELOAD_WALLET_CODE", style: configSectionStyle.column(4), children: [_jsx("p", { style: configSectionStyle.note, children: "Reload wallet code: loads this page again from the server, ignoring the copy saved in the browser, so new code is used. The header's refresh button only re-reads data." }), _jsx("button", { type: "button", id: "RELOAD_WALLET_CODE_BUTTON", disabled: busy, onClick: () => { setBusy(true); void reloadFromServer(); }, style: smallYellowButtonStyle.button(smallYellowButton.background, smallYellowButton.color, smallYellowButton.fontSize, smallYellowButton.lineHeight, smallYellowButton.fontWeight, smallYellowButton.borderRadius, smallYellowButton.padding, busy), children: busy ? 'Reloading...' : 'Reload wallet code' })] }));
}
export default function DataSourcePanel(props) {
    return _jsxs("div", { id: "DATA_SOURCE_SECTION", style: configSectionStyle.column(2), children: [_jsx(DataSourceChoice, {}), _jsx(TopTokensUpdate, { ...props }), _jsx(ReloadWalletCode, {})] });
}
