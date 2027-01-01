// Two origins on this machine, the way production has two: a CLIENT site (http://localhost:4100) and the WALLET we host (http://localhost:4200). Also signs the client record with a throwaway key made at start-up.
// Run: npm run demo, then open http://localhost:4100 and press "Open wallet".
// Demo only: the key pair lives in memory; in production the signing key stays on our side and the wallet carries only the public key.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const CLIENT_PORT = Number(process.env.CLIENT_PORT || 4100);
const WALLET_PORT = Number(process.env.WALLET_PORT || 4200);
const CLIENT_ORIGIN = `http://localhost:${CLIENT_PORT}`;
const WALLET_ORIGIN = `http://localhost:${WALLET_PORT}`;

const subtle = webcrypto.subtle;
const pair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publicKey = await subtle.exportKey('jwk', pair.publicKey);
const recordText = JSON.stringify({ clientId: 'demo-client', origins: [CLIENT_ORIGIN], chains: [1, 8453] });
const signature = Buffer.from(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(recordText))).toString('base64');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css' };

function serve(port, dir, extra) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const send = (code, body, type = 'text/plain; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
    const hit = extra?.[url.pathname];
    if (hit) return send(200, hit[0], hit[1]);
    let file;
    if (url.pathname.startsWith('/dist/')) file = path.join(root, url.pathname);
    else file = path.join(dir, url.pathname === '/' ? 'index.html' : url.pathname);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(404, 'not found');
    send(200, fs.readFileSync(file), TYPES[path.extname(file)] || 'application/octet-stream');
  });
  server.listen(port, () => console.log(`${dir === path.join(here, 'client') ? 'client' : 'wallet'} on http://localhost:${port}`));
}

serve(CLIENT_PORT, path.join(here, 'client'), { '/origins.json': [JSON.stringify({ wallet: process.env.WALLET_URL || WALLET_ORIGIN + '/', clientId: process.env.CLIENT_ID || 'demo-client' }), TYPES['.json']] });
serve(WALLET_PORT, path.join(here, 'wallet'), {
  '/client.json': [recordText, TYPES['.json']],
  '/client.json.sig': [signature, 'text/plain'],
  '/publicKey.json': [JSON.stringify(publicKey), TYPES['.json']],
});
