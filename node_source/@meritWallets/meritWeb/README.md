# @meritWallets/meritWeb

The pure Merit Wallet web app: the wallet and nothing else. No test accounts, no test chain, no window.__ probes.

- It runs on its own, like sponsorcoin.org.
- `mountMeritWeb({ element, core, snapshot, injectables })` draws it.
- Test tools stay out: they belong to the dev wallet (`devWallet`, port 3100) and `@meritWallets/meritDevSite`.
- Run it: `npm run dev` in this package (http://localhost:3101). It has its own page (`app/`), Vite config, dependencies and `npm run link-libs`. `app/main.tsx` injects the Test Accounts and Test Sites sections (meritDevSite); the Config tab shows them on the Test choice.

## Design (2026-11-25, docs/design/meritWalletDesign.txt section 11)

- meritWeb is the wallet app. A host passes ONE options object (its injectables) and mounts the wallet here, in its own page, with `mountMeritWeb`.
- Built today: the in-page mount with injected core, snapshot, wallet type, platform, close handler and test sections. In progress or not built: the shared options type, key-holding modes. Section 11 lists what is verified and what is not.
