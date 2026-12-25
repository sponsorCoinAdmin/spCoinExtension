/** How far the panels around the element are scrolled, in total (each in its own px). */
export declare function panelScrolledBy(element: HTMLElement | null): number;
/** Calls back whenever any panel of the page scrolls; returns how to stop. */
export declare function watchPanelScroll(onScroll: () => void): () => void;
/** Scrolls the nearest panel around the element that has room to scroll by `delta` px (the browser keeps it inside its own range). */
export declare function scrollNearestPanelBy(element: HTMLElement | null, delta: number): void;
/** Calls back when the page's root style changes (the display size / zoom is set there); `zoom` is its current value. Returns how to stop. */
export declare function watchRootZoom(onChange: (zoom: string) => void): () => void;
/** How many visible pictures of the page are still loading (a click trace line reports it); the page is read here, not in the component. */
export declare function picturesStillLoading(): number;
/** Runs `run` after `ms` milliseconds (the click trace's follow-up line). */
export declare function afterDelay(ms: number, run: () => void): void;
