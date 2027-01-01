// File: src/config.ts
//
// 2026-11-29 (docs/design/embeddedWalletSecurity.txt section 7.3 and 7.4): what a client page may ask the wallet to look like or show, and how it is checked.
// Only cosmetic and display values: colours as TOKENS (never raw CSS), a language, a size, which tabs are visible, the site's name and icon for the "requested by" line, and a default-network hint.
// Everything here may change while the wallet runs (an init message sets it, an update message patches it). What must NOT be client-controlled (the client's identity and registered origins, the allowed chains and limits, security settings) is not in this object at all: it comes from the client record (registry.ts).
// Every value is checked against an allowlist and a size limit; anything else is dropped and reported back as a rejection. Pure: no imports except the origin check.
import { normalizeOrigin } from './origin.js';
export const TAB_NAMES = ['swap', 'send', 'sponsor', 'rewards', 'config'];
export const THEME_TOKENS = ['accent', 'background', 'surface', 'text', 'muted', 'radius', 'font'];
export const CONFIG_KEYS = ['theme', 'locale', 'size', 'visibleTabs', 'siteName', 'siteIcon', 'defaultChainId'];
export const SIZE_LIMITS = { minWidth: 320, maxWidth: 520, minHeight: 480, maxHeight: 1000 };
const COLOR = /^(#[0-9a-fA-F]{3,8}|(rgb|rgba|hsl|hsla)\(\s*[0-9.%,\s/]{1,40}\))$/;
const RADIUS = /^\d{1,3}(px|rem)$/;
const FONT = /^[A-Za-z0-9 ,'-]{1,80}$/;
const LOCALE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;
// control characters, and the characters that reorder or hide text (a site name must read the way it is written)
const UNSAFE_TEXT = /[\u0000-\u001f\u007f‪-‮⁦-⁩​-‏]/;
const MAX_SITE_NAME = 64;
const MAX_ICON_URL = 300;
function isObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}
function validToken(token, value) {
    if (typeof value !== 'string')
        return 'must be text';
    if (token === 'radius')
        return RADIUS.test(value) ? undefined : 'must be a size such as 8px or 0.5rem';
    if (token === 'font')
        return FONT.test(value) && !/url/i.test(value) ? undefined : 'must be a plain font name list';
    return COLOR.test(value) && value.length <= 40 ? undefined : 'must be a colour (#rgb, #rrggbb, rgb(), rgba(), hsl() or hsla())';
}
/**
 * Check a config or a patch. Returns only the values that passed, and a rejection for every one that did not (and for every key it does not know).
 * `limits` carries what the wallet knows about the client: an icon is accepted only from an allowed origin; a default chain only if the client may use it.
 */
export function validateConfig(input, limits = {}) {
    const config = {};
    const rejected = [];
    const reject = (key, reason) => { rejected.push({ key, reason }); };
    if (input === undefined || input === null)
        return { config, rejected };
    if (!isObject(input)) {
        reject('config', 'must be an object');
        return { config, rejected };
    }
    for (const key of Object.keys(input)) {
        const value = input[key];
        if (!CONFIG_KEYS.includes(key)) {
            reject(key, 'unknown key');
            continue;
        }
        if (key === 'theme') {
            if (!isObject(value)) {
                reject(key, 'must be an object of colour and size tokens');
                continue;
            }
            const theme = {};
            for (const token of Object.keys(value)) {
                if (!THEME_TOKENS.includes(token)) {
                    reject(`theme.${token}`, 'unknown token');
                    continue;
                }
                const problem = validToken(token, value[token]);
                if (problem) {
                    reject(`theme.${token}`, problem);
                    continue;
                }
                theme[token] = value[token];
            }
            if (Object.keys(theme).length > 0)
                config.theme = theme;
        }
        else if (key === 'locale') {
            if (typeof value === 'string' && LOCALE.test(value))
                config.locale = value;
            else
                reject(key, 'must be a language code such as en or en-US');
        }
        else if (key === 'size') {
            if (!isObject(value)) {
                reject(key, 'must be an object with a width and or a height');
                continue;
            }
            const size = {};
            for (const dim of Object.keys(value)) {
                if (dim !== 'width' && dim !== 'height') {
                    reject(`size.${dim}`, 'unknown key');
                    continue;
                }
                const v = value[dim];
                const min = dim === 'width' ? SIZE_LIMITS.minWidth : SIZE_LIMITS.minHeight;
                const max = dim === 'width' ? SIZE_LIMITS.maxWidth : SIZE_LIMITS.maxHeight;
                if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
                    reject(`size.${dim}`, `must be a whole number from ${min} to ${max}`);
                    continue;
                }
                size[dim] = v;
            }
            if (size.width !== undefined || size.height !== undefined)
                config.size = size;
        }
        else if (key === 'visibleTabs') {
            if (!Array.isArray(value) || value.length === 0 || value.length > TAB_NAMES.length || new Set(value).size !== value.length || !value.every((t) => TAB_NAMES.includes(t))) {
                reject(key, `must be a list of different tabs from: ${TAB_NAMES.join(', ')}`);
                continue;
            }
            config.visibleTabs = value;
        }
        else if (key === 'siteName') {
            const text = typeof value === 'string' ? value.trim() : '';
            if (text.length === 0 || text.length > MAX_SITE_NAME || UNSAFE_TEXT.test(text))
                reject(key, `must be plain text of 1 to ${MAX_SITE_NAME} characters`);
            else
                config.siteName = text;
        }
        else if (key === 'siteIcon') {
            if (typeof value !== 'string' || value.length > MAX_ICON_URL) {
                reject(key, 'must be an https address');
                continue;
            }
            let url;
            try {
                url = new URL(value);
            }
            catch {
                url = undefined;
            }
            const origin = url && url.protocol === 'https:' ? normalizeOrigin(url.origin) : undefined;
            if (!url || !origin) {
                reject(key, 'must be an https address');
                continue;
            }
            if (!limits.iconOrigins || !limits.iconOrigins.includes(origin)) {
                reject(key, 'the image must come from one of the client\'s own origins');
                continue;
            }
            config.siteIcon = url.toString();
        }
        else if (key === 'defaultChainId') {
            if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 2147483647) {
                reject(key, 'must be a chain id');
                continue;
            }
            if (limits.chains && !limits.chains.includes(value)) {
                reject(key, 'this client may not use that chain');
                continue;
            }
            config.defaultChainId = value;
        }
    }
    return { config, rejected };
}
/** A config with a patch laid over it: each key in the patch replaces that key, except the theme, which is merged token by token. */
export function mergeConfig(current, patch) {
    const next = { ...current, ...patch };
    if (current.theme || patch.theme)
        next.theme = { ...(current.theme ?? {}), ...(patch.theme ?? {}) };
    return next;
}
