// File: test/dataSource.test.mjs
//
// 2026-12-16 (owner): the Data Source rules (src/accountServer.ts). Every page defaults to sponsorcoin.org; a localhost page may choose sponsorcoin.org or Localhost; any other page is offered nothing and
// ignores a saved Local or Popup. No network. Run: node test/dataSource.test.mjs
import assert from 'node:assert/strict';
import { load } from './loader.mjs';
const server = load('accountServer');

const results = [];
const test = async (name, fn) => { try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e && e.message)]); } };
const page = (hostname, port, saved) => {
  const m = new Map(saved ? [['merit.dataSource.v1', saved]] : []);
  globalThis.window = { location: { hostname, port, origin: `http://${hostname}:${port}` }, localStorage: { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, v) } };
};

await test('a localhost page with nothing saved reads from sponsorcoin.org', () => { page('localhost', '3000'); assert.equal(server.readDataSourceId(), 'prod'); assert.equal(server.dataSourceUrl('prod'), 'https://sponsorcoin.org'); });
// 2026-12-30 (owner): a website saved on this machine shows in the dev popup, so it reads this machine unless another source was chosen
await test('the dev popup with nothing saved reads this machine', () => { page('localhost', '3101'); assert.equal(server.readDataSourceId(), 'popup'); });
await test('sponsorcoin.org with nothing saved reads from sponsorcoin.org', () => { page('sponsorcoin.org', ''); assert.equal(server.readDataSourceId(), 'prod'); });
await test('a localhost page is offered sponsorcoin.org and Localhost', () => {
  page('localhost', '3101');
  assert.deepEqual(server.dataSourceChoices().map((c) => c.id), ['prod', 'popup']);
  page('localhost', '3000');
  assert.deepEqual(server.dataSourceChoices().map((c) => [c.id, c.url]), [['prod', 'https://sponsorcoin.org'], ['local', 'http://localhost:3000']]);
});
await test('sponsorcoin.org and the wallet host are offered nothing', () => {
  page('sponsorcoin.org', ''); assert.deepEqual(server.dataSourceChoices(), []);
  page('wallet.sponsorcoin.org', ''); assert.deepEqual(server.dataSourceChoices(), []);
});
await test('a saved Localhost choice holds on localhost and is ignored elsewhere', () => {
  page('localhost', '3101', 'popup'); assert.equal(server.readDataSourceId(), 'popup');
  page('localhost', '3000', 'local'); assert.equal(server.readDataSourceId(), 'local');
  page('sponsorcoin.org', '', 'local'); assert.equal(server.readDataSourceId(), 'prod');
  page('wallet.sponsorcoin.org', '', 'popup'); assert.equal(server.readDataSourceId(), 'prod');
});
await test('the list of sources never names Local or Popup off localhost', () => {
  page('sponsorcoin.org', ''); assert.deepEqual(server.availableDataSources().map((s) => s.id), ['test', 'prod']);
  page('localhost', '3101'); assert.deepEqual(server.availableDataSources().map((s) => s.id), ['test', 'prod', 'local', 'popup']);
});
await test('writing the choice saves it and tells the listeners', () => {
  page('localhost', '3101'); let heard = 0; const off = server.subscribeDataSource(() => { heard++; });
  server.writeDataSourceId('popup'); assert.equal(server.readDataSourceId(), 'popup');
  server.writeDataSourceId('prod'); assert.equal(server.readDataSourceId(), 'prod'); assert.equal(heard, 2); off();
});

let failed = 0;
for (const [s, n] of results) { console.log(s + '  ' + n); if (s === 'FAIL') failed++; }
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
