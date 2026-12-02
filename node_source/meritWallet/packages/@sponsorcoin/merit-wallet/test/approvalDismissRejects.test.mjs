// File: test/approvalDismissRejects.test.mjs
//
// 2026-11-16 (docs/meritFixes.txt, ISSUE: backing out of the approval screen left the wallet stuck): the write approval is shown in the shared MESSAGE_PANEL. Leaving that screen by the back arrow (or a tab) used to leave the request
// pending for ever, so the next write was refused ("Another Merit Wallet approval is already pending") until the page was reloaded. Leaving it WITHOUT a decision now rejects the request. Source-reading test (the hook is React).
// Run: node test/approvalDismissRejects.test.mjs
// MUTANT=noVisibilityWatch|rejectsWhileSigning|neverSeen|noTrace run against deliberately broken copies and must report failures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, '..', 'src');
const m = process.env.MUTANT;
const read = (...p) => fs.readFileSync(path.join(SRC, ...p), 'utf8').split('\r\n').join('\n');
const swap = (text, from, to) => { assert.ok(text.includes(from), 'mutant anchor missing: ' + from); return text.replace(from, to); };

let hook = read('approval', 'useMeritApprovalMessagePanel.ts');
if (m === 'noVisibilityWatch') hook = swap(hook, 'const messageVisible = usePanelVisible(SP_COIN_DISPLAY.MESSAGE_PANEL);', 'const messageVisible = true;');
if (m === 'rejectsWhileSigning') hook = swap(hook, "seenVisibleRef.current && request?.phase === 'decide' && !isSigning", "seenVisibleRef.current && request?.phase === 'decide'");
if (m === 'neverSeen') hook = swap(hook, "if (seenVisibleRef.current && request?.phase === 'decide' && !isSigning) {", "if (request?.phase === 'decide' && !isSigning) {");
if (m === 'noTrace') hook = swap(hook, "panelTreeTrace('approvalTrace:decide'", "(() => undefined)('approvalTrace:decide'");

const results = [];
const test = async (name, fn) => { try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };

await test('the hook watches whether the MESSAGE_PANEL it opened is still visible', () => {
  assert.ok(hook.includes('const messageVisible = usePanelVisible(SP_COIN_DISPLAY.MESSAGE_PANEL);'));
  assert.ok(hook.includes('const seenVisibleRef = useRef(false);'));
});
await test('a request still waiting for a decision is REJECTED when the screen it was shown on is left', () => {
  assert.ok(hook.includes("seenVisibleRef.current && request?.phase === 'decide' && !isSigning"));
  assert.ok(hook.includes('resolveMeritApproval(false);'));
});
await test('it only rejects after the screen was really on screen (never while it is still opening) and never once the person approved (signing)', () => {
  // the "seen" flag guards the opening window; !isSigning guards an approved request
  assert.match(hook, /seenVisibleRef\.current = true; \/\/ the screen we opened is really on screen now/);
  assert.ok(hook.includes("request?.phase === 'decide' && !isSigning"));
});
await test('the decision is traced: why a request asks the person (password / Approve / auto) and when it is dismissed', () => {
  assert.ok(hook.includes("panelTreeTrace('approvalTrace:decide'"));
  assert.ok(hook.includes("panelTreeTrace('approvalTrace:dismissed'"));
});

let failed = 0;
for (const [status, name] of results) { console.log(status + ' ' + name); if (status === 'FAIL') failed++; }
process.exit(failed ? 1 : 0);
