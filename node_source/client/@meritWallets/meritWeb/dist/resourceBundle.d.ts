export interface ResourceItem {
    name: string;
    url: string;
    hash: string;
}
export interface ResourceBundle {
    version: string;
    items: ResourceItem[];
    chainId?: number;
    tokens?: unknown[];
}
/** Tiny inline pictures (a few hundred bytes each): drawn on the first frame and whenever a fetch fails, so a missing or slow picture is never a broken box. */
export declare const PLACEHOLDER_AVATAR: string;
export declare const PLACEHOLDER_TOKEN: string;
export interface ResourceDeps {
    fetchImpl?: typeof fetch;
    storage?: Pick<Storage, 'getItem' | 'setItem'>;
    /** Asks the browser to load (and so cache) one changed item; the default draws an Image for a picture. */
    warm?: (url: string) => void;
}
/** The kept bundle for this server and chain, or undefined when none was ever fetched. Instant: no network. */
export declare function keptResourceBundle(chainId?: number, baseUrl?: string, storage?: ResourceDeps['storage']): ResourceBundle | undefined;
/** The items that are new or whose hash differs from the previous bundle. */
export declare function changedItems(previous: ResourceBundle | undefined, next: ResourceBundle): ResourceItem[];
/** Calls the resource API once. Resolves with the newest bundle known (the answer, or the kept one when the call fails or nothing changed). Never rejects. */
export declare function loadResourceBundle(chainId?: number, baseUrl?: string, deps?: ResourceDeps): Promise<ResourceBundle | undefined>;
