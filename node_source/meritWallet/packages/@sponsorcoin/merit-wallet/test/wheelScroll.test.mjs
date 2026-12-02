// File: test/wheelScroll.test.mjs
//
// 2026-11-29 (owner: the mouse wheel was too aggressive; the Mouse Scroll slider): the wheel rules in src/display/wheelScroll.ts, which has no imports, so it is transpiled and run here without a browser.
// Run: node test/wheelScroll.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const source = fs.readFileSync(path.join(HERE, '..', 'src', 'display', 'wheelScroll.ts'), 'utf8').replace(/\r\n/g, '\n');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', js)(mod, mod.exports);
const { MOUSE_SCROLL_MIN, MOUSE_SCROLL_MAX, MOUSE_SCROLL_DEFAULT, createSmoothScroller, directScroll, wheelPixels, scaledWheelPixels, canMove, scrollableFrom, handleWheel } = mod.exports;

const results = [];
const test = (name, fn) => { try { fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

// a box: scrolls on y when its content (scrollHeight) is taller than its window (clientHeight)
const box = (over = {}, parent = null) => ({ scrollTop: 0, scrollLeft: 0, scrollHeight: 1000, scrollWidth: 300, clientHeight: 400, clientWidth: 300, parentElement: parent, ...over });
const overflow = (map) => (b, axis) => (map.get(b) ?? {})[axis] ?? 'visible';
const event = (over = {}) => { const e = { deltaX: 0, deltaY: 100, deltaMode: 0, ctrlKey: false, metaKey: false, target: null, prevented: false, preventDefault() { e.prevented = true; }, ...over }; return e; };

test('the slider runs 10% to 200%, and starts at half the browser speed', () => {
  assert.equal(MOUSE_SCROLL_MIN, 10);
  assert.equal(MOUSE_SCROLL_MAX, 200);
  assert.equal(MOUSE_SCROLL_DEFAULT, 50);
});

test('wheel distance: pixels as they are, a line is 40 px, a page is the box size', () => {
  assert.equal(wheelPixels(100, 0, 400), 100);
  assert.equal(wheelPixels(3, 1, 400), 120);
  assert.equal(wheelPixels(1, 2, 400), 400);
  assert.equal(scaledWheelPixels(100, 50), 50);
  assert.equal(scaledWheelPixels(100, 200), 200);
  assert.equal(scaledWheelPixels(-100, 25), -25);
});

test('a box moves only while it has room in that direction', () => {
  assert.equal(canMove(box(), 'y', 100), true);
  assert.equal(canMove(box(), 'y', -100), false, 'at the top, cannot go up');
  assert.equal(canMove(box({ scrollTop: 600 }), 'y', 100), false, 'at the bottom, cannot go down');
  assert.equal(canMove(box({ scrollTop: 300 }), 'y', -100), true);
  assert.equal(canMove(box({ scrollHeight: 400 }), 'y', 100), false, 'content that fits does not scroll');
  assert.equal(canMove(box(), 'y', 0), false);
  assert.equal(canMove(box({ scrollWidth: 900 }), 'x', 50), true);
});

test('the nearest scrolling box takes the wheel; a box at its end passes it on; a box that does not scroll is skipped', () => {
  const root = box({ scrollHeight: 400 });
  const outer = box({}, root);
  const inner = box({}, outer);
  const plain = box({ scrollHeight: 400 }, inner);
  const over = overflow(new Map([[inner, { y: 'auto' }], [outer, { y: 'scroll' }], [plain, { y: 'visible' }]]));
  assert.equal(scrollableFrom(plain, root, 'y', 100, over), inner);
  inner.scrollTop = 600; // inner is at its bottom
  assert.equal(scrollableFrom(plain, root, 'y', 100, over), outer, 'passed on to the next scrolling box');
  assert.equal(scrollableFrom(plain, root, 'y', -100, over), inner, 'going up, inner can move again');
  const none = overflow(new Map([[inner, { y: 'hidden' }]]));
  assert.equal(scrollableFrom(plain, root, 'y', 100, none), null);
});

test('the search stops at the wallet root: a scrolling box above it (the page) is never taken over', () => {
  const page = box({ scrollHeight: 5000 });
  const root = box({ scrollHeight: 400 }, page);
  const inner = box({ scrollHeight: 400 }, root);
  const over = overflow(new Map([[page, { y: 'auto' }]]));
  assert.equal(scrollableFrom(inner, root, 'y', 100, over), null);
});

test('at 50% a wheel notch moves a panel 50 px, and the browser is told not to scroll as well', () => {
  const root = box({ scrollHeight: 400 });
  const panel = box({}, root);
  const e = event({ target: panel });
  const took = handleWheel(e, root, 50, overflow(new Map([[panel, { y: 'auto' }]])));
  assert.equal(took, true);
  assert.equal(panel.scrollTop, 50);
  assert.equal(e.prevented, true);
});

test('at 200% it moves farther; scrolling up moves back', () => {
  const root = box({ scrollHeight: 400 });
  const panel = box({ scrollTop: 300 }, root);
  const over = overflow(new Map([[panel, { y: 'auto' }]]));
  handleWheel(event({ target: panel }), root, 200, over);
  assert.equal(panel.scrollTop, 500);
  handleWheel(event({ target: panel, deltaY: -100 }), root, 200, over);
  assert.equal(panel.scrollTop, 300);
});

test('left to the browser: 100%, a Ctrl or Meta pinch, no movement, and nothing in the wallet that can move', () => {
  const root = box({ scrollHeight: 400 });
  const panel = box({}, root);
  const over = overflow(new Map([[panel, { y: 'auto' }]]));
  for (const [e, percent] of [[event({ target: panel }), 100], [event({ target: panel, ctrlKey: true }), 50], [event({ target: panel, metaKey: true }), 50], [event({ target: panel, deltaY: 0 }), 50]]) {
    assert.equal(handleWheel(e, root, percent, over), false);
    assert.equal(e.prevented, false);
    assert.equal(panel.scrollTop, 0);
  }
  const atEnd = box({ scrollTop: 600 }, root);
  const e = event({ target: atEnd });
  assert.equal(handleWheel(e, root, 50, overflow(new Map([[atEnd, { y: 'auto' }]]))), false, 'at the end of the only scrolling box the browser decides (the page may scroll)');
  assert.equal(e.prevented, false);
});

test('a zoomed panel: the wheel is in screen pixels, so the panel moves fewer or more of its own units (it is not the same distance as an unzoomed panel)', () => {
  const root = box({ scrollHeight: 400 });
  const panel = box({}, root);
  const over = overflow(new Map([[panel, { y: 'auto' }]]));
  // one scroll unit of this panel is 2 screen pixels (it is drawn at 200%): a 100 px wheel at 50% is 50 screen px = 25 units
  handleWheel(event({ target: panel }), root, 50, over, () => 2);
  assert.equal(panel.scrollTop, 25);
  // and at 100% of a panel whose unit is 1.93 screen px, 100 px is 51.8 units, as the browser itself moves it
  const other = box({}, root);
  handleWheel(event({ target: other }), root, 100, overflow(new Map([[other, { y: 'auto' }]])), () => 1.93);
  assert.equal(other.scrollTop, 0, 'at 100% the browser does the scrolling, nothing is taken over');
  // a bad measurement falls back to 1
  const bad = box({}, root);
  handleWheel(event({ target: bad }), root, 50, overflow(new Map([[bad, { y: 'auto' }]])), () => NaN);
  assert.equal(bad.scrollTop, 50);
});

test('sideways wheel moves a horizontally scrolling box on its own axis', () => {
  const root = box({ scrollHeight: 400 });
  const strip = box({ scrollWidth: 900 }, root);
  const e = event({ target: strip, deltaY: 0, deltaX: 100 });
  assert.equal(handleWheel(e, root, 50, overflow(new Map([[strip, { x: 'auto', y: 'visible' }]]))), true);
  assert.equal(strip.scrollLeft, 50);
  assert.equal(strip.scrollTop, 0);
});

// ---- smooth scrolling, on a fake clock
function clock() {
  let now = 0;
  let next = 1;
  const waiting = new Map();
  const run1 = (ms) => { now += ms; const frames = [...waiting.values()]; waiting.clear(); for (const f of frames) f(now); };
  return {
    schedule: (frame) => { const id = next++; waiting.set(id, frame); return id; },
    cancel: (id) => { waiting.delete(id); },
    pending: () => waiting.size,
    tick: (ms = 16) => run1(ms),
    run: (limit = 300) => { let n = 0; while (waiting.size && n++ < limit) run1(16); return n; },
  };
}

test('a wheel notch glides: nothing jumps before the first frame, it moves in many small steps, and it ends exactly on the target', () => {
  const c = clock(); const s = createSmoothScroller(c.schedule, c.cancel);
  const panel = box();
  s.scrollBy(panel, 'y', 100);
  assert.equal(panel.scrollTop, 0, 'nothing jumps before the first frame');
  c.tick();
  assert.ok(panel.scrollTop > 0 && panel.scrollTop < 40, 'first frame moved ' + panel.scrollTop);
  const seen = [panel.scrollTop];
  for (let i = 0; i < 80 && c.pending(); i++) { c.tick(); seen.push(panel.scrollTop); }
  assert.equal(panel.scrollTop, 100, 'ends exactly on the target');
  assert.equal(c.pending(), 0, 'stops asking for frames when it is there');
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1], 'never goes backwards');
  assert.ok(seen.length > 8, 'many frames, not one jump or two (' + seen.length + ')');
});

