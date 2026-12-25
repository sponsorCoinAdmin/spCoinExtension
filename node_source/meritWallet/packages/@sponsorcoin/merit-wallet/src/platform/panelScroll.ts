// File: src/platform/panelScroll.ts
//
// 2026-12-10: the device side of the Account Details picture (account/DetailImageBlock.tsx, account/form/useAvatarPreviewSize.ts): how far the panels around an element are scrolled, being told when any panel scrolls, scrolling the
// panel that scrolls, and being told when the page's zoom (the root style) changes. They read the page, so they live here with the other platform adapters (the component itself reaches for no `window` / `document`).

/** How far the panels around the element are scrolled, in total (each in its own px). */
export function panelScrolledBy(element: HTMLElement | null): number {
  let total = 0;
  let current = element?.parentElement ?? null;
  while (current && current !== document.body) { total += current.scrollTop; current = current.parentElement; }
  return total;
}

/** Calls back whenever any panel of the page scrolls; returns how to stop. */
export function watchPanelScroll(onScroll: () => void): () => void {
  document.addEventListener('scroll', onScroll, true);
  return () => document.removeEventListener('scroll', onScroll, true);
}

/** Scrolls the nearest panel around the element that has room to scroll by `delta` px (the browser keeps it inside its own range). */
export function scrollNearestPanelBy(element: HTMLElement | null, delta: number): void {
  let scroller: HTMLElement | null = element?.parentElement ?? null;
  while (scroller && scroller !== document.body && !(scroller.scrollHeight > scroller.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
  if (scroller && scroller !== document.body) scroller.scrollTop += delta;
}

/** Calls back when the page's root style changes (the display size / zoom is set there); `zoom` is its current value. Returns how to stop. */
export function watchRootZoom(onChange: (zoom: string) => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => undefined;
  const watcher = new MutationObserver(() => onChange(document.documentElement.style.zoom));
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
  return () => watcher.disconnect();
}

/** How many visible pictures of the page are still loading (a click trace line reports it); the page is read here, not in the component. */
export function picturesStillLoading(): number {
  return Array.from(document.images).filter((img) => !img.complete && img.getAttribute('src') && img.offsetWidth > 0).length;
}

/** Runs `run` after `ms` milliseconds (the click trace's follow-up line). */
export function afterDelay(ms: number, run: () => void): void { window.setTimeout(run, ms); }
