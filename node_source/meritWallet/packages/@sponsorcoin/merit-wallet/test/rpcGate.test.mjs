// File: test/rpcGate.test.mjs
//
// The RPC gate (src/chain/rpcGate.ts): reads are paced under the server's limit, the same read asked twice at once is sent once, a busy server (429/503 or no answer) is retried for reads, and a send is never made twice: on no answer the hash is looked up first.
// Run: node test/rpcGate.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const ts = req('typescript');
const src = fs.readFileSync(path.join(HERE, '..', 'src', 'chain', 'rpcGate.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: 'ESNext', target: 'ES2022' } }).outputText.replace("from 'viem'", `from '${pathToFileURL(req.resolve('viem')).href}'`);
const file = path.join(HERE, '.rpcGate.tmp.mjs');
fs.writeFileSync(file, js);
const { createRpcGate, RPC_BUSY_MESSAGE } = await import(pathToFileURL(file).href);
fs.unlinkSync(file);

// a fake clock: sleeping moves time on
const clock = () => { let t = 1_000_000; return { now: () => t, sleep: async (ms) => { t += ms; } }; };
const post = (method, params = [], id = 1) => ({ method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) });
const ok = (result, id = 1) => new Response(JSON.stringify({ jsonrpc: '2.0', id, result }), { status: 200 });

{ // paced: 60 reads at 10 a second with a burst of 10 must take about 5 seconds of (fake) time, never more than the burst at once
  const c = clock();
  let sentAt = [];
  const gate = createRpcGate({ fetchFn: async (u, i) => { sentAt.push(c.now()); return ok('0x1', JSON.parse(i.body).id); }, ratePerSecond: 10, burst: 10, ...c, random: () => 0.5 });
  await Promise.all(Array.from({ length: 60 }, (_, n) => gate.fetch('http://rpc', post('eth_getBalance', ['0x' + n.toString(16).padStart(40, '0')], n))));
  assert.equal(sentAt.length, 60);
  const perSecond = {};
  for (const t of sentAt) { const s = Math.floor((t - sentAt[0]) / 1000); perSecond[s] = (perSecond[s] ?? 0) + 1; }
  assert.ok(Math.max(...Object.values(perSecond)) <= 21, 'no second may carry more than burst + rate: ' + JSON.stringify(perSecond));
  assert.ok(sentAt[59] - sentAt[0] >= 4000, 'the last request waited its turn');
}

{ // the same read asked at the same moment is sent once, and each caller gets its own id back
  const c = clock();
  let calls = 0;
  const gate = createRpcGate({ fetchFn: async (u, i) => { calls += 1; await c.sleep(5); return ok('0x2a', JSON.parse(i.body).id); }, ...c });
  const [a, b] = await Promise.all([gate.fetch('http://rpc', post('eth_blockNumber', [], 7)), gate.fetch('http://rpc', post('eth_blockNumber', [], 8))]);
  assert.equal(calls, 1);
  assert.equal((await a.json()).id, 7);
  assert.equal((await b.json()).id, 8);
}

{ // a busy server (503, then no answer, then fine) is retried for a read
  const c = clock();
  const answers = [() => new Response('busy', { status: 503 }), () => { throw new TypeError('Failed to fetch'); }, (i) => ok('0x5', JSON.parse(i.body).id)];
  let n = 0;
  const gate = createRpcGate({ fetchFn: async (u, i) => answers[n++](i), ...c, random: () => 0.5 });
  const r = await gate.fetch('http://rpc', post('eth_chainId', [], 3));
  assert.equal(n, 3);
  assert.equal((await r.json()).result, '0x5');
  assert.equal(gate.report().last.at(-1).result, 'ok (after retry)');
}

{ // a read that never gets an answer fails with the plain message, not "Failed to fetch"
  const c = clock();
  const gate = createRpcGate({ fetchFn: async () => { throw new TypeError('Failed to fetch'); }, ...c, readRetries: 2 });
  await assert.rejects(gate.fetch('http://rpc', post('eth_chainId')), (e) => e.message === RPC_BUSY_MESSAGE);
}

{ // a send with no answer: the hash is looked up; the node has it, so the send is NOT made again
  const c = clock();
  const raw = '0x02f8d4827a69';
  const seen = [];
  const gate = createRpcGate({ fetchFn: async (u, i) => { const w = JSON.parse(i.body); seen.push(w.method); if (w.method === 'eth_sendRawTransaction') throw new TypeError('Failed to fetch'); return ok({ hash: 'known' }, w.id); }, ...c });
  const r = await gate.fetch('http://rpc', post('eth_sendRawTransaction', [raw], 9));
  const j = await r.json();
  assert.equal(j.id, 9);
  assert.match(j.result, /^0x[0-9a-f]{64}$/);
  assert.deepEqual(seen, ['eth_sendRawTransaction', 'eth_getTransactionByHash']);
}

{ // a send the node has not seen is sent again with the same bytes; a 503 is retried too
  const c = clock();
  const raw = '0x02f8d4827a69';
  const bodies = [];
  let first = true;
  const gate = createRpcGate({ fetchFn: async (u, i) => { const w = JSON.parse(i.body); bodies.push(w.method + ':' + (w.params[0] === raw)); if (w.method === 'eth_getTransactionByHash') return ok(null, w.id); if (first) { first = false; return new Response('busy', { status: 503 }); } return ok('0xhash', w.id); }, ...c, random: () => 0.5 });
  const r = await gate.fetch('http://rpc', post('eth_sendRawTransaction', [raw], 4));
  assert.equal((await r.json()).result, '0xhash');
  assert.deepEqual(bodies, ['eth_sendRawTransaction:true', 'eth_sendRawTransaction:true']);
}

{ // a send is not queued behind reads, and something that is not JSON-RPC passes through untouched
  const c = clock();
  let direct = 0;
  const gate = createRpcGate({ fetchFn: async () => { direct += 1; return new Response('picture'); }, ...c });
  const r = await gate.fetch('http://x/img.png');
  assert.equal(await r.text(), 'picture');
  assert.equal(direct, 1);
  assert.equal(gate.report().sent, 0);
}

const memory = (seed = {}) => { const m = new Map(Object.entries(seed)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)) }; };
const finishTimes = async (opts, count, mk) => {
  const c = clock();
  const sentAt = [];
  const gate = createRpcGate({ fetchFn: async (u, i) => { sentAt.push(c.now()); return ok('0x1', JSON.parse(i.body).id); }, ...c, random: () => 0.5, ...opts });
  await Promise.all(Array.from({ length: count }, (_, n) => gate.fetch('http://rpc.test/x', post('eth_getBalance', ['0x' + n.toString(16).padStart(40, '0')], n))));
  return { span: sentAt.at(-1) - sentAt[0], gate };
};

