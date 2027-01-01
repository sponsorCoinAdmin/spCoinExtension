// File: src/inPage.ts
//
// 2027-01-01 (owner: "in this page" must give the page HTML without an iframe): the element the wallet is drawn in when it shares a page with other content; null when the page is the wallet (its own window or a frame).
// In a page the wallet must leave the page alone: no page zoom, no Back button handling, no body colour.
let host: HTMLElement | null = null;

export function setInPageHost(element: HTMLElement | null): void {
  host = element;
}

export function inPageHost(): HTMLElement | null {
  return host;
}
