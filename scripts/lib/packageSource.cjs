// File: scripts/lib/packageSource.cjs
//
// 2026-12-06 (owner: "have the changes in packageAccessManagers just change the package.json directly", and "an override script for the CI build"): the ONE place that decides whether each @sponsorcoin package is installed from its SOURCE (file:./node_source/..., linked, so an edit shows up at once) or from NPM (the published version).
// The tree's source rows (through /api/spCoin/access-manager) and the CI override (scripts/packageSource.cjs) both call this, so there is one rule.
//
// 2026-12-06 (owner: "a json source variable NODE/SOURCE for every package defined at the beginning of the json file"): package.json carries a `packageSources` block right after `version`, one entry per package, 'source' or 'npm'. It is the ONE place to read or edit the choice; the tool writes the matching dependency lines from it (npm only reads those lines, so they must exist too) and `status` flags any line that disagrees with the block.
// What decides what the app runs is the package.json line plus an install: nothing reads a setting at startup. A switch therefore edits the line, installs, and the dev server must be restarted.
//
// The group rule (why one switch can move several packages): a package that is installed from npm brings its own @sponsorcoin dependencies from npm, so if those were linked source copies the app would load two copies of one library. Therefore
//   to NPM:    the package and everything it depends on (transitively) go to npm together;
//   to SOURCE: the package and everything that depends on it (transitively, among the app's packages) go to source together.
// Packages with no @sponsorcoin dependency in common (spcoin-lib, spcoin-data, ...) switch alone.
'use strict';
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const SCOPE = '@sponsorcoin/';
const DEP_KEYS = ['dependencies', 'devDependencies', 'optionalDependencies'];

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** name -> { dir (absolute), rel (posix, from the app root), version, deps: [@sponsorcoin names it needs] } for every package under <root>/node_source. */
function scanSources(root) {
  const base = path.join(root, 'node_source');
  const found = {};
  if (!fs.existsSync(base)) return found;
  for (const top of fs.readdirSync(base)) {
    const scopeDir = path.join(base, top, 'packages', '@sponsorcoin');
    if (!fs.existsSync(scopeDir)) continue;
    for (const name of fs.readdirSync(scopeDir)) {
      const dir = path.join(scopeDir, name);
      const manifest = path.join(dir, 'package.json');
      if (!fs.existsSync(manifest)) continue;
      const pkg = readJson(manifest);
      const deps = new Set();
      for (const key of [...DEP_KEYS, 'peerDependencies']) {
        for (const dep of Object.keys(pkg[key] || {})) if (dep.startsWith(SCOPE) && dep !== pkg.name) deps.add(dep);
      }
      found[pkg.name] = { dir, rel: `node_source/${top}/packages/@sponsorcoin/${name}`, version: pkg.version, deps: [...deps] };
    }
  }
  return found;
}

function installedKind(root, name) {
  const dir = path.join(root, 'node_modules', name);
  try {
    const st = fs.lstatSync(dir);
    const version = readJson(path.join(dir, 'package.json')).version;
    return { kind: st.isSymbolicLink() ? 'source' : 'npm', version };
  } catch {
    return { kind: 'missing', version: '' };
  }
}

