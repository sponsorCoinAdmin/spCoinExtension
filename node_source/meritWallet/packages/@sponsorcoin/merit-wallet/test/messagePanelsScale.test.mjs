// File: test/messagePanelsScale.test.mjs
//
// 2026-11-29 (owner: "add another scaler called Message Panels ... for the MESSAGE_PANEL and the lady bug log panel ... also covers error messages and transactions"): the fifth size slider. The wiring is checked in the source text, the way the other source tests do (no React renderer in this suite):
// the stored size and its bounds, the slider in the Config panel, the provider around the wallet, and the zoom on the two panels it sizes. Run: node test/messagePanelsScale.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (file) => fs.readFileSync(path.join(HERE, '..', 'src', file), 'utf8').replace(/\r\n/g, '\n');
const results = [];
const test = (name, fn) => { try { fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

const scale = read('display/walletFrameScale.tsx');
const wallet = read('MeritWallet.tsx');
const message = read('panels/MessagePanelReal.tsx');
const debug = read('debug/DebugBug.tsx');

test('the size is kept under its own key, from 50% to 200%, and is 100% when nothing is saved', () => {
  assert.match(scale, /const MESSAGE_KEY = 'merit\.messagePanelsScale\.v1';/);
  assert.match(scale, /export const MESSAGE_SCALE_MIN = 50;/);
  assert.match(scale, /export const MESSAGE_SCALE_MAX = 200;/);
  assert.match(scale, /useState<number>\(\(\) => parse\(storage\.get\(MESSAGE_KEY\), MESSAGE_SCALE_MIN, MESSAGE_SCALE_MAX\)\)/);
  assert.match(scale, /storage\.set\(MESSAGE_KEY, String\(next\)\)/);
});

test('the slider is titled Message Panels, with its own panel id, default 100', () => {
  assert.match(scale, /title: 'Message Panels', panelId: 'MESSAGE_PANELS_SIZE_PANEL'/);
  const control = scale.slice(scale.indexOf('export function messagePanelsScaleControl'));
  assert.match(control.slice(0, 400), /defaultPercent: 100, min: MESSAGE_SCALE_MIN, max: MESSAGE_SCALE_MAX/);
});

test('the wallet puts the slider in the Config panel and provides the size to everything below it', () => {
  assert.match(wallet, /messagePanelsSizeContent: messagePanelsScaleControl\(messagePanelsScale\)/);
  const open = wallet.indexOf('<MessagePanelsScaleProvider');
  const close = wallet.indexOf('</MessagePanelsScaleProvider>');
  assert.ok(open > 0 && close > open, 'one provider element, opened before it closes');
  assert.match(wallet.slice(open, open + 200), /percent=\{messagePanelsScale\.percent\} onChange=\{messagePanelsScale\.setPercent\} min=\{MESSAGE_SCALE_MIN\} max=\{MESSAGE_SCALE_MAX\}/);
  // it sits inside the Panel Size provider and outside the Display scale, so the pieces close in the order they opened
  assert.ok(wallet.indexOf('<PanelSizeScaleProvider') < open && close < wallet.indexOf('</PanelSizeScaleProvider>'));
  assert.ok(open < wallet.indexOf('<OwnDisplayScale') && wallet.indexOf('</OwnDisplayScale>') < close);
});

test('the MESSAGE_PANEL (errors, notices, transaction approvals and receipts) is zoomed to the size, and can be pinched', () => {
  const box = message.slice(message.indexOf('id="MESSAGE_PANEL"'), message.indexOf('id="MESSAGE_PANEL"') + 500);
  assert.match(box, /ref=\{pinchMessage\.ref\}/);
  assert.match(box, /style=\{mergeStyle\(tableDataScaleZoomStyle\(messageScale\), pinchMessage\.style\)\}/);
  assert.match(message, /const messageScale = useMessagePanelsScale\(\);/);
  assert.match(message, /const pinchMessage = usePinchMessagePanels\(\);/);
  // the hooks run before the component can return early
  assert.ok(message.indexOf('useMessagePanelsScale();') < message.indexOf('if (!visible) return null;'));
});

test('the ladybug log (its bar of buttons and its text) is zoomed to the same size, and can be pinched', () => {
  assert.equal(debug.split('tableDataScaleZoomStyle(messageScale)').length - 1, 2, 'the bar and the text');
  assert.match(debug, /ref=\{pinchLog\.ref\}/);
  assert.ok(debug.indexOf('useMessagePanelsScale();') < debug.indexOf('meritDebug.buildDump()'), 'hooks come first in the panel');
});

for (const [status, name] of results) console.log(status, name);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
