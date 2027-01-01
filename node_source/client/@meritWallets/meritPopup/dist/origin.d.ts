/** Is this host name a local development host? */
export declare function isLocalHost(hostname: string): boolean;
/**
 * The origin of an address, normalized (lower case, default port dropped), or undefined when it is not one the wallet accepts: not a valid address,
 * not https (except local development hosts), or carrying a user name or password.
 */
export declare function normalizeOrigin(value: unknown): string | undefined;
/** Is `origin` exactly one of the allowed origins? An entry that is not a plain origin (a wildcard, a path, a bad address) never matches. */
export declare function isAllowedOrigin(origin: unknown, allowed: readonly string[]): boolean;
