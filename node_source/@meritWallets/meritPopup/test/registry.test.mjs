import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { parseClientRecord, checkRecordUsable, verifyClientRecord, loadClientRecord } from '../dist/registry.js';

const subtle = webcrypto.subtle;
const pair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publicKey = await subtle.exportKey('jwk', pair.publicKey);
const sign = async (text) => Buffer.from(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(text))).toString('base64');

const good = { clientId: 'client-one', origins: ['https://client.example', 'http://localhost:4000'], chains: [1, 8453], features: ['swap'], maxSessionMinutes: 30 };
const text = JSON.stringify(good);
const sig = await sign(text);

let r = await verifyClientRecord(text, sig, publicKey);
assert.deepEqual(r.record, good);

// tampered text, wrong key, garbage signature
r = await verifyClientRecord(text.replace('client.example', 'evil.example'), sig, publicKey);
assert.ok(r.error && !r.record, 'tampered record');
const other = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
r = await verifyClientRecord(text, sig, await subtle.exportKey('jwk', other.publicKey));
assert.ok(r.error && !r.record, 'signed by a different key');
r = await verifyClientRecord(text, '!!!', publicKey);
assert.ok(r.error && !r.record);

// parse rules
assert.ok(parseClientRecord({ ...good, origins: ['https://*.example'] }).error, 'wildcard origin');
assert.ok(parseClientRecord({ ...good, origins: ['https://client.example/path'] }).error, 'origin with a path');
assert.ok(parseClientRecord({ ...good, origins: [] }).error);
assert.ok(parseClientRecord({ ...good, clientId: 'Bad Id' }).error);
assert.ok(parseClientRecord({ ...good, chains: [] }).error);
assert.ok(parseClientRecord({ ...good, chains: [0] }).error);
assert.ok(parseClientRecord([]).error);
assert.ok(parseClientRecord({ ...good, maxSessionMinutes: 0 }).error);

// usable now?
assert.equal(checkRecordUsable({ ...good, revoked: true }).ok, false);
assert.equal(checkRecordUsable({ ...good, notBefore: Date.now() + 100000 }).ok, false);
assert.equal(checkRecordUsable({ ...good, expiresAt: Date.now() - 1 }).ok, false);
assert.equal(checkRecordUsable(good).ok, true);

const revoked = JSON.stringify({ ...good, revoked: true });
r = await verifyClientRecord(revoked, await sign(revoked), publicKey);
assert.ok(r.error && !r.record, 'a validly signed but revoked record is refused');

// loading: both files must come back
const fetchFn = async (url) => (url.endsWith('.sig') ? { ok: true, status: 200, text: async () => sig } : { ok: true, status: 200, text: async () => text });
r = await loadClientRecord({ recordUrl: 'https://w/client.json', signatureUrl: 'https://w/client.json.sig', publicKey, fetchFn });
assert.equal(r.record?.clientId, 'client-one');
r = await loadClientRecord({ recordUrl: 'https://w/client.json', signatureUrl: 'https://w/client.json.sig', publicKey, fetchFn: async () => ({ ok: false, status: 404, text: async () => '' }) });
assert.ok(r.error);
r = await loadClientRecord({ recordUrl: 'x', signatureUrl: 'y', publicKey, fetchFn: async () => { throw new Error('offline'); } });
assert.ok(r.error);
console.log('PASS registry');
