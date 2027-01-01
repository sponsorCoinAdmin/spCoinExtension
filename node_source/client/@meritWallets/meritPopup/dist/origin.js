// File: src/origin.ts
//
// 2026-11-29 (docs/design/embeddedWalletSecurity.txt section 7.4, rule 1): which origins the wallet will talk to. An origin is scheme + host + port. A message is accepted only from an origin that is EXACTLY on the client's registered list: no wildcards, no prefixes, no "ends with".
// https only; plain http is allowed only for localhost, 127.0.0.1 and [::1] (development). Pure: no imports.
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
/** Is this host name a local development host? */
export function isLocalHost(hostname) {
    return LOCAL_HOSTS.includes(hostname.toLowerCase());
}
/**
 * The origin of an address, normalized (lower case, default port dropped), or undefined when it is not one the wallet accepts: not a valid address,
 * not https (except local development hosts), or carrying a user name or password.
 */
export function normalizeOrigin(value) {
    if (typeof value !== 'string' || value.length === 0 || value.length > 300)
        return undefined;
    let url;
    try {
        url = new URL(value);
    }
    catch {
        return undefined;
    }
    if (url.username || url.password || url.hostname.includes('*'))
        return undefined;
    if (url.protocol === 'https:')
        return url.origin;
    if (url.protocol === 'http:' && isLocalHost(url.hostname))
        return url.origin;
    return undefined;
}
/** Is `origin` exactly one of the allowed origins? An entry that is not a plain origin (a wildcard, a path, a bad address) never matches. */
export function isAllowedOrigin(origin, allowed) {
    const normalized = normalizeOrigin(origin);
    if (!normalized)
        return false;
    for (const entry of allowed) {
        if (typeof entry !== 'string' || entry.includes('*'))
            continue;
        if (normalizeOrigin(entry) === normalized && entry === normalized)
            return true;
    }
    return false;
}
