// 2026-11-25 (owner: meritWeb runs by itself): the dev server and build of the Merit Wallet web app, on localhost:3101. The page is app/index.html; the shared packages come from this package's own node_modules (scripts/linkLibs.mjs).
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { webcrypto } from 'node:crypto';

const APP = path.resolve(__dirname, 'app');
const SOURCE = path.resolve(__dirname, '..', '..', '..'); // node_source

// proof of what is running: the newest library build and the time this server started, shown in the debug dump's `build` section
function newestDist(dir: string, best = { t: 0, f: '' }): { t: number; f: string } {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) newestDist(full, best);
    else if (e.name.endsWith('.js') && fs.statSync(full).mtimeMs > best.t) { best.t = fs.statSync(full).mtimeMs; best.f = full; }
  }
  return best;
}
function libraryStamp(): string {
  let best = { t: 0, f: '' };
  for (const pkg of ['shared/spcoin-common', 'client/spcoin-panels', 'client/spcoin-exchange-engine', 'client/merit-wallet', 'client/@meritWallets']) {
    try {
      const base = path.join(SOURCE, pkg);
      for (const sub of pkg.endsWith('@meritWallets') ? fs.readdirSync(base) : ['']) {
        const d = path.join(base, sub, 'dist');
        if (fs.existsSync(d)) { const n = newestDist(d); if (n.t > best.t) best = n; }
      }
    } catch { /* package absent */ }
  }
  return best.t ? `${new Date(best.t).toLocaleString()} (${path.basename(best.f)})` : 'unknown';
}


// 2026-11-29 (meritPopup, docs/design/embeddedWalletSecurity.txt section 9.1): DEV ONLY. A throwaway signing key made when this server starts, and a client record signed with it for the pages that may open the popup page (popup.html): the web app, the second dev port and the meritPopup demo.
// The public half is built into the page (__MERIT_REGISTRY_KEY__); the record and its signature are served beside it. In production the signing key stays on our side, the public key is a constant of the build, and no record is generated here.
const DEV_CLIENT = { clientId: 'dev-client', origins: ['http://localhost:3000', 'http://localhost:3100', 'http://localhost:4100'], chains: [31337, 1, 8453] };
const devKeys = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const devPublicKey = await webcrypto.subtle.exportKey('jwk', devKeys.publicKey);
const devRecordText = JSON.stringify(DEV_CLIENT);
const devRecordSignature = Buffer.from(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, devKeys.privateKey, new TextEncoder().encode(devRecordText))).toString('base64');

export default defineConfig({
  root: APP,
  // VITE_BASE=./ builds with relative paths, for a build placed inside another package
  base: process.env.VITE_BASE ?? '/',
  publicDir: path.resolve(APP, 'public'),
  plugins: [
    react(),
    tailwindcss(),
    // dev client record for the meritPopup handshake (served only by the dev server, never built)
    {
      name: 'dev-client-record',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = (req.url ?? '').split('?')[0];
          if (url !== '/client.json' && url !== '/client.json.sig') return next();
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Content-Type', url === '/client.json' ? 'application/json' : 'text/plain');
          res.end(url === '/client.json' ? devRecordText : devRecordSignature);
        });
      },
    },
    // the pictures the wallet shows are copied into app/public/assets by `npm run dev` (predev); a server started with `npx vite` skips that, so copy them here when the folder is missing
    {
      name: 'ensure-public-assets',
      buildStart() {
        if (!fs.existsSync(path.resolve(APP, 'public', 'assets'))) execFileSync(process.execPath, [path.resolve(__dirname, 'scripts', 'copyAssets.mjs')], { stdio: 'inherit' });
      },
    },
  ],
  resolve: {
    // keep the link path (node_modules/@sponsorcoin/...) so Vite pre-bundles each library as a dependency, and one copy of react and the engine is used
    preserveSymlinks: true,
    dedupe: ['react', 'react-dom', 'viem', '@tanstack/react-query', '@sponsorcoin/spcoin-exchange-engine', '@sponsorcoin/spcoin-common', '@sponsorcoin/spcoin-feeds', '@sponsorcoin/spcoin-panels', '@sponsorcoin/merit-wallet'],
  },
  // the libraries read `process.env.NEXT_PUBLIC_DEBUG_*` switches; a plain page has no `process`, so an empty env turns every one off
  define: { 'process.env': '{}', __MERIT_REGISTRY_KEY__: JSON.stringify(devPublicKey), __LIBRARIES_BUILT__: JSON.stringify(libraryStamp()), __SERVER_STARTED__: JSON.stringify(new Date().toLocaleString()) },
  cacheDir: path.resolve(__dirname, 'node_modules', '.vite'),
  optimizeDeps: { force: true, esbuildOptions: { define: { 'process.env': '{}' } } },
  // 2026-11-29 (embedded mode): only the registered client origins may put this page in a frame (the signed record's origin list; in production each client's own wallet origin sends its own list)
  server: { port: 3101, strictPort: true, proxy: { // 2026-12-01: the saved account types live on the web app's server (:3000); the Origin is rewritten so its same-origin write check accepts the wallet's saves
      '/api/spCoin/accounts': { target: 'http://localhost:3000', changeOrigin: true, configure: (proxy) => { proxy.on('proxyReq', (req) => { req.setHeader('origin', 'http://localhost:3000'); }); } } }, fs: { allow: [__dirname, SOURCE] }, headers: { 'Content-Security-Policy': `frame-ancestors 'self' ${DEV_CLIENT.origins.join(' ')}` } },
  build: { outDir: path.resolve(__dirname, 'dist-app'), emptyOutDir: true, rollupOptions: { input: { main: path.resolve(APP, 'index.html'), popup: path.resolve(APP, 'popup.html') } } },
});
