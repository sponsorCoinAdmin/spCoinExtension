// File: src/serverPictures.ts
//
// 2026-12-12 (docs/design/dataCentralizationDesign.txt, row C5; owner: pictures come from the server, not from copies in a wallet): the extension no longer carries the account avatars and the chain and token logos in its own files. The wallet code asks for them by root-relative paths
// (/assets/accounts/<ADDRESS>/avatar.png, /assets/blockchains/<chainId>/...png), exactly as it does in the web app; in an extension page those would be answered by the extension's own (now absent) files. This one shim, installed once per extension page, sends those picture requests to the server the extension
// already uses (its Local / Prod setting, getServerUrl) instead. Only pictures under accounts/ and blockchains/ are rewritten: assets/miscellaneous (the logo, the default and missing-picture images) and assets/wallets stay in the extension, so the first screen draws with no network, and a picture the
// server cannot give falls back to those defaults through the wallet's existing existence check. Data files are not touched (they come from the bundled data).
const PICTURE = /^(?:chrome-extension:\/\/[^/]+)?(\/assets\/(?:accounts|blockchains)\/[^?#]*\.(?:png|svg|webp|jpe?g|gif|ico))((?:\?|#).*)?$/i;

/** The server address for a picture the extension no longer carries; anything else comes back unchanged. */
export function rewritePictureUrl(url: string, serverUrl: string): string {
  const m = PICTURE.exec(url);
  return m ? serverUrl.replace(/\/$/, '') + m[1] + (m[2] ?? '') : url;
}

type PictureWindow = Pick<Window, 'fetch'> & { HTMLImageElement: typeof HTMLImageElement; Element: typeof Element };

/** Installs the rewrite on an extension page: img src (property and attribute) and fetch. Idempotent. */
export function installServerPictures(getServerUrl: () => string, win: PictureWindow = window as unknown as PictureWindow): void {
  const marker = '__meritServerPictures';
  if ((win as unknown as Record<string, unknown>)[marker]) return;
  (win as unknown as Record<string, unknown>)[marker] = true;
  const rewrite = (u: string) => rewritePictureUrl(u, getServerUrl());

  const desc = Object.getOwnPropertyDescriptor(win.HTMLImageElement.prototype, 'src');
  if (desc?.set && desc.get) {
    Object.defineProperty(win.HTMLImageElement.prototype, 'src', { configurable: true, enumerable: desc.enumerable, get: desc.get, set(value: string) { desc.set!.call(this, rewrite(String(value))); } });
  }
  const setAttribute = win.Element.prototype.setAttribute;
  win.Element.prototype.setAttribute = function (this: Element, name: string, value: string) {
    return setAttribute.call(this, name, this instanceof win.HTMLImageElement && name.toLowerCase() === 'src' ? rewrite(String(value)) : value);
  };
  const nativeFetch = win.fetch.bind(win);
  (win as { fetch: typeof fetch }).fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string') return nativeFetch(rewrite(input), init);
    if (input instanceof URL) return nativeFetch(rewrite(input.href), init);
    const request = input as Request;
    const to = rewrite(request.url);
    return nativeFetch(to === request.url ? input : new Request(to, request), init);
  }) as typeof fetch;
}
