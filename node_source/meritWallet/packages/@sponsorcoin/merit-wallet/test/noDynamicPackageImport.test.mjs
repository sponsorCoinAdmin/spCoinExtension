// File: test/noDynamicPackageImport.test.mjs
//
// 2026-11-16: merit-wallet must not load a @sponsorcoin/* package with a dynamic import(...). The Refresh sequence (walletRefresh.ts) did, for the engine; in the extension's bundle that made the bundler split the shared chunks into a cycle
// (dist <-> sidepanel <-> chainRpc), the background script threw "r is not a function" while loading and never answered a message, and the CI's extension walk hung for 25 minutes. A static import is the rule.
// Run: node test/noDynamicPackageImport.test.mjs      MUTANT=dynamic runs against a copy that has the dynamic import again and must report a failure.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, '..', 'src');
const m = process.env.MUTANT;
const DYNAMIC = /\bimport\(\s*['"]@sponsorcoin\//;

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(f);
    else if (/\.(ts|tsx)$/.test(e.name) && !e.name.endsWith('.d.ts')) yield f;
  }
}
const read = (f) => fs.readFileSync(f, 'utf8').split('\r\n').join('\n');
const stripComments = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');

const results = [];
const test = (name, fn) => { try { fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

test('no source file loads a @sponsorcoin/* package with a dynamic import(...)', () => {
  const offenders = [];
  for (const f of walk(SRC)) {
    let text = stripComments(read(f));
    if (m === 'dynamic' && f.endsWith('walletRefresh.ts')) text += "\nawait import('@sponsorcoin/spcoin-exchange-engine');\n";
    if (DYNAMIC.test(text)) offenders.push(path.relative(SRC, f).split(path.sep).join('/'));
  }
  assert.deepEqual(offenders, [], 'dynamic import of a @sponsorcoin package in: ' + offenders.join(', ') + ' (use a static import)');
});
test('the Refresh sequence imports the engine statically', () => {
  const text = read(path.join(SRC, 'walletRefresh.ts'));
  assert.ok(/^import \{ invalidateAllProfileCaches \} from '@sponsorcoin\/spcoin-exchange-engine';/m.test(text));
});

let failed = 0;
for (const [status, name] of results) { console.log(status + ' ' + name); if (status === 'FAIL') failed++; }
process.exit(failed ? 1 : 0);
