import assert from 'node:assert/strict';
import { popupPlacement } from '../dist/client/popupFeatures.js';

const screen = { left: 0, top: 0, width: 1920, height: 1040 };
const opener = { left: 100, top: 50, width: 1200, height: 900 };

let p = popupPlacement({ opener, screen });
assert.equal(p.width, 380);
assert.equal(p.height, 720);
assert.equal(p.left, 100 + (1200 - 380) / 2, 'centred over the page');
assert.equal(p.top, 50 + (900 - 720) / 2);
assert.ok(!/noopener|noreferrer/.test(p.features), 'the popup needs its opener');
assert.match(p.features, /popup=yes,width=380,height=720/);

p = popupPlacement({ opener, screen, anchor: { left: 1000, top: 100, width: 100, height: 40 } });
assert.equal(p.left, 1108, 'beside the button, on its right');
assert.equal(p.top, 92);

p = popupPlacement({ opener, screen, anchor: { left: 1700, top: 100, width: 100, height: 40 } });
assert.equal(p.left, 1700 - 380 - 8, 'no room on the right: on its left');

p = popupPlacement({ opener, screen: { left: 0, top: 0, width: 1920, height: 600 } });
assert.equal(p.height, 584, 'as tall as the screen allows');
assert.ok(p.top >= 8 && p.top + p.height <= 600 - 8);

p = popupPlacement({ width: 5000, height: 10, opener, screen });
assert.equal(p.width, 520);
assert.equal(p.height, 480);

p = popupPlacement({ opener: { left: -2000, top: -2000, width: 100, height: 100 }, screen });
assert.ok(p.left >= 8 && p.top >= 8, 'kept inside the screen');

p = popupPlacement({ opener, screen: { left: 0, top: 0, width: 400, height: 500 } });
assert.ok(p.left >= 0 && p.left + p.width <= 400);
// cover: the window takes the placeholder's size and its CONTENT lands on the placeholder (the window sits `chrome` above it)
p = popupPlacement({ opener, screen, cover: { left: 500, top: 300, width: 460, height: 700 } });
assert.deepEqual([p.width, p.height, p.left, p.top], [460, 700, 500, 220]);
p = popupPlacement({ opener, screen, cover: { left: 500, top: 300, width: 460, height: 700 }, chrome: 100, anchor: { left: 1, top: 1, width: 1, height: 1 } });
assert.equal(p.top, 200, 'cover wins over anchor, and the chrome estimate is adjustable');
p = popupPlacement({ opener, screen, cover: { left: 1800, top: 20, width: 460, height: 700 } });
assert.ok(p.left + p.width <= 1920 - 8 && p.top >= 8, 'a placeholder near the edge keeps the window on the screen');
p = popupPlacement({ opener, screen, cover: { left: 0, top: 0, width: 100, height: 100 } });
assert.deepEqual([p.width, p.height], [320, 480], 'a tiny placeholder still gets a usable window');
console.log('PASS popupFeatures');