/** One row per @sponsorcoin package the app declares: what its package.json line says, and what is actually installed. */
function status(root) {
  const appPkg = readJson(path.join(root, 'package.json'));
  const sources = scanSources(root);
  const rows = [];
  const seen = new Set();
  for (const key of DEP_KEYS) {
    for (const [name, spec] of Object.entries(appPkg[key] || {})) {
      if (!name.startsWith(SCOPE) || seen.has(name)) continue;
      seen.add(name);
      const installed = installedKind(root, name);
      const fromLine = String(spec).startsWith('file:') ? 'source' : 'npm';
      const fromBlock = appPkg.packageSources?.[name];
      rows.push({
        name,
        declared: fromBlock ?? fromLine,
        drift: fromBlock !== undefined && fromBlock !== fromLine,
        spec: String(spec),
        installed: installed.kind,
        installedVersion: installed.version,
        sourceVersion: sources[name]?.version ?? '',
        hasSource: Boolean(sources[name]),
      });
    }
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

/** The packages one switch moves (see the group rule above), limited to the ones the app declares. */
function group(root, names, mode) {
  const declared = new Set(status(root).map((r) => r.name));
  const sources = scanSources(root);
  const out = new Set();
  const visit = (name) => {
    if (out.has(name) || !declared.has(name)) return;
    out.add(name);
    if (mode === 'npm') {
      for (const dep of sources[name]?.deps ?? []) visit(dep);
    } else {
      for (const [other, info] of Object.entries(sources)) if (info.deps.includes(name)) visit(other);
    }
  };
  names.forEach(visit);
  return [...out];
}

function lineFor(sources, name, mode) {
  return mode === 'source' ? `file:./${sources[name].rel}` : `^${sources[name].version}`;
}

/** Writes package.json with the packageSources block placed right after `version` (the top of the file), keys sorted. */
function writePackageJson(file, pkg, block, eol, finalNewline) {
  const sorted = Object.fromEntries(Object.entries(block).sort(([a], [b]) => a.localeCompare(b)));
  const out = {};
  for (const [k, v] of Object.entries(pkg)) {
    if (k === 'packageSources') continue;
    out[k] = v;
    if (k === 'version') out.packageSources = sorted;
  }
  if (!('packageSources' in out)) out.packageSources = sorted;
  fs.writeFileSync(file, JSON.stringify(out, null, 2).replace(/\n/g, eol) + (finalNewline ? eol : ''));
}

/** Make every dependency line match the packageSources block (after the block was edited by hand, or by CI). Installs unless options.install is false. */
function sync(root, options = {}) {
  const rows = status(root);
  const drifted = rows.filter((r) => r.drift);
  if (!drifted.length) return { changed: [], group: [], installOutput: '' };
  const file = path.join(root, 'package.json');
  const raw = fs.readFileSync(file, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const pkg = JSON.parse(raw);
  const sources = scanSources(root);
  const changed = [];
  for (const r of drifted) {
    if (!sources[r.name]) return { changed: [], refused: `${r.name} has no folder under node_source, so it cannot be switched.` };
    if (options.verifyPublished && r.declared === 'npm' && !npmView(`${r.name}@${sources[r.name].version}`)) return { changed: [], refused: `${r.name}@${sources[r.name].version} is not published on npm yet (publish it first), so it cannot be switched to npm.` };
  }
  for (const r of drifted) {
    const next = lineFor(sources, r.name, r.declared);
    for (const key of DEP_KEYS) {
      if (pkg[key]?.[r.name] !== undefined && pkg[key][r.name] !== next) {
        changed.push({ name: r.name, from: pkg[key][r.name], to: next });
        pkg[key][r.name] = next;
      }
    }
    // 2026-12-07: an `overrides` entry for the same package (it forces one shared copy) must follow the mode: the folder for source, the direct dependency ($name) for npm. A folder override beside an npm dependency is EOVERRIDE.
    if (pkg.overrides && pkg.overrides[r.name] !== undefined) {
      const o = r.declared === 'source' ? next : '$' + r.name;
      if (pkg.overrides[r.name] !== o) {
        changed.push({ name: r.name + ' (override)', from: pkg.overrides[r.name], to: o });
        pkg.overrides[r.name] = o;
      }
    }
  }
  writePackageJson(file, pkg, pkg.packageSources ?? {}, eol, raw.endsWith('\n'));
  let installOutput = '';
  if (options.install !== false && changed.length) {
    const args = ['install', '--legacy-peer-deps'];
    if (options.lock === false) args.push('--no-package-lock');
    const r = cp.spawnSync('npm', args, { cwd: root, shell: true, encoding: 'utf8' });
    installOutput = (r.stdout || '') + (r.stderr || '');
    if (r.status !== 0) return { changed, refused: `npm install failed:\n${installOutput.split('\n').slice(-12).join('\n')}` };
  }
  return { changed, installOutput, group: drifted.map((r) => r.name) };
}

// 2026-12-07 (owner: a tree click must be instant): the registry is asked only when options.verifyPublished is set (the CI override). Clicks and syncNPM never ask here; npmSync.cjs checks and publishes later, and only for packages set to npm.
function npmView(spec) {
  const r = cp.spawnSync('npm', ['view', spec, 'version', '--prefer-online'], { shell: true, encoding: 'utf8' });
  return r.status === 0 && r.stdout.trim() !== '';
}

/**
 * Switch packages. `names` may be ['all']. Edits the package.json lines, then (unless install is false) installs.
 * options: { install: true, lock: true }  lock false = leave package-lock.json alone (the CI override: the lock stays as committed).
 * Returns { changed: [{name, from, to}], refused?: string }. Refuses (changes nothing) when a package has no source folder, or its source version is not published on npm.
 */
function apply(root, mode, names, options = {}) {
  if (mode !== 'source' && mode !== 'npm') throw new Error(`mode must be source or npm, not ${mode}`);
  const install = options.install !== false;
  const rows = status(root);
  const all = rows.map((r) => r.name);
  const wanted = names.length === 1 && names[0] === 'all' ? all : names.map((n) => (n.startsWith(SCOPE) ? n : SCOPE + n));
  for (const n of wanted) if (!all.includes(n)) return { changed: [], refused: `${n} is not an @sponsorcoin dependency of this app.` };
  const sources = scanSources(root);
  const targets = group(root, wanted, mode);
  for (const n of targets) {
    if (!sources[n]) return { changed: [], refused: `${n} has no folder under node_source, so it cannot be switched.` };
    if (options.verifyPublished && mode === 'npm' && !npmView(`${n}@${sources[n].version}`)) return { changed: [], refused: `${n}@${sources[n].version} is not published on npm yet (publish it first), so it cannot be switched to npm.` };
  }
  const file = path.join(root, 'package.json');
  const raw = fs.readFileSync(file, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const pkg = JSON.parse(raw);
  const changed = [];
  const blockBefore = JSON.stringify(pkg.packageSources ?? {});
  const blockNext = { ...(pkg.packageSources ?? {}) };
  for (const n of targets) {
    blockNext[n] = mode;
    const next = lineFor(sources, n, mode);
    for (const key of DEP_KEYS) {
      // a line already on npm stays as it is (its range is the owner's choice): only a source link is rewritten to a version
      const alreadyNpm = mode === 'npm' && !String(pkg[key]?.[n] ?? 'file:').startsWith('file:');
      if (pkg[key]?.[n] !== undefined && pkg[key][n] !== next && !alreadyNpm) {
        changed.push({ name: n, from: pkg[key][n], to: next });
        pkg[key][n] = next;
      }
    }
    // 2026-12-07: an `overrides` entry for the same package must follow the mode (folder for source, $name = the direct dependency for npm); a folder override beside an npm dependency is EOVERRIDE.
    if (pkg.overrides && pkg.overrides[n] !== undefined) {
      const o = mode === 'source' ? next : '$' + n;
      if (pkg.overrides[n] !== o) {
        changed.push({ name: n + ' (override)', from: pkg.overrides[n], to: o });
        pkg.overrides[n] = o;
      }
    }
  }
  const blockChanged = JSON.stringify(blockNext) !== blockBefore;
  if (changed.length || blockChanged) writePackageJson(file, pkg, blockNext, eol, raw.endsWith('\n'));
  let installOutput = '';
  if (install && changed.length) {
    const args = ['install', '--legacy-peer-deps'];
    if (options.lock === false) args.push('--no-package-lock');
    const r = cp.spawnSync('npm', args, { cwd: root, shell: true, encoding: 'utf8' });
    installOutput = (r.stdout || '') + (r.stderr || '');
    if (r.status !== 0) return { changed, refused: `npm install failed (package.json was already edited, restore it with git if you do not want it):\n${installOutput.split('\n').slice(-12).join('\n')}` };
  }
  return { changed, installOutput, group: targets };
}

module.exports = { status, group, apply, sync, scanSources };
