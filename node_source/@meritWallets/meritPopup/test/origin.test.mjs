import assert from 'node:assert/strict';
import { normalizeOrigin, isAllowedOrigin } from '../dist/origin.js';

assert.equal(normalizeOrigin('https://Example.com:443/path?q=1'), 'https://example.com');
assert.equal(normalizeOrigin('http://localhost:3000/x'), 'http://localhost:3000');
assert.equal(normalizeOrigin('http://127.0.0.1:8080'), 'http://127.0.0.1:8080');
assert.equal(normalizeOrigin('http://example.com'), undefined, 'plain http only for local hosts');
assert.equal(normalizeOrigin('https://user:pw@example.com'), undefined, 'credentials');
assert.equal(normalizeOrigin('javascript:alert(1)'), undefined);
assert.equal(normalizeOrigin('not a url'), undefined);
assert.equal(normalizeOrigin(''), undefined);
assert.equal(normalizeOrigin(5), undefined);
assert.equal(normalizeOrigin('https://' + 'a'.repeat(300) + '.com'), undefined);

const allowed = ['https://client.example', 'http://localhost:4000'];
assert.equal(isAllowedOrigin('https://client.example', allowed), true);
assert.equal(isAllowedOrigin('https://client.example:443', allowed), true, 'default port normalizes');
assert.equal(isAllowedOrigin('https://evil.client.example', allowed), false, 'subdomain');
assert.equal(isAllowedOrigin('https://client.example.evil.com', allowed), false, 'prefix trick');
assert.equal(isAllowedOrigin('http://client.example', allowed), false, 'scheme');
assert.equal(isAllowedOrigin('https://client.example', ['https://*.example']), false, 'no wildcards');
assert.equal(isAllowedOrigin('https://client.example', ['*']), false);
assert.equal(isAllowedOrigin('null', allowed), false);
assert.equal(isAllowedOrigin('https://client.example', ['https://client.example/path']), false, 'an entry with a path never matches');
assert.equal(isAllowedOrigin('https://client.example', []), false);
console.log('PASS origin');
