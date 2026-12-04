import assert from 'node:assert/strict';
import { parseRect, outerFrameFor } from '../dist/page/placement.js';
import { createMeritWallet } from '../dist/client/index.js';
import { awaitOpenerInit } from '../dist/page/opener.js';

// parseRect: four sane numbers, sizes limited to what the wallet allows
assert.deepEqual(parseRect({ left: 10.4, top: 20.6, width: 460, height: 700 }), { left: 10, top: 21, width: 460, height: 700 });
assert.deepEqual(parseRect({ left: 0, top: 0, width: 9000, height: 5 }), { left: 0, top: 0, width: 520, height: 480 }, 'sizes are clamped');
assert.equal(parseRect(null), undefined);
assert.equal(parseRect({ left: 'a', top: 0, width: 400, height: 600 }), undefined);
assert.equal(parseRect({ left: NaN, top: 0, width: 400, height: 600 }), undefined);
assert.equal(parseRect({ left: 1e9, top: 0, width: 400, height: 600 }), undefined, 'absurd positions are refused');
assert.equal(parseRect({ left: 0, top: 0, width: 0, height: 600 }), undefined);

// outerFrameFor: a window with 16px of side borders (8 each) and 86px of height beyond its content (78 of bars above + 8 bottom border)
const screen = { left: 0, top: 0, width: 1920, height: 1040 };
const measure = { outerWidth: 476, outerHeight: 786, innerWidth: 460, innerHeight: 700 };
let f = outerFrameFor({ left: 500, top: 300, width: 460, height: 700 }, measure, screen);
assert.deepEqual(f, { left: 492, top: 222, width: 476, height: 786 }, 'content lands on the rect: left 500 = 492 + 8, top 300 = 222 + 78 (86 extra height minus the 8 px bottom border)');
f = outerFrameFor({ left: 500, top: 300, width: 460, height: 700 }, { ...measure, outerHeight: 700, outerWidth: 460 }, screen);
assert.deepEqual([f.left, f.top, f.width, f.height], [500, 300, 460, 700], 'a window with no bars sits exactly on the rect');
f = outerFrameFor({ left: 1800, top: 20, width: 460, height: 700 }, measure, screen);
assert.ok(f.left + f.width <= 1920 && f.top >= 0, 'kept on the screen');

// the message: the client's place() reaches the popup page's onPlace; bad rectangles and a place before the handshake are ignored
const CLIENT_ORIGIN = 'https://client.example';
const WALLET_ORIGIN = 'https://wallet.example';
const record = { clientId: 'client-one', origins: [CLIENT_ORIGIN], chains: [1] };
const clientListeners = new Set();
const popupListeners = new Set();
const clientWin = { closed: false, postMessage(data, to) { if (to !== CLIENT_ORIGIN) return; queueMicrotask(() => clientListeners.forEach((l) => l({ data, origin: WALLET_ORIGIN, source: popupWin }))); } };
const popupWin = { closed: false, postMessage(data, to) { if (to !== WALLET_ORIGIN) return; queueMicrotask(() => popupListeners.forEach((l) => l({ data, origin: CLIENT_ORIGIN, source: clientWin }))); }, focus() {}, close() {} };
const t = { setInterval: (h, ms) => setInterval(h, ms), clearInterval: (h) => clearInterval(h), setTimeout: (h, ms) => setTimeout(h, ms), clearTimeout: (h) => clearTimeout(h) };
const wallet = createMeritWallet({ walletUrl: WALLET_ORIGIN, clientId: 'client-one', env: { ...t, open: () => popupWin, addEventListener: (_x, l) => clientListeners.add(l), removeEventListener: (_x, l) => clientListeners.delete(l), origin: CLIENT_ORIGIN, opener: { left: 0, top: 0, width: 1200, height: 800 }, screen } });
const placed = [];
wallet.place({ left: 1, top: 2, width: 460, height: 700 }); // before the handshake: nothing is sent
const popupSide = awaitOpenerInit({ record, handlers: {}, env: { ...t, opener: clientWin, addEventListener: (_x, l) => popupListeners.add(l), removeEventListener: (_x, l) => popupListeners.delete(l) }, onPlace: (r) => placed.push(r) });
await wallet.open();
const init = await popupSide;
await new Promise((r) => setTimeout(r, 20));
assert.deepEqual(placed, [], 'a place sent before the handshake was dropped');
wallet.place({ left: 500, top: 300, width: 460, height: 700 });
popupListeners.forEach((l) => l({ data: { protocol: 'merit-popup', version: 1, kind: 'place', rect: { left: 'x' } }, origin: CLIENT_ORIGIN, source: clientWin }));
popupListeners.forEach((l) => l({ data: { protocol: 'merit-popup', version: 1, kind: 'place', rect: { left: 0, top: 0, width: 460, height: 700 } }, origin: 'https://evil.example', source: clientWin }));
await new Promise((r) => setTimeout(r, 20));
assert.deepEqual(placed, [{ left: 500, top: 300, width: 460, height: 700 }], 'only the real, valid rectangle from the real client was placed');
wallet.destroy();
init.session.end();
console.log('PASS placement');
