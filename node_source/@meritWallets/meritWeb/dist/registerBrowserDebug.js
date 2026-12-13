// File: src/registerBrowserDebug.ts
//
// 2026-11-19 (docs/design/standAloneWalletInstall.txt) -- what the wallet's debug dump (the ladybug, Ctrl+Alt+B) says about the stand-alone host: which app it is, the chain, and the wallet's own state. The extension registers the same kind of facts in sidepanel.ts;
// without this every section of the dump read "(not provided)". The dump is pasted into chats and tickets, so it carries NO secrets: the chain endpoint is reduced to its host (a URL can carry an access token in its path), and there are no keys, phrases or passwords.
import { meritDebug, registerHostDebug } from '@sponsorcoin/merit-wallet';
import { peekAccountProfile, panelStore, comparePanelSystems, controlByNames } from '@sponsorcoin/spcoin-exchange-engine';
import { getVisibilityByName, getStackByName, nameOfOldId } from '@sponsorcoin/spcoin-common/panels';
/** The endpoint as the dump may show it: scheme and host only. */
export function endpointForDump(rpcUrl) {
    try {
        const url = new URL(rpcUrl);
        return `${url.protocol}//${url.host}/...`;
    }
    catch {
        return '(not a valid URL)';
    }
}
let registeredFor;
export function registerBrowserDebug(core, buildName = 'browser-dev') {
    if (registeredFor === core)
        return;
    registeredFor = core;
    const chain = core.chains[0];
    // the header line carries the build's date as well (the host's build label, when it has one)
    const stamp = globalThis.__MERIT_BUILD_LABEL__;
    const build = stamp ? `${buildName}, built ${stamp}` : buildName;
    registerHostDebug(meritDebug, () => ({ app: 'browser', build, server: 'none (the stand-alone wallet does not use a hosted app)', chainId: chain.chainId, rpcUrl: endpointForDump(chain.rpcUrl) }));
    meritDebug.setSection('browser', () => ({
        unlocked: core.vault.isUnlocked(),
        accounts: core.vault.isUnlocked() ? core.vault.accounts().length : '(locked)',
        active: core.vault.isUnlocked() ? core.vault.activeAddress() : '(locked)',
        pendingApprovals: core.approvals.list().length,
        chains: core.chains.map((c) => ({ chainId: c.chainId, endpoint: endpointForDump(c.rpcUrl) })),
    }));
    // 2026-12-13 (visibility re-architecture): the numeric panel system and the name-keyed one run side by side; this section is the click-through comparison. 'mismatch' must stay empty; the stacks must read the same.
    meritDebug.setSection('panelSystems', () => {
        const names = getVisibilityByName();
        const held = panelStore.getAll();
        const heldNames = new Set([...held.keys()].map((id) => nameOfOldId(Number(id))));
        // a panel the numeric store never held is skipped: the name-keyed system gives it its registry default
        const nameOpen = Object.keys(names).filter((n) => names[n] && heldNames.has(n)).sort();
        const oldOpen = [...held.entries()].filter(([, v]) => v).map(([id]) => nameOfOldId(Number(id)) ?? String(id)).sort();
        let oldStack = [];
        try {
            oldStack = JSON.parse(globalThis.localStorage?.getItem('spcoin-display-stack-v2') ?? '[]').map((i) => nameOfOldId(Number(i)) ?? String(i));
        }
        catch { /* none saved */ }
        const newStack = [...getStackByName()];
        const mismatch = comparePanelSystems((id) => (held.has(id) ? held.get(id) : undefined));
        return {
            control: controlByNames() ? 'names (name-keyed system is the authority)' : 'numeric (default)',
            verdict: mismatch.length === 0 && JSON.stringify(oldStack) === JSON.stringify(newStack) && JSON.stringify(oldOpen) === JSON.stringify(nameOpen) ? 'same' : 'DIFFERENT',
            mismatch,
            stackOld: oldStack,
            stackNew: newStack,
            openOld: oldOpen,
            openNew: nameOpen,
        };
    });
    // 2026-11-30 (owner: the account list showed the vault's "Hardhat 3" and "N/A" where the account's own profile says "Wilma Flintstone" and "HH_BASE_3"): for each account of the vault, the name the vault keeps and the public profile the wallet holds (name and symbol), so a list row that
    // reads wrong can be traced to its source. Addresses are public; no key or phrase is read.
    meritDebug.setSection('accountProfiles', () => {
        if (!core.vault.isUnlocked())
            return { note: '(locked)' };
        const out = {};
        const all = core.vault.accounts();
        let held = 0;
        for (const a of all.slice(0, 30)) {
            const profile = peekAccountProfile(a.address);
            if (profile?.name || profile?.symbol)
                held += 1;
            out[a.address] = { vaultName: a.name ?? '(none)', profile: profile ? { name: profile.name ?? '(none)', symbol: profile.symbol ?? '(none)' } : '(not held yet)' };
        }
        out.summary = `${all.length} accounts, ${held} of the first ${Math.min(all.length, 30)} have a profile held`;
        return out;
    });
}