test('notches in a row run together: the target adds up', () => {
  const c = clock(); const s = createSmoothScroller(c.schedule, c.cancel);
  const panel = box();
  s.scrollBy(panel, 'y', 50); c.tick();
  s.scrollBy(panel, 'y', 50); c.tick();
  s.scrollBy(panel, 'y', 50);
  c.run();
  assert.equal(panel.scrollTop, 150);
});

test('the target stays inside the box: not above the top, not below the bottom', () => {
  const c = clock(); const s = createSmoothScroller(c.schedule, c.cancel);
  const panel = box({ scrollTop: 590 });
  s.scrollBy(panel, 'y', 500); c.run();
  assert.equal(panel.scrollTop, 600, 'scrollHeight 1000 - clientHeight 400');
  s.scrollBy(panel, 'y', -5000); c.run();
  assert.equal(panel.scrollTop, 0);
});

test('if the scroll bar moves the box in the middle of a glide, the glide starts again from where the box is', () => {
  const c = clock(); const s = createSmoothScroller(c.schedule, c.cancel);
  const panel = box();
  s.scrollBy(panel, 'y', 100); c.tick(); c.tick();
  panel.scrollTop = 400;
  s.scrollBy(panel, 'y', 50); c.run();
  assert.equal(panel.scrollTop, 450);
});