{ // the speeds: Careful is slower than Normal, Fast is quicker, and the choice is read from the shared storage
  const careful = await finishTimes({ storage: memory({ 'merit.rpcSpeed.v1': JSON.stringify({ 'rpc.test': 'careful' }) }) }, 30);
  const normal = await finishTimes({ storage: memory() }, 30);
  const fast = await finishTimes({ storage: memory({ 'merit.rpcSpeed.v1': JSON.stringify({ 'rpc.test': 'fast' }) }) }, 60);
  assert.ok(careful.span >= 5000, 'careful: 30 reads at 4 a second after a burst of 8 take about 5.5 seconds, took ' + careful.span);
  assert.ok(normal.span >= 1000 && normal.span < careful.span, 'normal is quicker than careful: ' + normal.span);
  assert.ok(fast.span < 1000, 'fast sends 60 reads in under a second: ' + fast.span);
  assert.equal(careful.gate.report().servers[0].speed, 'careful');
}

{ // two tabs on the same storage spend ONE allowance: 80 reads between them never put more than burst + rate in one second
  const c = clock();
  const storage = memory();
  const sentAt = [];
  const mk = () => createRpcGate({ fetchFn: async (u, i) => { sentAt.push(c.now()); return ok('0x1', JSON.parse(i.body).id); }, ...c, random: () => 0.5, storage });
  const [a, b] = [mk(), mk()];
  const one = (g, n) => g.fetch('http://rpc.test/x', post('eth_getBalance', ['0x' + n.toString(16).padStart(40, '0')], n));
  await Promise.all([...Array.from({ length: 40 }, (_, n) => one(a, n)), ...Array.from({ length: 40 }, (_, n) => one(b, 100 + n))]);
  assert.equal(sentAt.length, 80);
  const perSecond = {};
  for (const t of sentAt) { const sec = Math.floor((t - sentAt[0]) / 1000); perSecond[sec] = (perSecond[sec] ?? 0) + 1; }
  assert.ok(Math.max(...Object.values(perSecond)) <= 30, 'two tabs together stay under burst + rate: ' + JSON.stringify(perSecond));
  assert.ok(sentAt.at(-1) - sentAt[0] >= 6500, 'the 80 reads were spread over the shared allowance');
}

{ // a server that keeps refusing is slowed for a minute on its own
  const c = clock();
  let n = 0;
  const gate = createRpcGate({ fetchFn: async (u, i) => (n++ < 3 ? new Response('busy', { status: 503 }) : ok('0x1', JSON.parse(i.body).id)), ...c, random: () => 0.5, storage: memory() });
  await gate.fetch('http://rpc.test/x', post('eth_chainId'));
  const s = gate.report();
  assert.equal(s.slowedDowns, 1);
  assert.equal(s.servers[0].slow, true);
  assert.equal(s.servers[0].rate, 4, 'Normal (8 a second) is halved while the server is slowed');
}
console.log('rpcGate: all checks passed');
