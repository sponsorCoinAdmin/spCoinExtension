export interface Rect {
    left: number;
    top: number;
    width: number;
    height: number;
}
export interface PlacementInput {
    /** Wanted size; clamped to a sensible range. */
    width?: number;
    height?: number;
    /** The button that opened the popup, in SCREEN coordinates. Omitted: centred over the page. */
    anchor?: Rect;
    /** The place the popup should COVER (a placeholder on the page, in SCREEN coordinates): the window takes its size and sits over it, so the wallet looks like part of the page. Wins over `anchor`. */
    cover?: Rect;
    /** The height of the popup window's own title and address bars, which sit above its content (an estimate; default 80). Only used with `cover`. */
    chrome?: number;
    /** The page's own window, in screen coordinates. */
    opener: Rect;
    /** The usable screen area. */
    screen: Rect;
}
export declare const DEFAULT_POPUP_WIDTH = 380;
export declare const DEFAULT_POPUP_HEIGHT = 720;
export declare const DEFAULT_POPUP_CHROME = 80;
export declare function popupPlacement({ width, height, anchor, cover, chrome, opener, screen }: PlacementInput): {
    width: number;
    height: number;
    left: number;
    top: number;
    features: string;
};
