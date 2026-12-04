export declare const TAB_NAMES: readonly ['swap', 'send', 'sponsor', 'rewards', 'config'];
export type TabName = (typeof TAB_NAMES)[number];
export declare const THEME_TOKENS: readonly ['accent', 'background', 'surface', 'text', 'muted', 'radius', 'font'];
export type ThemeToken = (typeof THEME_TOKENS)[number];
export interface ClientConfig {
    theme?: Partial<Record<ThemeToken, string>>;
    locale?: string;
    size?: {
        width?: number;
        height?: number;
    };
    visibleTabs?: TabName[];
    siteName?: string;
    siteIcon?: string;
    defaultChainId?: number;
}
export declare const CONFIG_KEYS: readonly ['theme', 'locale', 'size', 'visibleTabs', 'siteName', 'siteIcon', 'defaultChainId'];
export interface ConfigRejection {
    key: string;
    reason: string;
}
/** What the wallet knows about this client that the client cannot change: the origins an icon may come from, and the chains it may name. */
export interface ConfigLimits {
    iconOrigins?: readonly string[];
    chains?: readonly number[];
}
export declare const SIZE_LIMITS: {
    readonly minWidth: 320;
    readonly maxWidth: 520;
    readonly minHeight: 480;
    readonly maxHeight: 1000;
};
/**
 * Check a config or a patch. Returns only the values that passed, and a rejection for every one that did not (and for every key it does not know).
 * `limits` carries what the wallet knows about the client: an icon is accepted only from an allowed origin; a default chain only if the client may use it.
 */
export declare function validateConfig(input: unknown, limits?: ConfigLimits): {
    config: ClientConfig;
    rejected: ConfigRejection[];
};
/** A config with a patch laid over it: each key in the patch replaces that key, except the theme, which is merged token by token. */
export declare function mergeConfig(current: ClientConfig, patch: ClientConfig): ClientConfig;
