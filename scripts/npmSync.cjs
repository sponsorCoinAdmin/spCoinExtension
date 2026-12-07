// File: scripts/npmSync.cjs
//
// 2026-12-06 (owner: "to do an npm push I just change SOURCE to NODE and do a build; the build validates whether changes are required for the node and if so pushes the code; otherwise just use source and push nothing"):
// the build's npm gate. It looks only at the packages package.json's `packageSources` block sets to "npm" (and the packages they depend on, which must be on npm with them, see scripts/lib/packageSource.cjs).
//
//   node scripts/npmSync.cjs --check          the build's gate (package.json "prebuild"): publishes NOTHING, installs nothing. Exit 0 when every needed version is on npm and matches the source, exit 3 with the list when something must be published first.
//   node scripts/npmSync.cjs --otp=123456     publish what is needed, in dependency order, then wait until npm serves every published version and prove it with a trial install. Local only: CI never publishes (the gate fails there instead).
//   node scripts/npmSync.cjs --otp=... --bump patch-bump the version of a package whose source changed while its version stayed the same (npm refuses to publish a version twice), then publish.
//   options: --root <dir> (default: the current folder)   --wait <minutes> (default 10)
//
// All packages on "source": nothing is checked, nothing is published, exit 0 at once.
// A package needs publishing when its version is not on npm yet ("unpublished"), or its version is on npm but the source differs from what was published ("changed": the version must be bumped first).
// The tool publishes with the `file:` links between the packages rewritten to version ranges for the publish only (a published manifest with file: paths cannot be installed), then puts package.json back exactly as it was.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const { status, group, scanSources } = require('./lib/packageSource.cjs');

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.findIndex((a) => a === name || a.startsWith(name + '='));
  if (i === -1) return undefined;
  if (argv[i].includes('=')) return argv[i].split('=').slice(1).join('=');
  const next = argv[i + 1];
  return next && !next.startsWith('--') ? next : true;
};
const checkOnly = Boolean(opt('--check'));
const bump = Boolean(opt('--bump'));
const otp = String(opt('--otp') || process.env.NPM_OTP || '').trim();
const waitMinutes = Number(opt('--wait')) || 10;
const root = path.resolve(typeof opt('--root') === 'string' ? opt('--root') : process.cwd());
const inCi = process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true';

const run = (cmd, args, cwd) => cp.spawnSync(cmd, args, { cwd, shell: true, encoding: 'utf8' });
const published = (name, version) => {
  const r = run('npm', ['view', `${name}@${version}`, 'version', '--prefer-online'], root);
  return r.status === 0 && r.stdout.trim() === version;
};
/** Files (other than package.json, which always differs in its link lines) that differ between the published version and the source folder. */
const changedFiles = (name, version, dir) => {
  const r = run('npm', ['diff', `--diff=${name}@${version}`, '--diff=.', '--diff-name-only'], dir);
  return (r.stdout || '').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('npm ') && l !== 'package.json');
};
/**
 * The @sponsorcoin dependency ranges the package would be published with (a `file:` link becomes ^<that package's source version>) against the ranges of the published copy.
 * 2026-12-07: spcoin-hooks@0.0.1 was published depending on spcoin-common ^0.0.2 (exactly 0.0.2 for a 0.0.x version); with spcoin-common 0.0.3 beside it npm would install a SECOND, nested copy of common. The files were identical, so a files-only comparison did not see it.
 */
