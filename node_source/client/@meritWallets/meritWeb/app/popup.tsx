// File: app/popup.tsx
//
// 2026-11-29 (docs/design/embeddedWalletSecurity.txt section 11): the popup page: the same wallet as main.tsx, plus the meritPopup handshake. A page that opens this window and is on its signed client record's origin list gets its theme applied and its provider requests answered; a person who types the address, or a page that is not registered, just sees the normal wallet.
// The one-way rule: meritPopup imports no wallet code; this app page hands it `mountWallet`.
// Dev only: the signing key is made when the dev server starts (vite.config.ts) and the public half is built into this page. In production the public key is a constant of the build and the record is a file served beside the page.
import './app.css';
import { mountMeritPopupPage } from '@meritWallets/meritPopup/page';
import { mountWallet } from './wallet';

declare const __MERIT_REGISTRY_KEY__: JsonWebKey;

// The wallet's own height, told to the embedding page a few times a second when it changes (the page clamps it to what it allows). The page's maximum arrives in its config (size.height) and is applied as the wallet's bottom limit.
function reportSize(session: { config: () => { size?: { height?: number } }; emit: (name: 'size', data?: { width: number; height: number }) => void }): void {
  let last = '';
  window.setInterval(() => {
    const wrapper = document.getElementById('root')?.firstElementChild;
    // The page's limit is in SCREEN pixels, but the wallet's own CSS units are not: this page is drawn with a zoom (the wallet's display scale and the browser compensation, about 1.7 to 1.9 here), so a limit of 656 wallet units is 656 x zoom on screen and the wallet would hang below the frame, out of reach. The limit is divided by the zoom measured from the wallet's own frame.
    const frame = wrapper?.firstElementChild as HTMLElement | null | undefined;
    const zoom = frame && frame.offsetHeight > 0 ? frame.getBoundingClientRect().height / frame.offsetHeight : 1;
    const max = session.config().size?.height;
    if (max) document.documentElement.style.setProperty('--merit-fit-max', `${Math.floor(max / (Number.isFinite(zoom) && zoom > 0 ? zoom : 1))}px`);
    const box = wrapper?.getBoundingClientRect();
    if (!box || box.height < 1) return;
    const key = `${Math.round(box.width)}x${Math.round(box.height)}`;
    if (key === last) return;
    last = key;
    session.emit('size', { width: Math.round(box.width), height: Math.ceil(box.height) });
  }, 100);
}

// framed by another page (embedded mode): the wallet shrink-wraps and tells the page how tall it is, so the frame can size itself to it
const framed = window.parent !== window;
if (framed) document.documentElement.classList.add('merit-fit');

void mountMeritPopupPage({
  mountWallet: () => mountWallet(framed),
  themeTarget: document.documentElement,
  recordUrl: '/client.json',
  signatureUrl: '/client.json.sig',
  publicKey: __MERIT_REGISTRY_KEY__,
  onResult: ({ init, record, error }) => {
    // a plain console line, no secrets: who the page said it was, or why this window stays stand-alone
    console.info('[merit-popup]', init.mode === 'embedded' ? `embedded by ${init.session.origin} as ${record?.clientId}` : `stand-alone: ${init.reason}${error ? ` (${error})` : ''}`);
    (window as { __meritPopup?: unknown }).__meritPopup = { mode: init.mode, origin: init.mode === 'embedded' ? init.session.origin : undefined };
    if (framed && init.mode === 'embedded') reportSize(init.session);
  },
});
