# @meritWallets/meritAndroid

The Android app's package. It holds the Android app's **injectables** and mounts the wallet into the page its web view loads as the `ANDROID` type.

- **Injectables:** `copyText`, `openUrl` and `close`, each done through the app's native bridge, the JavaScript interface named `MeritAndroid` (`WebView.addJavascriptInterface`). A bridge method that is missing is not offered. Further functions (the keystore, biometrics) are added here when the app has them.
- **Mount:** `mountMeritAndroid({ element, core, snapshot, bridge?, injectables? })` calls `mountMeritWeb` directly: the web view loads the wallet's page, so there is no frame.
- It does not use the MeritWallet component. The wallet is `@meritWallets/meritWeb`.

```ts
import { mountMeritAndroid } from '@meritWallets/meritAndroid';

mountMeritAndroid({ element: document.getElementById('root')!, core, snapshot });
```

No Android app exists in this project yet: the bridge is the contract the app will implement.

## Build and test

```bash
npm run build   # tsc -> dist/
npm test        # the injectables, run without a phone
```

See `docs/design/meritWalletDesign.txt`, section 11.