const dependencyDifferences = (name, src, sources) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(src.dir, 'package.json'), 'utf8'));
  const r = run('npm', ['view', `${name}@${src.version}`, '--json', '--prefer-online'], root);
  let remote = {};
  try { remote = r.stdout.trim() ? JSON.parse(r.stdout) : {}; } catch { return []; }
  const out = [];
  for (const key of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const [dep, spec] of Object.entries(manifest[key] || {})) {
      if (!dep.startsWith('@sponsorcoin/')) continue;
      const wanted = String(spec).startsWith('file:') ? (sources[dep] ? '^' + sources[dep].version : null) : String(spec);
      const publishedSpec = remote?.[key]?.[dep];
      if (wanted && publishedSpec !== wanted) out.push(`${dep}: published ${publishedSpec ?? '(none)'}, would be ${wanted}`);
    }
  }
  return out;
};
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function plan() {
  const rows = status(root);
  const npmNames = rows.filter((r) => r.declared === 'npm').map((r) => r.name);
  if (!npmNames.length) return { npmNames, needs: [], closure: [] };
  const sources = scanSources(root);
  const closure = group(root, npmNames, 'npm');
  const needs = [];
  for (const name of closure) {
    const src = sources[name];
    if (!src) { needs.push({ name, why: 'noSource', detail: 'has no folder under node_source, so it cannot be published from here' }); continue; }
    if (!published(name, src.version)) { needs.push({ name, version: src.version, dir: src.dir, why: 'unpublished' }); continue; }
    const files = changedFiles(name, src.version, src.dir);
    if (files.length) { needs.push({ name, version: src.version, dir: src.dir, why: 'changed', files }); continue; }
    const depDiffs = dependencyDifferences(name, src, sources);
    if (depDiffs.length) needs.push({ name, version: src.version, dir: src.dir, why: 'changed', files: depDiffs, depsOnly: true });
  }
  return { npmNames, needs, closure };
}

const describe = (n) => n.why === 'unpublished' ? `${n.name}@${n.version} is not on npm yet`
  : n.why === 'changed' && n.depsOnly ? `${n.name}@${n.version} is on npm with different dependency ranges (${n.files.slice(0, 3).join('; ')}): bump its version`
  : n.why === 'changed' ? `${n.name}@${n.version} is on npm but the source differs (${n.files.length} file${n.files.length === 1 ? '' : 's'}, e.g. ${n.files.slice(0, 3).join(', ')}): bump its version`
  : `${n.name} ${n.detail}`;

// a checkout without the node_source folders cannot publish anything, so the gate has nothing to decide there
if (!Object.keys(scanSources(root)).length) { console.log('npm gate: no node_source folders here, nothing to check or publish.'); process.exit(0); }
// 2026-12-07: the CI_NPM build installs every package FROM npm (scripts/packageSource.cjs npm all --ci already refused any version that is not published), so the pinned node_source copies are not what is built and
// comparing them with the published files would only report line-ending and README noise. The workflow sets SKIP_NPM_GATE=1 for that build; a PC build never does.
if (process.env.SKIP_NPM_GATE === '1' && inCi) { console.log('npm gate: skipped (CI_NPM installs from npm; every version was verified published).'); process.exit(0); }
const { npmNames, needs, closure } = plan();
if (!npmNames.length) { console.log('npm gate: every package is on SOURCE, nothing to check or publish.'); process.exit(0); }
if (!needs.length) { console.log(`npm gate: ${closure.length} package(s) on npm are published and match the source. Nothing to publish.`); process.exit(0); }

console.error('npm gate: these packages must be published before a build can use them from npm:');
for (const n of needs) console.error('  - ' + describe(n));

if (checkOnly || inCi) {
  console.error(inCi
    ? 'CI never publishes. Publish from your PC first (node scripts/npmSync.cjs --otp=<code> [--bump]), then run the build again, or set these packages to "source" in packageSources.'
    : 'Run: node scripts/npmSync.cjs --otp=<authenticator code> [--bump]   (or set these packages to "source" in packageSources).');
  process.exit(3);
}
if (needs.some((n) => n.why === 'noSource')) { console.error('Cannot publish: a package has no source folder.'); process.exit(1); }
if (needs.some((n) => n.why === 'changed') && !bump) { console.error('Re-run with --bump to patch-bump the changed packages first (npm will not publish a version twice).'); process.exit(3); }
if (!otp) { console.error('NEEDS_OTP: an authenticator code is needed to publish. Re-run with --otp=<code>.'); process.exit(3); }

