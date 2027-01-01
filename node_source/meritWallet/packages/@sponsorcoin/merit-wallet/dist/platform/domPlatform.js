// File: src/platform/domPlatform.ts
//
// 2026-10-15 -- the DOM implementation of the platform interface (./platform.ts): what every browser host (the web app, the Chrome extension, an Android or phone WebView) uses unless it injects its own. This folder is the ONE place in the component package that
// touches window, document, navigator and localStorage for the platform's jobs (test/platformBoundary.test.mjs allows them here and nowhere else).
import { saveFileAs } from './saveFileAs';
import { IMAGE_CACHE_UPDATED_EVENT } from '@sponsorcoin/spcoin-feeds/shared';
import { ACCOUNT_REGISTRY_UPDATED_EVENT } from '@sponsorcoin/spcoin-exchange-engine';
/** The one browser tab the missing-site page opens in (a named target: window.open finds it again while it is open). */
const SITE_TAB_NAME = 'spcoin-missing-site';
// 2026-12-30: the dev popup (localhost:3101) has no pages of its own; they are on the web app
const DEV_WEB_APP = 'http://localhost:3000';
const onDevPopup = () => window.location.host === 'localhost:3101';
// the server that holds the websites ExchangeBuilder saves: the web app's, not the address it frames the wallet from
const ownSite = () => (window.location.hostname === '[::1]' || onDevPopup() ? DEV_WEB_APP : /^https?:$/i.test(window.location.protocol) ? window.location.origin : 'https://sponsorcoin.org');
// nothing more will load (the page is already there, or a tab that cannot speak has had its document): say it is shown
const saySiteShown = (url) => window.setTimeout(() => window.dispatchEvent(new CustomEvent('spcoin:site-loaded', { detail: { type: 'spcoin:site-loaded', url } })), 0);
// the ExchangeBuilder tab this wallet opened, and the page it was opened on
let builderTab;
export const domPlatform = {
    confirm(message) {
        return typeof window === 'undefined' ? true : window.confirm(message);
    },
    async copyText(text) {
        // 2026-11-27 (owner: Copy did nothing on the iPhone): iOS Safari only copies inside the press itself, and the clipboard API there needs a moment that has passed once anything is awaited. So the old way (a field, a selection, a copy command), which is synchronous, goes FIRST; the clipboard API is the second try.
        const field = document.createElement('textarea');
        field.value = text;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.top = '0';
        field.style.left = '0';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.focus();
        field.select();
        field.setSelectionRange(0, text.length);
        let ok = false;
        try {
            ok = document.execCommand('copy');
        }
        catch {
            ok = false;
        }
        field.remove();
        if (ok)
            return;
        await navigator.clipboard.writeText(text);
    },
    async copyImage(svg) {
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        try {
            const img = new Image();
            await new Promise((resolve, reject) => {
                img.onload = () => resolve();
                img.onerror = () => reject(new Error('The image could not be drawn.'));
                img.src = url;
            });
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            canvas.getContext('2d').drawImage(img, 0, 0, 512, 512);
            const png = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
            if (!png)
                throw new Error('The image could not be made.');
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
        }
        finally {
            URL.revokeObjectURL(url);
        }
    },
    canShareText() {
        return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
    },
    async shareText(text, title) {
        await navigator.share({ text, title });
    },
    async clearClipboard(text, replacement = '') {
        let holdsOther = false;
        try {
            const state = await navigator.permissions.query({ name: 'clipboard-read' });
            // only read it when that needs no question to the person; otherwise clear without looking
            if (state.state === 'granted')
                holdsOther = (await navigator.clipboard.readText()) !== text;
        }
        catch {
            /* not readable: clear anyway */
        }
        if (holdsOther)
            return;
        await navigator.clipboard.writeText(replacement);
    },
    openUrl(url, options) {
        if (options?.sameTab)
            window.location.href = url;
        else
            window.open(url, '_blank', 'noopener,noreferrer');
    },
    onSiteLoaded(done) {
        const timer = window.setTimeout(() => stop(), 60000);
        const onDone = (data) => {
            const d = data?.detail ?? data;
            if (!d || d.type !== 'spcoin:site-loaded')
                return;
            stop();
            done({ msToLoad: d.msToLoad, url: d.url });
        };
        const onEvent = (e) => onDone(e);
        const onMessage = (e) => onDone(e.data);
        function stop() { window.clearTimeout(timer); window.removeEventListener('spcoin:site-loaded', onEvent); window.removeEventListener('message', onMessage); }
        window.addEventListener('spcoin:site-loaded', onEvent);
        window.addEventListener('message', onMessage);
        return stop;
    },
    openBuilder: typeof window !== 'undefined' && window.location.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)
        ? (address, type) => {
            const path = `/ExchangeBuilder?address=${encodeURIComponent(address)}&type=${type}`;
            const request = { path, handled: false };
            window.dispatchEvent(new CustomEvent('spcoin:open-site', { detail: request }));
            const shown = () => saySiteShown(path);
            if (request.handled) {
                if (`${window.location.pathname}${window.location.search}` === path)
                    shown();
                return;
            }
            const ownTab = () => {
                // the same page still open in its tab: bring it to the front without loading it again (what was typed there stays)
                if (builderTab && builderTab.path === path && !builderTab.win.closed) {
                    window.open('', 'spcoin-exchange-builder')?.focus();
                    shown();
                    return;
                }
                const win = window.open(`${DEV_WEB_APP}${path}`, 'spcoin-exchange-builder');
                builderTab = win ? { win, path } : undefined;
                win?.focus();
            };
            if (!window.parent || window.parent === window) {
                ownTab();
                return;
            }
            // framed: ask the page around the wallet; one that is not the web app does not answer
            const answered = (event) => {
                if (event.source !== window.parent || event.data?.type !== 'spcoin:site-opened')
                    return;
                window.clearTimeout(timer);
                window.removeEventListener('message', answered);
            };
            const timer = window.setTimeout(() => { window.removeEventListener('message', answered); ownTab(); }, 500);
            window.addEventListener('message', answered);
            window.parent.postMessage({ type: 'spcoin:open-site', path }, '*');
        }
        : undefined,
    createSite: typeof window !== 'undefined' && window.location.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)
        ? async (address, type) => {
            try {
                const answer = await fetch(`${ownSite()}/ExchangeBuilder/website/default`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address, role: type.toLowerCase() }) });
                return answer.ok;
            }
            catch {
                return false;
            }
        }
        : undefined,
    async siteExists(url) {
        const own = ownSite();
        const path = url.trim().replace(own, '').replace(onDevPopup() ? 'http://localhost:3101' : own, '');
        if (!path.startsWith('/websites/'))
            return undefined;
        try {
            const answer = await fetch(`${own}/api/spCoin/site-exists?path=${encodeURIComponent(path)}`, { cache: 'no-store' });
            return answer.ok ? Boolean((await answer.json()).exists) : undefined;
        }
        catch {
            return undefined;
        }
    },
    openSite(url, options) {
        // 2026-12-30: the dev popup (localhost:3101) has no site pages of its own, so a link to them there opens on the web app
        if (onDevPopup())
            url = url.replace(/^http:\/\/localhost:3101(?=\/(?:(?:Recipient|Sponsor|Agent)Site\b|websites\/))/i, DEV_WEB_APP);
        // 2026-12-28 / 2026-12-30 (owner): inside the web app the site opens in the web app's own Recipient Site tab (the gray bar), without leaving or reloading the page the wallet is on: the page's state stays. The wallet asks the web app to switch there (an event when the wallet is part of the page, a message when it sits in a frame of it); only when no app answers does the site open in the named tab below.
        const sitePath = options?.role === 'sponsor' ? '/SponsorSite' : options?.role === 'agent' ? '/AgentSite' : '/RecipientSite';
        const path = (() => {
            const m = /^https?:\/\/[^/]+\/(?:Recipient|Sponsor|Agent)Site((?:\?.*)?)$/i.exec(url);
            if (m)
                return `${sitePath}${m[1]}`;
            const own = /^\/(?:Recipient|Sponsor|Agent)Site((?:\?.*)?)$/i.exec(url);
            return own ? `${sitePath}${own[1]}` : `${sitePath}?url=${encodeURIComponent(url)}`;
        })();
        const request = { path, handled: false };
        const shown = () => saySiteShown(url);
        window.dispatchEvent(new CustomEvent('spcoin:open-site', { detail: request }));
        // a site page already showing this one loads nothing again, so say it is shown
        if (request.handled) {
            if (`${window.location.pathname}${window.location.search}` === path)
                shown();
            return;
        }
        if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: 'spcoin:open-site', path }, '*');
            return;
        }
        // Elsewhere: the site alone in its own browser tab, without the web app's gray tab bar. A link to the app's Recipient Site page (…/RecipientSite?url=<site>) is opened as the site it wraps.
        const wrapped = /^(https?:\/\/[^/]+)?\/(?:Recipient|Sponsor|Agent)Site\?url=(.+)$/i.exec(url);
        if (wrapped) {
            const inner = wrapped[2];
            let site = inner;
            if (/%[0-9a-f]{2}/i.test(inner)) {
                try {
                    site = decodeURIComponent(inner);
                }
                catch {
                    site = inner;
                }
            }
            // the bare missing-site page names the kind of account in its title
            if (site.includes('/websites/missing/') && !/[?&]role=/.test(site))
                site = `${site}&role=${options?.role ?? 'recipient'}`;
            url = site.startsWith('/') ? `${wrapped[1] ?? ''}${site}` : site;
        }
        // 2026-12-30: a website saved by ExchangeBuilder is on the web app's server, not on the address it frames the wallet from
        const own = ownSite();
        if (url.startsWith('/')) {
            // 2026-12-21 (owner: open the missing-site tab again instead of making another): the page is our own, so it goes to ONE named tab: a click opens it when it is not open, and shows the clicked account in the tab that is already open, brought to the front
            // (no noopener here: a named target is only found again by a window that keeps its name, and our own page needs no isolation; the browser gives no way to list tabs, so a tab opened by pasting an address is not found)
            const tab = window.open(`${own}${url}`, SITE_TAB_NAME);
            tab?.focus();
            // a tab of another address cannot say when it is drawn: the page arriving from its server is the nearest sign
            void fetch(`${own}${url}`, { mode: 'no-cors' }).catch(() => undefined).then(shown);
            return;
        }
        window.open(url, '_blank', 'noopener,noreferrer');
        void fetch(url, { mode: 'no-cors' }).catch(() => undefined).then(shown);
    },
    async withWiderWindow(minWidth, task) {
        const before = { width: window.outerWidth, height: window.outerHeight, left: window.screenX, top: window.screenY };
        let resized = false;
        try {
            // outer / inner is the page zoom (and the frame): the browser sizes windows in its own units, the page measures in CSS pixels
            const scale = window.innerWidth ? window.outerWidth / window.innerWidth : 1;
            const wanted = Math.round((minWidth - window.innerWidth) * scale);
            if (wanted > 0) {
                window.resizeBy(wanted, 0);
                resized = true;
                await new Promise((resolve) => setTimeout(resolve, 150));
                // grown past the right edge of the screen: slide it left so the dialog is on screen
                const left = screen.availLeft ?? 0;
                const right = left + screen.availWidth;
                if (window.screenX + window.outerWidth > right)
                    window.moveTo(Math.max(left, right - window.outerWidth), window.screenY);
            }
        }
        catch {
            // a window the browser will not resize: the task runs as it is
        }
        try {
            return await task();
        }
        finally {
            if (resized) {
                try {
                    window.resizeTo(before.width, before.height);
                    window.moveTo(before.left, before.top);
                }
                catch {
                    // nothing more to do
                }
            }
        }
    },
    saveFileAs,
    saveFile(name, content, mimeType) {
        const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    storage: {
        get(key) {
            try {
                return localStorage.getItem(key);
            }
            catch {
                return null;
            }
        },
        set(key, value) {
            try {
                localStorage.setItem(key, value);
            }
            catch {
                /* storage may be unavailable: the preference lasts for this session only */
            }
        },
    },
    isHidden: () => typeof document !== 'undefined' && document.hidden,
    onVisibilityChange(listener) {
        if (typeof document === 'undefined')
            return () => undefined;
        document.addEventListener('visibilitychange', listener);
        return () => document.removeEventListener('visibilitychange', listener);
    },
    onForeground(listener) {
        if (typeof window === 'undefined')
            return () => undefined;
        window.addEventListener('focus', listener);
        return () => window.removeEventListener('focus', listener);
    },
    portalContainer: () => (typeof document === 'undefined' ? null : document.body),
    onImageCacheUpdated(listener) {
        if (typeof window === 'undefined')
            return () => undefined;
        window.addEventListener(IMAGE_CACHE_UPDATED_EVENT, listener);
        return () => window.removeEventListener(IMAGE_CACHE_UPDATED_EVENT, listener);
    },
    onAccountRecordUpdated(listener) {
        if (typeof window === 'undefined')
            return () => undefined;
        const handler = (event) => listener(String(event.detail?.address ?? ''));
        window.addEventListener(ACCOUNT_REGISTRY_UPDATED_EVENT, handler);
        return () => window.removeEventListener(ACCOUNT_REGISTRY_UPDATED_EVENT, handler);
    },
    onHotkey(chord, listener) {
        if (typeof window === 'undefined')
            return () => undefined;
        const parts = chord.toLowerCase().split('+');
        const key = parts[parts.length - 1];
        const wants = { ctrl: parts.includes('ctrl'), alt: parts.includes('alt'), shift: parts.includes('shift') };
        const handler = (event) => {
            // event.code, not event.key: with Ctrl+Alt (AltGr on some layouts) the character typed is not the letter
            const pressed = event.code === `Key${key.toUpperCase()}` || event.key?.toLowerCase() === key;
            if (pressed && event.ctrlKey === wants.ctrl && event.altKey === wants.alt && event.shiftKey === wants.shift) {
                event.preventDefault();
                listener();
            }
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    },
    onDeviceError(listener) {
        if (typeof window === 'undefined')
            return () => undefined;
        const text = (value) => {
            if (value instanceof Error)
                return `${value.name}: ${value.message} ${(value.stack ?? '').split(String.fromCharCode(10)).slice(1, 7).join(' | ')}`;
            if (typeof value === 'string')
                return value;
            try {
                return JSON.stringify(value) ?? String(value);
            }
            catch {
                return String(value);
            }
        };
        const onError = (event) => listener('error', event.error ? text(event.error) : `${event.message} (${event.filename}:${event.lineno})`);
        const onRejection = (event) => listener('rejection', text(event.reason));
        window.addEventListener('error', onError);
        window.addEventListener('unhandledrejection', onRejection);
        const original = console.error;
        console.error = (...args) => {
            listener('console.error', args.map(text).join(' ').slice(0, 1500));
            original.apply(console, args);
        };
        return () => {
            window.removeEventListener('error', onError);
            window.removeEventListener('unhandledrejection', onRejection);
            if (console.error !== original)
                console.error = original;
        };
    },
    deviceInfo() {
        if (typeof window === 'undefined')
            return {};
        return {
            // the offset only EXPLAINS a difference between two dumps; no reward figure reads it
            utcOffsetMinutes: String(-new Date().getTimezoneOffset()),
            userAgent: navigator.userAgent,
            window: `${window.innerWidth}x${window.innerHeight}`,
            page: window.location.origin + window.location.pathname,
        };
    },
};
