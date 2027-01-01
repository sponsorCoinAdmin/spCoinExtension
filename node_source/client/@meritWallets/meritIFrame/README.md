# @meritWallets/meritIFrame

Kept for reference, NOT used by any other package or app (2026-11-25, owner decision: wallets mount meritWeb directly; no iframe).

What it holds: a checked message protocol for framing a wallet page (hello/init/ready, request/response, a fixed set of host actions), `mountMeritIFrame`, `awaitParentInit`, `injectablesFromParent`, wallet URL resolution and `openStandaloneWallet`.

- `npm run build` / `npm run typecheck` / `npm test` (protocol, walletUrl, injectables tests).
- Nothing outside this folder may import or reference it.