test('a small difference (the browser rounding the position) does not restart the glide', () => {
  const c = clock(); const s = createSmoothScroller(c.schedule, c.cancel);
  const panel = box();
  s.scrollBy(panel, 'y', 100); c.tick();
  panel.scrollTop = Math.round(panel.scrollTop);
  s.scrollBy(panel, 'y', 100); c.run();
  assert.equal(panel.scrollTop, 200, 'both notches count');
});

test('sideways glides on its own axis; stop() cancels what is in flight', () => {
  const c = clock(); const s = createSmoothScroller(c.schedule, c.cancel);
  const strip = box({ scrollWidth: 900 });
  s.scrollBy(strip, 'x', 100); c.run();
  assert.equal(strip.scrollLeft, 100);
  assert.equal(strip.scrollTop, 0);
  s.scrollBy(strip, 'y', 100); s.stop();
  assert.equal(c.pending(), 0);
  c.run();
  assert.equal(strip.scrollTop, 0, 'a stopped glide never lands');
});

test('through handleWheel: the notch becomes a glide (nothing moves until a frame runs), and the browser is told not to scroll as well', () => {
  const c = clock(); const s = createSmoothScroller(c.schedule, c.cancel);
  const root = box({ scrollHeight: 400 });
  const panel = box({}, root);
  const over = overflow(new Map([[panel, { y: 'auto' }]]));
  const e = event({ target: panel });
  assert.equal(handleWheel(e, root, 50, over, () => 1, (b, axis, step) => s.scrollBy(b, axis, step)), true);
  assert.equal(e.prevented, true);
  assert.equal(panel.scrollTop, 0);
  c.run();
  assert.equal(panel.scrollTop, 50);
  assert.equal(typeof directScroll, 'function');
});

for (const [status, name] of results) console.log(status, name);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
