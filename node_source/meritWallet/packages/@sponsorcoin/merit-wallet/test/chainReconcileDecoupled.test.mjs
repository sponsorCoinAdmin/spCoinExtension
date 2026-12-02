// File: test/chainReconcileDecoupled.test.mjs
//
// 2026-11-20 (owner): a network pick never switches MetaMask. reconcileChain with walletFollowsApp=false must (1) never call switchWalletTo, over every combination of the inputs, (2) not adopt the wallet's chain over a pick the app made
// (the wallet did not change), and (3) still adopt the wallet's chain when the WALLET changed. With the flag omitted the original rules stand (test/chainReconcile.test.mjs pins that). Run: node test/chainReconcileDecoupled.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const src = fs.readFileSync(path.join(HERE, '..', 'src', 'chain', 'chainReconcile.ts'), 'utf8').split(String.fromCharCode(13)).join('');
const mod = { exports: {} };
new Function('module', 'exports', ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports);
const { reconcileChain } = mod.exports;

const mkRefs = (c) => ({
  adoptedOnFirstConnect: { current: c.adopted }, trustedWalletOverStoredChainOnConnect: { current: c.trusted }, prevWalletChainId: { current: c.prevWallet },
  prevAppChainId: { current: c.prevApp }, prevWalletConnected: { current: c.prevConnected }, lastWalletDisconnectedLogKey: { current: undefined },
});
const run = (input, refs) => {
  const calls = [];
  reconcileChain(input, refs, {
    setAppConnected: (v) => calls.push(['setAppConnected', v]), setAppChainId: (v) => calls.push(['setAppChainId', v]), syncNetworkChainId: (c, k) => calls.push(['sync', c, k]),
    switchWalletTo: (chainId) => calls.push(['switch', chainId]), log: () => undefined,
  });
  return calls;
};

let n = 0; let failed = 0;
const B = [false, true];
for (const walletConnected of B) for (const walletChainId of [undefined, 1, 31337, 8453]) for (const appChainId of [0, 1, 31337]) for (const hydrated of B)
for (const adopted of B) for (const trusted of B) for (const prevConnected of B) for (const prevWallet of [undefined, 1, 31337]) for (const prevApp of [undefined, 1, 31337]) {
  const input = { wagmiReady: true, walletConnected, walletStatus: walletConnected ? 'connected' : 'disconnected', walletChainId, appChainId, appConnected: walletConnected, appNetworkChainId: 0, appNetworkConnected: false, hydratedFromLocalStorage: hydrated, walletFollowsApp: false };
  const calls = run(input, mkRefs({ adopted, trusted, prevConnected, prevWallet, prevApp }));
  n += 1;
  if (calls.some((c) => c[0] === 'switch')) { failed += 1; console.log('FAIL switched the wallet', JSON.stringify(input)); }
}
// the app picked a chain (app changed, wallet did not): the app keeps it, nothing is switched, however many times the effect re-runs
{
  const input = { wagmiReady: true, walletConnected: true, walletStatus: 'connected', walletChainId: 1, appChainId: 56, appConnected: true, appNetworkChainId: 1, appNetworkConnected: true, hydratedFromLocalStorage: true, walletFollowsApp: false };
  const refs = mkRefs({ adopted: true, trusted: true, prevConnected: true, prevWallet: 1, prevApp: 1 });
  for (let i = 0; i < 3; i += 1) {
    const calls = run(input, refs);
    refs.prevAppChainId.current = 56; refs.prevWalletChainId.current = 1;
    assert.ok(!calls.some((c) => c[0] === 'switch' || c[0] === 'setAppChainId'), 'run ' + i + ': ' + JSON.stringify(calls));
  }
  console.log('PASS a network pick (56) while MetaMask sits on 1: the app keeps 56 on every re-run and MetaMask is not switched');
}
// the wallet changed chain (wallet 1 -> 8453): the app follows it
{
  const input = { wagmiReady: true, walletConnected: true, walletStatus: 'connected', walletChainId: 8453, appChainId: 1, appConnected: true, appNetworkChainId: 1, appNetworkConnected: true, hydratedFromLocalStorage: true, walletFollowsApp: false };
  const calls = run(input, mkRefs({ adopted: true, trusted: true, prevConnected: true, prevWallet: 1, prevApp: 1 }));
  assert.deepEqual(calls.filter((c) => c[0] === 'setAppChainId'), [['setAppChainId', 8453]]);
  console.log('PASS MetaMask changing chain still moves the app to it');
}
if (failed) { console.log(`${failed} of ${n} FAILED`); process.exit(1); }
console.log(`PASS the wallet is never switched, over ${n} combinations`);
