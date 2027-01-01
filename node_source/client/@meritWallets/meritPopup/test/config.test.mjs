import assert from 'node:assert/strict';
import { validateConfig, mergeConfig } from '../dist/config.js';

const limits = { iconOrigins: ['https://client.example'], chains: [1, 8453] };

let r = validateConfig({ theme: { accent: '#0af', radius: '8px', font: 'Inter, sans-serif' }, locale: 'en-US', size: { width: 400, height: 700 }, visibleTabs: ['swap', 'send'], siteName: 'Client Shop', siteIcon: 'https://client.example/i.png', defaultChainId: 8453 }, limits);
assert.deepEqual(r.rejected, []);
assert.equal(r.config.siteName, 'Client Shop');
assert.equal(r.config.defaultChainId, 8453);

// raw CSS and script-ish values are dropped, never passed on
r = validateConfig({ theme: { accent: 'red; background:url(http://evil)', background: 'url(http://evil)', font: 'a{b}', radius: '99999px', nope: '#fff' } }, limits);
assert.equal(r.config.theme, undefined);
assert.equal(r.rejected.length, 5);

r = validateConfig({ unknownKey: 1, __proto__: { x: 1 } }, limits);
assert.ok(r.rejected.some((x) => x.key === 'unknownKey'));

r = validateConfig({ siteIcon: 'https://evil.example/i.png', siteName: 'a‮b' }, limits);
assert.equal(r.config.siteIcon, undefined, 'icon from an origin that is not the client\'s');
assert.equal(r.config.siteName, undefined, 'bidi control character');
assert.equal(validateConfig({ siteIcon: 'http://client.example/i.png' }, limits).config.siteIcon, undefined, 'not https');
assert.equal(validateConfig({ siteIcon: 'https://client.example/i.png' }, {}).config.siteIcon, undefined, 'no allowed origins known');
assert.equal(validateConfig({ siteName: '   ' }, limits).config.siteName, undefined);
assert.equal(validateConfig({ siteName: 'x'.repeat(65) }, limits).config.siteName, undefined);

assert.equal(validateConfig({ defaultChainId: 10 }, limits).config.defaultChainId, undefined, 'chain not allowed for this client');
assert.equal(validateConfig({ size: { width: 100 } }, limits).config.size, undefined);
assert.equal(validateConfig({ size: { width: 400.5 } }, limits).config.size, undefined);
assert.equal(validateConfig({ visibleTabs: ['swap', 'swap'] }, limits).config.visibleTabs, undefined);
assert.equal(validateConfig({ visibleTabs: ['admin'] }, limits).config.visibleTabs, undefined);
assert.equal(validateConfig({ locale: 'en_US;x' }, limits).config.locale, undefined);
assert.deepEqual(validateConfig(undefined).rejected, []);
assert.equal(validateConfig([1]).rejected.length, 1);
assert.equal(validateConfig('x').rejected.length, 1);

const merged = mergeConfig({ theme: { accent: '#111', text: '#222' }, locale: 'en' }, { theme: { accent: '#333' }, siteName: 'S' });
assert.deepEqual(merged, { theme: { accent: '#333', text: '#222' }, locale: 'en', siteName: 'S' });
console.log('PASS config');
