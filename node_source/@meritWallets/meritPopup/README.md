# @meritWallets/meritPopup

Embed the Merit Wallet in a third party's site with a few lines, without ever putting keys on that site. First skeleton, 2026-11-29. Design and threat model: `docs/design/embeddedWalletSecurity.txt` (section 11 is this package).

The wallet opens in a **popup on an origin we host**. The browser keeps that origin separate from the client's page, so the client's code cannot read the wallet's storage or keys. The client script only asks.

## Two entries

**`@meritWallets/meritPopup/client`** is the only code a client loads. No React, no wallet code, no keys.

```js
import { createMeritWallet } from '@meritWallets/meritPopup/client';

const wallet = createMeritWallet({
  walletUrl: 'https://client123.wallet.example/',
  clientId: 'client123',
  config: { siteName: 'Client Shop', theme: { accent: '#0a7' } },
});
button.onclick = () => wallet.open();            // must be a click, or the browser blocks the popup
// or make it look like part of the page: take the size of a placeholder and sit over it
// wallet.open({ cover: anchorFromElement(placeholder) });
const accounts = await wallet.provider.request({ method: 'eth_accounts' });   // standard EIP-1193
wallet.update({ theme: { accent: '#c33' } });    // change the look while it runs
```

**`@meritWallets/meritPopup/page`** runs on the wallet origin we host. `mountMeritPopupPage({ mountWallet, themeTarget, recordUrl, signatureUrl, publicKey })` mounts the wallet at once (through the `mountWallet` the page passes in, so this package imports no wallet code), then loads the signed client record and waits for the opener's `init` in parallel. A registered opener gets its theme and its requests answered; a typed address or an unregistered opener just sees the normal wallet.

The real page is meritWeb's `app/popup.tsx` (served at `/popup.html`, localhost:3101 in dev). It shares `app/wallet.tsx` with the plain page `app/main.tsx`. The public key must come from the page's own build (`__MERIT_REGISTRY_KEY__`), never from a file fetched from the same origin; in dev, `vite.config.ts` makes a throwaway key and serves a signed record for localhost:3000, :3100 and :4100.

## What is checked, and where

| Rule | Where |
| --- | --- |
| A message is accepted only from the right window AND the exact origin (no wildcards, no prefixes) | `client/index.ts`, `page/opener.ts`, `origin.ts` |
| Identity, allowed origins, chains and limits come from a **signed** client record, never from the client | `registry.ts` (ECDSA P-256, WebCrypto) |
| The client's config is cosmetic only: colour/size tokens (never raw CSS), language, tab list, site name, icon from its own origin, default chain. Everything else is dropped and reported back | `config.ts` |
| Unknown methods get 4200; errors inside a handler never leak internals | `page/router.ts` |
| The popup says `hello` first, and answers `ready` only to a registered origin with the right client id | `page/opener.ts` |

## Not in this skeleton (on purpose)

No signing, connecting or sending handlers. The page answers only `eth_chainId` and `eth_accounts` (empty). Those arrive with the confirmation policy (doc section 8), each one asking the user inside the popup with decoded details. Also open: the vault security review, the Safari/iPad spike, the creation policy, per-client `frame-ancestors`, and a package-name confirmation.

## Develop

```
npm install
npm run typecheck
npm test         # build, then protocol, origin, config, registry, popupFeatures and handshake (fake windows) tests
npm run demo     # client site on :4100, wallet on :4200, signed record made at start-up
```

`demo/wallet` is a mock page (no React) that uses the real page modules. To try the real wallet: start meritWeb (`npm run dev`, :3101), then `WALLET_URL=http://localhost:3101/popup.html CLIENT_ID=dev-client npm run demo` and open http://localhost:4100.
