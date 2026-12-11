/** How far the panels around the element are scrolled, in total (each in its own px). */
export declare function panelScrolledBy(element: HTMLElement | null): number;
/** Calls back whenever any panel of the page scrolls; returns how to stop. */
export declare function watchPanelScroll(onScroll: () => void): () => void;
/** Scrolls the nearest panel around the element that has room to scroll by `delta` px (the browser keeps it inside its own range). */
export declare function scrollNearestPanelBy(element: HTMLElement | null, delta: number): void;
/** Calls back when the page's root style changes (the display size / zoom is set there); `zoom` is its current value. Returns how to stop. */
export declare function watchRootZoom(onChange: (zoom: string) => void): () => void;
