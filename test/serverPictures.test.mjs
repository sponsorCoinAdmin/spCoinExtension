// File: test/serverPictures.test.mjs   Run: node --experimental-strip-types test/serverPictures.test.mjs
import assert from 'node:assert/strict';
// Node strips the types itself: node --experimental-strip-types test/serverPictures.test.mjs
const { rewritePictureUrl, installServerPictures } = await import('../src/serverPictures.ts');
const results = []; const test = (n, f) => { try { f(); results.push(['PASS', n]); } catch (e) { results.push(['FAIL', n + ' :: ' + e.message]); } };
const S = 'https://sponsorcoin.org';
const ADDR = '0XF39FD6E51AAD88F6F4CE6AB8827279CFFFB92266';

test('account avatars and chain/token logos go to the server', () => {
  assert.equal(rewritePictureUrl(`/assets/accounts/${ADDR}/avatar.png`, S), `${S}/assets/accounts/${ADDR}/avatar.png`);
  assert.equal(rewritePictureUrl('/assets/blockchains/8453/contracts/0XABC/logo.png', S), `${S}/assets/blockchains/8453/contracts/0XABC/logo.png`);
  assert.equal(rewritePictureUrl('/assets/blockchains/31337/network.png', S + '/'), `${S}/assets/blockchains/31337/network.png`);
});
test('the query (cache bust) is kept; an extension-absolute address is handled', () => {
  assert.equal(rewritePictureUrl(`/assets/accounts/${ADDR}/avatar.png?v=123`, S), `${S}/assets/accounts/${ADDR}/avatar.png?v=123`);
  assert.equal(rewritePictureUrl('chrome-extension://abcdef/assets/blockchains/1/logo.png', S), `${S}/assets/blockchains/1/logo.png`);
});
test('everything else is left alone: miscellaneous, wallets, data files, other sites', () => {
  for (const u of ['/assets/miscellaneous/Anonymous.png', '/assets/wallets/metamask/wallet.png', '/assets/blockchains/1/tokenlist.json', '/assets/accounts/recipients.accounts.json', 'https://example.com/assets/accounts/x/avatar.png', '/api/spCoin/accounts', 'data:image/png;base64,AAAA'])
    assert.equal(rewritePictureUrl(u, S), u, u);
});
test('install: img src property, setAttribute and fetch are rewritten; the server is read at call time', async () => {
  const sets = []; let fetched = [];
  class Img { set src(v) { sets.push(['prop', v]); } get src() { return ''; } }
  class El { setAttribute(n, v) { sets.push(['attr:' + n, v]); } }
  class ImgEl extends El {}
  const win = { fetch: async (u) => { fetched.push(u); return {}; }, HTMLImageElement: ImgEl, Element: El };
  Object.defineProperty(ImgEl.prototype, 'src', Object.getOwnPropertyDescriptor(Img.prototype, 'src'));
  let server = 'http://localhost:3000';
  installServerPictures(() => server, win); installServerPictures(() => server, win); // idempotent
  const img = new ImgEl(); img.src = `/assets/accounts/${ADDR}/avatar.png`; img.setAttribute('src', '/assets/blockchains/1/logo.png'); img.setAttribute('alt', '/assets/blockchains/1/logo.png');
  server = S; await win.fetch('/assets/accounts/' + ADDR + '/avatar.png'); await win.fetch('/assets/miscellaneous/info.png');
  assert.deepEqual(sets, [['prop', `http://localhost:3000/assets/accounts/${ADDR}/avatar.png`], ['attr:src', 'http://localhost:3000/assets/blockchains/1/logo.png'], ['attr:alt', '/assets/blockchains/1/logo.png']]);
  assert.deepEqual(fetched, [`${S}/assets/accounts/${ADDR}/avatar.png`, '/assets/miscellaneous/info.png']);
});
for (const [s, n] of results) console.log(s + '  ' + n);
const failed = results.filter(([s]) => s === 'FAIL').length; console.log(failed ? failed + ' failed' : 'all ' + results.length + ' passed'); process.exit(failed ? 1 : 0);
