// File: src/rowConnections.ts
//
// 2027-01-02 (owner: every account row has a Connect / Disconnect button): the browser wallet holds no accounts of these wallets, so what a row needs is kept here.
//   - MetaMask: the shared kept-accounts wrapper (a row switched off stays listed; MetaMask itself cannot drop one account).
//   - the Merit extension: a row's button also tells the extension which accounts are connected (merit_syncAccounts), so its own list agrees. An account disconnected HERE stays listed; one disconnected in the extension leaves this list.
import { engineTrace } from '@sponsorcoin/spcoin-exchange-engine';
import { withKeptAccounts } from '@sponsorcoin/merit-wallet';
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const has = (list, address) => list.some((a) => same(a, address));
const strings = (value) => (Array.isArray(value) ? value.filter((a) => typeof a === 'string') : []);
/** One localStorage record; a browser that refuses storage keeps it for this page life only. */
function record(key) {
    let held;
    return {
        read() {
            try {
                return JSON.parse(window.localStorage.getItem(key) || 'null') ?? held;
            }
            catch {
                return held;
            }
        },
        write(value) {
            held = value;
            try {
                window.localStorage.setItem(key, JSON.stringify(value));
            }
            catch {
                /* kept in memory */
            }
        },
    };
}
/** How often a visible page asks MetaMask which accounts it shares. */
const WATCH_MS = 1500;
// 2027-01-02 (owner: accounts connected in MetaMask's own window did not show until a disconnect and connect): the page cannot count on being told, so while it is visible it also asks (eth_accounts: no prompt, nothing leaves the browser)
function withAccountWatch(base) {
    return {
        ...base,
        onChange(listener) {
            let last;
            let asking = false;
            const look = async () => {
                if (asking || document.visibilityState !== 'visible')
                    return;
                asking = true;
                try {
                    const now = (await base.accounts()).map((a) => a.address.toLowerCase()).sort().join();
                    const changed = last !== undefined && now !== last;
                    // in the ladybug dump: exactly what MetaMask shares with THIS address, so a missing account can be told from one that is not drawn
                    if (now !== last)
                        engineTrace('metaMask:shares', { origin: window.location.origin, when: last === undefined ? 'first read' : 'changed', accounts: now.split(',').map((a) => a.slice(0, 8)) });
                    last = now;
                    if (changed)
                        listener('accountsChanged');
                }
                catch {
                    /* not there now: asked again */
                }
                finally {
                    asking = false;
                }
            };
            void look();
            const timer = window.setInterval(() => void look(), WATCH_MS);
            const off = base.onChange?.(listener);
            return () => {
                window.clearInterval(timer);
                off?.();
            };
        },
    };
}
export function withMetaMaskRows(base) {
    const kept = record('meritKeptAccounts:injected:io.metamask');
    return withKeptAccounts(withAccountWatch(base), {
        async read() {
            const stored = kept.read();
            return { known: strings(stored?.known), off: strings(stored?.off), removed: strings(stored?.removed) };
        },
        async write(state) {
            kept.write(state);
        },
    });
}
export function withExtensionRows(base, getProvider) {
    const kept = record('merit.bare.disconnectedHere.meritExtension');
    const listeners = new Set();
    const live = async () => {
        try {
            return (await base.accounts()).map((a) => a.address);
        }
        catch {
            return [];
        }
    };
    return {
        ...base,
        async knownAccounts() {
            const on = await live();
            const off = strings(kept.read()).filter((a) => !has(on, a));
            kept.write(off);
            return [...on.map((address) => ({ address, connected: true })), ...off.map((address) => ({ address, connected: false }))];
        },
        async setAccountConnected(address, connected) {
            const on = await live();
            const rest = on.filter((a) => !same(a, address));
            const before = strings(kept.read()).filter((a) => !same(a, address));
            const provider = await getProvider();
            if (!provider)
                throw new Error('The Merit extension is not available here.');
            // the extension is told first: when it refuses (locked), nothing changes here
            await provider.request({ method: 'merit_syncAccounts', params: [{ connected: connected ? [...rest, address] : rest }] });
            kept.write(connected ? before : [...before, address]);
            listeners.forEach((listener) => listener('accountsChanged'));
        },
        // the group's own disconnect drops everything, the rows switched off here with it
        async disconnect() {
            kept.write([]);
            await base.disconnect?.();
        },
        onChange(listener) {
            listeners.add(listener);
            const off = base.onChange?.(listener);
            return () => {
                listeners.delete(listener);
                off?.();
            };
        },
    };
}