// 1. bump the versions that changed
const sources = scanSources(root);
for (const n of needs.filter((x) => x.why === 'changed')) {
  const file = path.join(sources[n.name].dir, 'package.json');
  const raw = fs.readFileSync(file, 'utf8');
  const next = n.version.replace(/(\d+)$/, (m) => String(Number(m) + 1));
  fs.writeFileSync(file, raw.replace(/("version"\s*:\s*")[^"]+(")/, `$1${next}$2`));
  console.log(`bumped ${n.name}: ${n.version} -> ${next}`);
  n.version = next;
  n.why = 'unpublished';
}
const versionOf = {};
for (const [name, info] of Object.entries(scanSources(root))) versionOf[name] = JSON.parse(fs.readFileSync(path.join(info.dir, 'package.json'), 'utf8')).version;

// 2. publish in dependency order (a package after the packages it depends on)
const toPublish = needs.slice();
const ordered = [];
const placed = new Set();
const visit = (n) => {
  if (placed.has(n.name)) return;
  placed.add(n.name);
  for (const dep of sources[n.name]?.deps ?? []) { const d = toPublish.find((x) => x.name === dep); if (d) visit(d); }
  ordered.push(n);
};
toPublish.forEach(visit);
for (const n of ordered) {
  const file = path.join(n.dir, 'package.json');
  const original = fs.readFileSync(file, 'utf8');
  const manifest = JSON.parse(original);
  for (const key of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const [dep, spec] of Object.entries(manifest[key] || {})) if (String(spec).startsWith('file:')) manifest[key][dep] = '^' + (versionOf[dep] || (() => { throw new Error('no version for ' + dep); })());
  }
  fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
  let result;
  try { result = run('npm', ['publish', '--access=public', `--otp=${otp}`], n.dir); }
  finally { fs.writeFileSync(file, original.replace(/("version"\s*:\s*")[^"]+(")/, `$1${versionOf[n.name]}$2`)); }
  if (result.status !== 0) {
    console.error(`publish failed for ${n.name}@${versionOf[n.name]}:\n${(result.stderr || result.stdout).split('\n').slice(-10).join('\n')}`);
    console.error('If the code expired, re-run with a fresh --otp. Packages already published are skipped on the next run.');
    process.exit(1);
  }
  console.log(`published ${n.name}@${versionOf[n.name]}`);
}

// 3. wait until npm serves every version we published
const deadline = Date.now() + waitMinutes * 60000;
let pending = ordered.map((n) => ({ name: n.name, version: versionOf[n.name] }));
while (pending.length && Date.now() < deadline) {
  pending = pending.filter((p) => !published(p.name, p.version));
  if (pending.length) { console.log(`waiting for npm to serve: ${pending.map((p) => p.name + '@' + p.version).join(', ')}`); sleep(15000); }
}
if (pending.length) { console.error(`npm still does not serve: ${pending.map((p) => p.name + '@' + p.version).join(', ')} after ${waitMinutes} minutes. Run the build again later.`); process.exit(1); }

// 4. prove the published set installs, in a throwaway folder
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'npmsync-'));
fs.writeFileSync(path.join(tmp, 'package.json'), '{"name":"npmsync-check","version":"1.0.0","private":true}');
const trial = run('npm', ['install', '--ignore-scripts', '--legacy-peer-deps', '--no-audit', '--no-fund', ...ordered.map((n) => `${n.name}@${versionOf[n.name]}`)], tmp);
fs.rmSync(tmp, { recursive: true, force: true });
if (trial.status !== 0) { console.error('The published packages did not install cleanly:\n' + (trial.stderr || '').split('\n').slice(-12).join('\n')); process.exit(1); }
console.log('trial install of the published versions: ok');

// 5. point the app's own npm dependency lines at the versions just published (a line still on a source link is left alone), then install
const appFile = path.join(root, 'package.json');
const appRaw = fs.readFileSync(appFile, 'utf8');
const appPkg = JSON.parse(appRaw);
let linesChanged = false;
for (const n of ordered) {
  for (const key of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    const current = appPkg[key]?.[n.name];
    const next = '^' + versionOf[n.name];
    if (current !== undefined && !String(current).startsWith('file:') && current !== next) { appPkg[key][n.name] = next; linesChanged = true; console.log(`${n.name}: ${current} -> ${next}`); }
  }
}
if (linesChanged) {
  const eol = appRaw.includes('\r\n') ? '\r\n' : '\n';
  fs.writeFileSync(appFile, JSON.stringify(appPkg, null, 2).replace(/\n/g, eol) + (appRaw.endsWith('\n') ? eol : ''));
  const installed = run('npm', ['install', '--legacy-peer-deps'], root);
  if (installed.status !== 0) { console.error('npm install failed:\n' + (installed.stderr || '').split('\n').slice(-12).join('\n')); process.exit(1); }
}
console.log(`npm gate: published ${ordered.length} package(s) and verified them. Commit the version bumps in node_source (and the lock/package.json if they changed), then build.`);
process.exit(0);
