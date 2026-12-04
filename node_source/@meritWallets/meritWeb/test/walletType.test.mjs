// File: test/walletType.test.mjs
// 2026-11-24: which Merit type the page shows (src/walletType.ts, transpiled on demand).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const js = ts.transpileModule(fs.readFileSync(path.join(here, '..', 'src', 'walletType.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', js)(mod, mod.exports);
const { resolveWalletType } = mod.exports;
assert.equal(resolveWalletType('EXT'), 'EXT');
assert.equal(resolveWalletType('web app'), 'WEB_APP');
assert.equal(resolveWalletType(undefined), 'WEB');
assert.equal(resolveWalletType('ADMIN'), 'WEB');
console.log('4 passed');
