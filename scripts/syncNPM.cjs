// File: scripts/syncNPM.cjs
//
// 2026-12-07 (owner: "a new script before the build called syncNPM"; the tree only edits package.json, no npm install runs on a click): the ONE step that runs before a dev start or a build (the `runfe` alias, `npm run syncNPM`).
//   1. Package lines: makes every dependency line match the packageSources block (a tree click only edits the block and the line).
//   2. Publish: for every package set to "npm" (and the packages they need), checks the published copy against the source. When something is missing or changed it asks for the authenticator code, publishes in dependency order
//      (scripts/npmSync.cjs --otp --bump) and WAITS until npm serves the versions. Nothing after this runs until that is done. A wrong or expired code is asked again, up to three times.
//   3. Install: one `npm install` when what is installed disagrees with package.json (a package linked to node_source that should be npm, or the other way round).
// Exit 0: ready to start. Exit 1: stopped (the caller must not start the server). CI never publishes and never asks (it only checks, as the build's prebuild gate does).
//
//   node scripts/syncNPM.cjs [--root <dir>] [--no-install]
'use strict';
const path = require('path');
const cp = require('child_process');
const readline = require('readline');
const { status } = require('./lib/packageSource.cjs');

const argv = process.argv.slice(2);
const rootIndex = argv.indexOf('--root');
const root = path.resolve(rootIndex >= 0 ? argv[rootIndex + 1] : process.cwd());
const noInstall = argv.includes('--no-install');
const inCi = process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true';
const here = __dirname;
const MAX_TRIES = 3;
// 2026-12-07 (owner: a READY line at the end of the display, to know the program can be run): every successful exit prints it last (the runfe alias sets NO_READY_BANNER: there the banner comes after the server is ready, scripts/devWithReady.sh).
const ready = () => { if (!process.env.NO_READY_BANNER) { console.log(''); console.log('*** READY ***'); } process.exit(0); };

const runInherit = (script, args) => cp.spawnSync(process.execPath, [path.join(here, script), ...args, '--root', root], { cwd: root, stdio: 'inherit' }).status;
const runQuiet = (script, args) => cp.spawnSync(process.execPath, [path.join(here, script), ...args, '--root', root], { cwd: root, encoding: 'utf8' });

function ask(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => { rl.close(); resolve(String(answer || '').trim()); });
  });
}

function mismatches() {
  return status(root).filter((row) => row.drift || row.declared !== row.installed);
}

(async () => {
  // 1. package lines follow the block (no install here: step 3 does it once)
  const synced = runQuiet('packageSource.cjs', ['sync', '--no-install']);
  if (synced.status !== 0) { process.stderr.write(synced.stderr || synced.stdout || 'syncNPM: could not match the package lines to packageSources.\n'); process.exit(1); }
  if (/package\.json edited/.test(synced.stdout || '')) console.log('syncNPM: package lines matched to the packageSources block.');

  // 2. publish what the npm packages need
  let gate = runQuiet('npmSync.cjs', ['--check']);
  if (gate.status === 0) {
    process.stdout.write(gate.stdout || '');
  } else if (gate.status === 3 && !inCi) {
    process.stdout.write((gate.stdout || '') + (gate.stderr || ''));
    if (!process.stdin.isTTY) { console.error('syncNPM: an authenticator code is needed but this is not a terminal. Run: node scripts/npmSync.cjs --otp=<code> --bump'); process.exit(1); }
    let done = false;
    for (let attempt = 1; attempt <= MAX_TRIES && !done; attempt += 1) {
      const code = await ask(`syncNPM: authenticator code to publish to npm (attempt ${attempt} of ${MAX_TRIES}, empty to stop): `);
      if (!code) { console.error('syncNPM: stopped, nothing was published and the server was not started.'); process.exit(1); }
      const code2 = runInherit('npmSync.cjs', [`--otp=${code}`, '--bump']);
      if (code2 === 0) done = true;
      else console.error(`syncNPM: the publish did not finish (exit ${code2}).${attempt < MAX_TRIES ? ' Try again with a fresh code.' : ''}`);
    }
    if (!done) { console.error('syncNPM: stopped. Fix the problem above or set the packages to SOURCE.'); process.exit(1); }
  } else {
    process.stdout.write((gate.stdout || '') + (gate.stderr || ''));
    console.error('syncNPM: the npm check failed' + (inCi ? ' (CI never publishes)' : '') + '.');
    process.exit(1);
  }

  // 3. one install when what is installed disagrees with package.json
  const off = mismatches();
  if (!off.length) { console.log('syncNPM: installed packages match package.json.'); ready(); }
  console.log('syncNPM: installed packages differ from package.json: ' + off.map((r) => r.name.replace('@sponsorcoin/', '') + ' (' + r.declared + ' wanted, ' + r.installed + ' installed)').join(', '));
  if (noInstall) { console.log('syncNPM: --no-install given, not installing.'); ready(); }
  // 2026-12-07 (owner: the server still ran node_source after "npm" was chosen): `npm install` does NOT replace an existing link into node_source with a downloaded copy (the lock file keeps `link: true` for it), so the links of the packages that
  // are now npm are removed first (the link only, never the folder it points to: `rmdir` / unlink do not follow it) and their lock entries dropped; the install then downloads the published copies.
  const fs = require('fs');
  const toNpm = off.filter((r) => r.declared === 'npm' && r.installed === 'source');
  if (toNpm.length) {
    const lockFile = path.join(root, 'package-lock.json');
    let lock = null;
    try { lock = JSON.parse(fs.readFileSync(lockFile, 'utf8')); } catch { /* no lock file yet */ }
    for (const row of toNpm) {
      const link = path.join(root, 'node_modules', ...row.name.split('/'));
      try {
        if (process.platform === 'win32') cp.execSync(`cmd /c rmdir "${link}"`, { stdio: 'ignore' });
        else fs.unlinkSync(link);
      } catch (error) { console.error(`syncNPM: could not remove the link for ${row.name}: ${error.message}`); process.exit(1); }
      if (lock && lock.packages) {
        const entry = lock.packages['node_modules/' + row.name];
        if (entry && entry.link) { delete lock.packages['node_modules/' + row.name]; if (entry.resolved) delete lock.packages[entry.resolved]; }
      }
    }
    if (lock) { const raw = fs.readFileSync(lockFile, 'utf8'); const eol = raw.includes('\r\n') ? '\r\n' : '\n'; fs.writeFileSync(lockFile, JSON.stringify(lock, null, 2).replace(/\n/g, eol) + (raw.endsWith('\n') ? eol : '')); }
    console.log('syncNPM: removed the node_source links of ' + toNpm.map((r) => r.name.replace('@sponsorcoin/', '')).join(', ') + ' so npm can download the published copies.');
  }
  const installed = cp.spawnSync('npm', ['install', '--legacy-peer-deps', '--no-audit', '--no-fund'], { cwd: root, stdio: 'inherit', shell: true });
  if (installed.status !== 0) { console.error('syncNPM: npm install failed, the server was not started.'); process.exit(1); }
  const still = mismatches();
  if (still.length) { console.error('syncNPM: STOPPED. Still differing after the install: ' + still.map((r) => r.name + ' (' + r.declared + ' wanted, ' + r.installed + ' installed)').join(', ')); process.exit(1); }
  ready();
})();
