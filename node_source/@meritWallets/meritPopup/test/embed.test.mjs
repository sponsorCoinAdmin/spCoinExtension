// Embedded mode: the wallet in a frame inside the page. The handle's messages come from the frame's contentWindow (`source`), not from the handle itself; everything else is the popup protocol.
import assert from 'node:assert/strict';
import { createMeritWallet, fitHeight, FIT_MIN_HEIGHT } from '../dist/client/index.js';
import { awaitOpenerInit } from '../dist/page/opener.js';

const CLIENT_ORIGIN = 'https://client.example';
const WALLET_ORIGIN = 'https://wallet.example';
const record = { clientId: 'client-one', origins: [CLIENT_ORIGIN], chains: [1] };
const t = { setInterval: (h, ms) => setInterval(h, ms), clearInterval: (h) => clearInterval(h), setTimeout: (h, ms) => setTimeout(h, ms), clearTimeout: (h) => clearTimeout(h) };
const screen = { left: 0, top: 0, width: 1920, height: 1040 };

function world() {
  const clientListeners = new Set();
  const frameListeners = new Set();
  const container = { frames: 0 };
  // inside the frame, window.parent is the page; the page sees the frame's contentWindow as the source
  const parentWin = { closed: false, postMessage(data, to) { if (to !== CLIENT_ORIGIN) return; queueMicrotask(() => clientListeners.forEach((l) => l({ data, origin: WALLET_ORIGIN, source: contentWindow }))); } };
  const contentWindow = { postMessage(data, to) { if (to !== WALLET_ORIGIN) return; queueMicrotask(() => frameListeners.forEach((l) => l({ data, origin: CLIENT_ORIGIN, source: parentWin }))); } };
  let connected = true;
  const env = {
    ...t, origin: CLIENT_ORIGIN, opener: { left: 0, top: 0, width: 1200, height: 800 }, screen,
    open: () => null,
    addEventListener: (_x, l) => clientListeners.add(l),
    removeEventListener: (_x, l) => clientListeners.delete(l),
    createFrame: (c) => { c.frames += 1; return { get closed() { return !connected; }, source: contentWindow, postMessage: (d, o) => contentWindow.postMessage(d, o), focus() {}, close() { connected = false; } }; },
  };
  const pageEnv = { ...t, opener: parentWin, addEventListener: (_x, l) => frameListeners.add(l), removeEventListener: (_x, l) => frameListeners.delete(l) };
  return { env, pageEnv, container, clientListeners, remove: () => { connected = false; } };
}

// the whole path: embed, handshake, a request, an event, the frame removed
{
  const w = world();
  const wallet = createMeritWallet({ walletUrl: WALLET_ORIGIN + '/', clientId: 'client-one', config: { siteName: 'Client Shop' }, env: w.env });
  const popupSide = awaitOpenerInit({ record, handlers: { eth_chainId: () => '0x1' }, env: w.pageEnv });
  await wallet.embed(w.container);
  const init = await popupSide;
  assert.equal(init.mode, 'embedded');
  assert.equal(w.container.frames, 1);
  assert.equal(wallet.isOpen, true);
  assert.equal(await wallet.provider.request({ method: 'eth_chainId' }), '0x1');
  const seen = [];
  wallet.on('accountsChanged', (a) => seen.push(a));
  init.session.emit('accountsChanged', ['0xabc']);
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(seen, [['0xabc']]);
  await wallet.embed(w.container);
  assert.equal(w.container.frames, 1, 'embedding again does not add a second frame');
  const events = [];
  wallet.on('closed', () => events.push('closed'));
  w.remove();
  await new Promise((r) => setTimeout(r, 600));
  assert.deepEqual(events, ['closed'], 'a frame removed from the page is a closed wallet');
  wallet.destroy();
  init.session.end();
}

// a message from any other window or origin is ignored; the handshake times out
{
  const w = world();
  const wallet = createMeritWallet({ walletUrl: WALLET_ORIGIN, clientId: 'client-one', handshakeTimeoutMs: 300, env: w.env });
  const p = wallet.embed(w.container);
  const forged = { protocol: 'merit-popup', version: 1, kind: 'ready', origin: CLIENT_ORIGIN, clientId: 'client-one', rejected: [] };
  w.clientListeners.forEach((l) => l({ data: forged, origin: WALLET_ORIGIN, source: {} }));
  w.clientListeners.forEach((l) => l({ data: forged, origin: 'https://evil.example', source: {} }));
  await assert.rejects(p, (e) => e.code === -32001);
  wallet.destroy();
}

// no frame support: a clear error
{
  const w = world();
  const wallet = createMeritWallet({ walletUrl: WALLET_ORIGIN, clientId: 'client-one', env: { ...w.env, createFrame: undefined } });
  await assert.rejects(wallet.embed(w.container), (e) => e.code === -32603);
  wallet.destroy();
}
// fitted frame: the wallet's reported height sets the frame's height, clamped by the PAGE's own limit (config.size.height)
assert.equal(fitHeight(650, 900), 650);
assert.equal(fitHeight(5000, 900), 900, 'the wallet cannot grow the frame past the page limit');
assert.equal(fitHeight(10, 900), FIT_MIN_HEIGHT);
assert.equal(fitHeight(650, undefined), 650);
assert.equal(fitHeight('650', 900), undefined);
assert.equal(fitHeight(NaN, 900), undefined);
assert.equal(fitHeight(-4, 900), undefined);
{
  const w = world();
  const heights = [];
  const env = { ...w.env, createFrame: (c) => { const h = w.env.createFrame(c); return Object.defineProperty(h, 'resize', { value: (n) => heights.push(n) }); } };
  const wallet = createMeritWallet({ walletUrl: WALLET_ORIGIN, clientId: 'client-one', config: { size: { height: 800 } }, env });
  const popupSide = awaitOpenerInit({ record, handlers: {}, env: w.pageEnv });
  await wallet.embed(w.container);
  const init = await popupSide;
  init.session.emit('size', { width: 458, height: 612 });
  init.session.emit('size', { width: 458, height: 9000 });
  init.session.emit('size', { width: 458, height: 'tall' });
  await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual(heights, [612, 800], 'sized to the wallet, then held at the page limit; a bad value is ignored');
  wallet.update({ size: { height: 700 } });
  init.session.emit('size', { width: 458, height: 9000 });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(heights.at(-1), 700, 'the page can change its limit while the wallet runs');
  wallet.destroy();
  init.session.end();
}
console.log('PASS embed');
