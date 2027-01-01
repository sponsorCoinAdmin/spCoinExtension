export interface ScreenRect {
    left: number;
    top: number;
    width: number;
    height: number;
}
export declare const PLACE_LIMITS: {
    readonly minWidth: 320;
    readonly maxWidth: 520;
    readonly minHeight: 480;
    readonly maxHeight: 1000;
};
/** A rectangle from a message, or undefined when it is not four sane numbers. Width and height are limited to the sizes the wallet allows. */
export declare function parseRect(value: unknown): ScreenRect | undefined;
export interface WindowMeasure {
    outerWidth: number;
    outerHeight: number;
    innerWidth: number;
    innerHeight: number;
}
/**
 * The OUTER window frame that puts the window's content at `rect`. The side and bottom borders are half of (outerWidth - innerWidth) each; everything else of (outerHeight - innerHeight) is the title and address bars above the content.
 * The frame is kept on the screen.
 */
export declare function outerFrameFor(rect: ScreenRect, measure: WindowMeasure, screen: ScreenRect): ScreenRect;
