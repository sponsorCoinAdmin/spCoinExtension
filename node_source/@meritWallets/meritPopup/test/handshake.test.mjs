// Client script <-> popup page, end to end, with fake windows (no browser). Delivery adds the real browser's guarantees: the receiver sees the sender's origin and window, and a message only arrives when the sender's targetOrigin matches the receiver's origin.
import assert from 'node:assert/strict';
import { createMeritWallet } from '../dist/client/index.js';
import { awaitOpenerInit } from '../dist/page/opener.js';

const CLIENT_ORIGIN = 'https://client.example';
const WALLET_ORIGIN = 'https://wallet.example';
const record = { clientId: 'client-one', origins: [CLIENT_ORIGIN], chains: [1, 8453] };

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function makeWorld({ clientOrigin = CLIENT_ORIGIN } = {}) {
  const clientListeners = new Set();
  const popupListeners = new Set();
  const log = { toPopup: [], toClient: [] };
  // clientWin: what the popup sees as window.opener. popupWin: what the client sees as the popup.
  const clientWin = {
    closed: false,
    postMessage(data, targetOrigin) {
      if (targetOrigin !== clientOrigin) return; // the browser drops a message whose target origin does not match
      log.toClient.push(data);
      queueMicrotask(() => clientListeners.forEach((l) => l({ data, origin: WALLET_ORIGIN, source: popupWin })));
    },
  };
  // a real cross-origin popup window throws on any property it does not allow: the client must never read others (source, resize ...)
  const allowed = ['closed', 'postMessage', 'focus', 'close'];
  const popupWin = new Proxy({
    closed: false,
    postMessage(data, targetOrigin) {
      if (targetOrigin !== WALLET_ORIGIN) return;
      log.toPopup.push(data);
      queueMicrotask(() => popupListeners.forEach((l) => l({ data, origin: clientOrigin, source: clientWin })));
    },
    focus() {},
    close() { popupWin.closed = true; },
  }, { get(target, key) { if (typeof key === 'string' && !allowed.includes(key)) throw new Error('Blocked a frame from accessing a cross-origin frame: ' + key); return target[key]; } });
  const clientEnv = {
    open: () => popupWin,
    addEventListener: (_t, l) => clientListeners.add(l),
    removeEventListener: (_t, l) => clientListeners.delete(l),
    setInterval: (h, ms) => setInterval(h, ms),
    clearInterval: (h) => clearInterval(h),
    setTimeout: (h, ms) => setTimeout(h, ms),
    clearTimeout: (h) => clearTimeout(h),
    origin: clientOrigin,
    opener: { left: 0, top: 0, width: 1200, height: 800 },
    screen: { left: 0, top: 0, width: 1920, height: 1040 },
  };
  const pageEnv = {
    opener: clientWin,
    addEventListener: (_t, l) => popupListeners.add(l),
    removeEventListener: (_t, l) => popupListeners.delete(l),
    setInterval: (h, ms) => setInterval(h, ms),
    clearInterval: (h) => clearInterval(h),
    setTimeout: (h, ms) => setTimeout(h, ms),
    clearTimeout: (h) => clearTimeout(h),
  };
  return { clientEnv, pageEnv, clientWin, popupWin, log, clientListeners, popupListeners };
}

const handlers = { eth_chainId: () => '0x1', eth_accounts: () => [], eth_boom: () => { throw new Error('secret internals /home/x'); } };

// 1. the whole happy path: handshake, request, update, event, close
{
  const w = makeWorld();
  const wallet = createMeritWallet({ walletUrl: WALLET_ORIGIN + '/', clientId: 'client-one', config: { siteName: 'Client Shop', theme: { accent: '#0af' } }, env: w.clientEnv });
  let applied;
  const popupSide = awaitOpenerInit({ record, handlers, env: w.pageEnv, onConfig: (c) => { applied = c; } });
  await wallet.open();
  const init = await popupSide;
  assert.equal(init.mode, 'embedded');
  assert.equal(init.session.origin, CLIENT_ORIGIN);
  assert.deepEqual(applied, { siteName: 'Client Shop', theme: { accent: '#0af' } });
  assert.equal(wallet.isOpen, true);

  assert.equal(await wallet.provider.request({ method: 'eth_chainId' }), '0x1');
  assert.deepEqual(await wallet.provider.request({ method: 'eth_accounts' }), []);
  await assert.rejects(wallet.provider.request({ method: 'eth_sendTransaction', params: [{}] }), (e) => e.code === 4200, 'no handler: unsupported');
  await assert.rejects(wallet.provider.request({ method: 'eth_boom' }), (e) => e.code === -32603 && !/secret|home/.test(e.message), 'internals never cross the window');
  await assert.rejects(wallet.provider.request({ method: 'drop table' }), (e) => e.code === -32602, 'bad method name never leaves the client');

  // dynamic update: good value applied, bad value rejected and reported
  const rejects = [];
  wallet.on('configRejected', (r) => rejects.push(r));
  wallet.update({ theme: { text: '#111' }, siteIcon: 'https://evil.example/x.png' });
  await tick();
  assert.deepEqual(applied.theme, { accent: '#0af', text: '#111' });
  assert.equal(applied.siteIcon, undefined);
  assert.equal(rejects.length, 1);
  assert.equal(rejects[0][0].key, 'siteIcon');

  // an event from the popup reaches the page listener
  const seen = [];
  wallet.provider.on('accountsChanged', (a) => seen.push(a));
  init.session.emit('accountsChanged', ['0xabc']);
  await tick();
  assert.deepEqual(seen, [['0xabc']]);

  // the user closes the popup: pending requests fail with 4001, closed + disconnect fire
  const events = [];
  wallet.on('closed', () => events.push('closed'));
  wallet.on('disconnect', () => events.push('disconnect'));
  w.popupWin.closed = true;
  await tick(600);
  assert.deepEqual(events, ['closed', 'disconnect']);
  assert.equal(wallet.isOpen, false);
  wallet.destroy();
  init.session.end();
}

