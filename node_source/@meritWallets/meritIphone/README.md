# @meritWallets/meritIPhone

The iPhone app's package (the folder on disk is still `meritIphone`: a lock on it blocked the rename). It holds the iPhone app's **injectables** and mounts the wallet into the page its web view loads as the `IPHONE` type.

- **Injectables:** `copyText`, `openUrl` and `close`, each sent as a message to the app's script message handler named `merit` (`window.webkit.messageHandlers.merit`). Further functions (the keychain, Face ID) are added here when the app has them.
- **Mount:** `mountMeritIPhone({ element, core, snapshot, bridge?, injectables? })` calls `mountMeritWeb` directly. The web view loads the wallet's page, so there is no frame, and no framed storage for Safari to keep apart.
- It does not use the MeritWallet component. The wallet is `@meritWallets/meritWeb`.

```ts
import { mountMeritIPhone } from '@meritWallets/meritIPhone';

mountMeritIPhone({ element: document.getElementById('root')!, core, snapshot });
```

No iPhone app exists in this project yet: the message handler is the contract the app will implement.

## Build and test

```bash
npm run build   # tsc -> dist/
npm test        # the injectables, run without a phone
```

See `docs/design/meritWalletDesign.txt`, section 11.
