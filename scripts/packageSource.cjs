// File: scripts/packageSource.cjs
//
// Command line for scripts/lib/packageSource.cjs (the same logic the Access Manager tree rows use).
//
//   node scripts/packageSource.cjs status [--root <dir>]
//   node scripts/packageSource.cjs sync [--root <dir>] [--no-install] [--ci]       make the dependency lines match the packageSources block at the top of package.json (after editing the block by hand)
//   node scripts/packageSource.cjs source <package ...|all> [--root <dir>] [--no-install]
//   node scripts/packageSource.cjs npm    <package ...|all> [--root <dir>] [--no-install]
//   node scripts/packageSource.cjs npm all --ci [--root <dir>]      the CI override: edits package.json and installs WITHOUT touching package-lock.json
//
// <package> may be written with or without the @sponsorcoin/ prefix. --root defaults to the current folder (the web app, the extension and merit-wallet each have their own package.json).
// CI example (build the app against the PUBLISHED packages instead of node_source), run before the build, in place of `npm ci`:
//   node scripts/packageSource.cjs npm all --ci
// Restart the dev server after any switch: the app resolves a package once, at startup.
'use strict';
const path = require('path');
const { status, apply, sync } = require('./lib/packageSource.cjs');

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  if (i === -1) return undefined;
  const value = args[i + 1];
  args.splice(i, name === '--root' ? 2 : 1);
  return value ?? true;
};
const rootArg = flag('--root');
const ci = Boolean(flag('--ci'));
const noInstall = Boolean(flag('--no-install'));
const asJson = Boolean(flag('--json'));  // machine-readable output (the dev route calls this script)
const root = path.resolve(typeof rootArg === 'string' ? rootArg : process.cwd());
const [command, ...names] = args;

if (command === 'status') {
  const rows = status(root);
  if (asJson) { console.log(JSON.stringify({ ok: true, rows })); process.exit(0); }
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`${pad('package', 40)} ${pad('declared', 9)} ${pad('installed', 10)} version (source version)`);
  for (const r of rows) console.log(`${pad(r.name, 40)} ${pad(r.declared.toUpperCase(), 9)} ${pad(r.installed.toUpperCase(), 10)} ${r.installedVersion || '-'} (${r.sourceVersion || 'no source'})${r.drift ? '   <- the dependency line disagrees with packageSources: run sync' : ''}`);
} else if (command === 'sync') {
  const result = sync(root, { install: !noInstall, lock: !ci, verifyPublished: ci });
  if (result.refused) { console.error(result.refused); process.exit(1); }
  if (!result.changed.length) console.log('Nothing to sync: every line matches the packageSources block.');
  for (const c of result.changed) console.log(`${c.name}: ${c.from}  ->  ${c.to}`);
  if (result.changed.length) console.log(noInstall ? 'package.json edited, no install run.' : 'Installed. Restart the dev server to apply.');
} else if (command === 'source' || command === 'npm') {
  if (!names.length) { console.error(`usage: packageSource ${command} <package ...|all>`); process.exit(2); }
  const result = apply(root, command, names, { install: !noInstall, lock: !ci, verifyPublished: ci });
  if (asJson) { console.log(JSON.stringify({ ok: !result.refused, message: result.refused ?? '', changed: result.changed, group: result.group ?? [], rows: status(root) })); process.exit(result.refused ? 1 : 0); }
  if (result.refused) { console.error(result.refused); process.exit(1); }
  if (!result.changed.length) console.log('Nothing to change: already set that way.');
  for (const c of result.changed) console.log(`${c.name}: ${c.from}  ->  ${c.to}`);
  if (result.changed.length) console.log(noInstall ? 'package.json edited, no install run.' : 'Installed. Restart the dev server to apply.');
} else {
  console.error('usage: packageSource <status | source <pkg|all> | npm <pkg|all>> [--root dir] [--ci] [--no-install]');
  process.exit(2);
}