// 2. a pending request is rejected with 4001 when the popup is closed under it
{
  const w = makeWorld();
  const wallet = createMeritWallet({ walletUrl: WALLET_ORIGIN, clientId: 'client-one', env: w.clientEnv });
  const popupSide = awaitOpenerInit({ record, handlers: { eth_slow: () => new Promise(() => {}) }, env: w.pageEnv });
  await wallet.open();
  const init = await popupSide;
  const pending = wallet.provider.request({ method: 'eth_slow' });
  await tick();
  w.popupWin.closed = true;
  await assert.rejects(pending, (e) => e.code === 4001);
  wallet.destroy();
  init.session.end();
}

// 3. a page that is NOT on the registered list is ignored: the popup stays stand-alone and never says ready
{
  const w = makeWorld({ clientOrigin: 'https://evil.example' });
  const wallet = createMeritWallet({ walletUrl: WALLET_ORIGIN, clientId: 'client-one', handshakeTimeoutMs: 400, env: { ...w.clientEnv, origin: 'https://evil.example' } });
  const popupSide = awaitOpenerInit({ record, handlers, env: w.pageEnv, timeoutMs: 300 });
  await assert.rejects(wallet.open(), (e) => e.code === -32001);
  const init = await popupSide;
  assert.equal(init.mode, 'standalone');
  assert.ok(!w.log.toClient.some((m) => m.kind === 'ready'), 'no ready went to the unregistered page');
  wallet.destroy();
}

// 4. wrong clientId, spoofed source and a message after the session are ignored
{
  const w = makeWorld();
  const popupSide = awaitOpenerInit({ record, handlers, env: w.pageEnv, timeoutMs: 300 });
  const send = (data, source = w.clientWin, origin = CLIENT_ORIGIN) => w.popupListeners.forEach((l) => l({ data, origin, source }));
  const init = { protocol: 'merit-popup', version: 1, kind: 'init', clientId: 'someone-else', config: {} };
  send(init); // wrong client id
  send({ ...init, clientId: 'client-one' }, { postMessage() {}, closed: false }); // not the opener window
  send({ ...init, clientId: 'client-one' }, w.clientWin, 'https://evil.example'); // right window, wrong origin
  send({ ...init, kind: 'request', id: 1, method: 'eth_chainId' }); // a request before init
  const result = await popupSide;
  assert.equal(result.mode, 'standalone');
  assert.ok(!w.log.toClient.some((m) => m.kind === 'ready' || m.kind === 'response'));
}

// 5. popup blocked, and the handshake answer from another window is ignored by the client
{
  const w = makeWorld();
  const blocked = createMeritWallet({ walletUrl: WALLET_ORIGIN, clientId: 'client-one', env: { ...w.clientEnv, open: () => null } });
  await assert.rejects(blocked.open(), (e) => e.code === -32000);
  blocked.destroy();

  const wallet = createMeritWallet({ walletUrl: WALLET_ORIGIN, clientId: 'client-one', handshakeTimeoutMs: 300, env: w.clientEnv });
  const p = wallet.open();
  const forged = { protocol: 'merit-popup', version: 1, kind: 'ready', origin: CLIENT_ORIGIN, clientId: 'client-one', rejected: [] };
  w.clientListeners.forEach((l) => l({ data: forged, origin: 'https://evil.example', source: w.popupWin })); // wrong origin
  w.clientListeners.forEach((l) => l({ data: forged, origin: WALLET_ORIGIN, source: {} })); // wrong window
  await assert.rejects(p, (e) => e.code === -32001, 'a forged ready did not complete the handshake');
  assert.equal(wallet.isOpen, false);
  wallet.destroy();
}

// 6. a bad walletUrl never gets as far as a window
assert.throws(() => createMeritWallet({ walletUrl: 'http://wallet.example', clientId: 'x' }), TypeError);
assert.throws(() => createMeritWallet({ walletUrl: 'javascript:1', clientId: 'x' }), TypeError);
console.log('PASS handshake');
