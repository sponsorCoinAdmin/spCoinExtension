// File: test/loader.mjs
//
// 2026-11-19 -- how the meritWeb tests load TypeScript under plain node: each source file is transpiled on demand (no build step, no React), and the common package's public entry (@sponsorcoin/merit-wallet, and its /vault subpath) is answered by
// the pure source modules behind it, so the browser host's own code is tested against the real vault, wallet and send logic without the UI. A module outside those two (viem, node built-ins) loads normally.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const ts = req('typescript');
export const BROWSER_SRC = path.join(HERE, '..', 'src');
export const COMMON_SRC = path.join(HERE, '..', '..', '..', 'meritWallet', 'packages', '@sponsorcoin', 'merit-wallet', 'src');

// the common modules that make up the public entry for the browser host's runtime imports (types are erased and need nothing)
const ROOT_MODULES = ['auth/authenticator', 'auth/resolve', 'auth/authenticationType', 'wallet/wallet', 'send/sendTransfer', 'receipt/transactionReceipts', 'chain/directReads', 'chain/spCoinStakeAbi', 'debug/debugStore'];
const VAULT_MODULES = ['vault/index'];

function makeLoader(srcDir, resolveBare) {
  const cache = new Map();
  const load = (rel) => {
    if (cache.has(rel)) return cache.get(rel).exports;
    const file = path.join(srcDir, rel + '.ts');
    const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const mod = { exports: {} };
    cache.set(rel, mod);
    const dir = path.posix.dirname(rel);
    new Function('require', 'module', 'exports', js)((spec) => {
      if (!spec.startsWith('.')) return resolveBare(spec);
      const target = path.posix.normalize(path.posix.join(dir, spec));
      return fs.existsSync(path.join(srcDir, target + '.ts')) ? load(target) : load(target + '/index');
    }, mod, mod.exports);
    return mod.exports;
  };
  return load;
}

/** A module of the common package's source (pure TypeScript only). */
export const loadCommon = makeLoader(COMMON_SRC, (spec) => req(spec));

const merged = (modules) => Object.assign({}, ...modules.map((m) => ({ ...loadCommon(m) })));
const bare = (spec) => {
  if (spec === '@sponsorcoin/merit-wallet') return merged([...VAULT_MODULES, ...ROOT_MODULES]);
  if (spec === '@sponsorcoin/merit-wallet/vault') return merged(VAULT_MODULES);
  // the ladybug's account-profile section reads the engine's held profiles; these tests have none (the engine is not loaded under plain node)
  if (spec === '@sponsorcoin/spcoin-exchange-engine') return { peekAccountProfile: () => undefined };
  return req(spec);
};

/** A module of the browser host's own source. */
export const load = makeLoader(BROWSER_SRC, bare);
