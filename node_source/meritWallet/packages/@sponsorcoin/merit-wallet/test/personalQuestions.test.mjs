// File: test/personalQuestions.test.mjs
//
// The personal questions recovery method (src/security/personalQuestions.ts): any 3 right answers out of the saved ones give back the key. Run: node test/personalQuestions.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const ts = req('typescript');
const load = (...parts) => {
  const src = fs.readFileSync(path.join(HERE, '..', 'src', ...parts), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const m = { exports: {} };
  new Function('require', 'module', 'exports', js)(req, m, m.exports);
  return m.exports;
};
const Q = load('security', 'personalQuestions.ts');

let failed = 0;
const test = async (name, fn) => { try { await fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };
const six = ['mother-maiden', 'birth-city', 'first-pet', 'first-school', 'childhood-street', 'first-car'];
const answers = Object.fromEntries(six.map((id, i) => [id, ['Tremblay', 'Montreal', 'Rex', 'Saint Anne', 'Maple Street', 'Honda Civic'][i]]));
const given = (ids, overrides = {}) => ids.map((id) => ({ id, answer: overrides[id] ?? answers[id] }));

await test('fewer than 6 answers, a repeat, or a blank answer is refused', async () => {
  await assert.rejects(Q.createQuestionKit(given(six.slice(0, 5))), /at least 6/);
  await assert.rejects(Q.createQuestionKit([...given(six.slice(0, 5)), { id: 'mother-maiden', answer: 'x1' }]), /once/);
  await assert.rejects(Q.createQuestionKit(given(six, { 'first-pet': ' ' })), /at least 2/);
});

await test('any 3 right answers give back the same key; the kit holds one copy per set of 3 (20 for 6 questions)', async () => {
  const { key, kit } = await Q.createQuestionKit(given(six));
  assert.match(key, /^[0-9a-f]{64}$/);
  assert.equal(kit.wraps.length, 20);
  assert.equal(await Q.openQuestionKit(kit, given(['first-pet', 'birth-city', 'first-car'])), key);
  assert.equal(await Q.openQuestionKit(kit, given(['mother-maiden', 'first-school', 'childhood-street'])), key);
});

await test('one wrong answer among three fails; extra answers may be given and the right three still open it', async () => {
  const { key, kit } = await Q.createQuestionKit(given(six));
  assert.equal(await Q.openQuestionKit(kit, given(['first-pet', 'birth-city', 'first-car'], { 'birth-city': 'Toronto' })), null);
  assert.equal(await Q.openQuestionKit(kit, given(['first-pet', 'birth-city', 'first-car', 'mother-maiden'], { 'birth-city': 'Toronto' })), key);
  assert.equal(await Q.openQuestionKit(kit, given(['first-pet', 'birth-city'])), null);
});

await test('case, accents, punctuation and spacing do not matter', async () => {
  const { key, kit } = await Q.createQuestionKit(given(six));
  assert.equal(await Q.openQuestionKit(kit, given(['first-school', 'first-pet', 'childhood-street'], { 'first-school': '  SAINT   anne! ', 'childhood-street': 'maple street' })), key);
  assert.equal(Q.normalizeAnswer('Montréal'), 'montreal');
});

await test('questions to ask: 3 different saved questions', async () => {
  const { kit } = await Q.createQuestionKit(given(six));
  const asked = Q.questionsToAsk(kit);
  assert.equal(asked.length, 3);
  assert.equal(new Set(asked).size, 3);
  assert.ok(asked.every((id) => six.includes(id)));
});

await test('the kit survives storage and a cleared kit reads as none', async () => {
  const { kit } = await Q.createQuestionKit(given(six));
  const store = new Map();
  const storage = { get: (k) => store.get(k) ?? null, set: (k, v) => { store.set(k, v); } };
  assert.equal(Q.loadQuestionKit(storage), null);
  Q.saveQuestionKit(storage, kit);
  assert.deepEqual(Q.loadQuestionKit(storage), kit);
  Q.clearQuestionKit(storage);
  assert.equal(Q.loadQuestionKit(storage), null);
});

if (failed) { console.log(failed + ' FAILED'); process.exit(1); }
console.log('all passed');
