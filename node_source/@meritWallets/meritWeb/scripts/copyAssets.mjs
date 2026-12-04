// File: scripts/copyAssets.mjs
//
// The images and data files the wallet asks for (/assets/...) come from the spcoin-data package. This copies them into public/assets before a dev server or a build (npm's predev and prebuild), so the page serves them like any other file
// and the repo holds no second copy (public/assets is not committed).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = path.join(root, 'node_modules', '@sponsorcoin', 'spcoin-data', 'assets');
const to = path.join(root, 'app', 'public', 'assets');
if (!fs.existsSync(from)) { console.error('copyAssets: spcoin-data assets not found at ' + from + ' (run npm install)'); process.exit(1); }
fs.rmSync(to, { recursive: true, force: true });
fs.mkdirSync(path.dirname(to), { recursive: true });
fs.cpSync(from, to, { recursive: true });
console.log('copyAssets: ' + to);
