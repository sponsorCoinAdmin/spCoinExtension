import test from 'node:test';
import assert from 'node:assert/strict';
import { shareTopTokens } from '../src/topTokensShare.ts';

const A = '0x' + 'ab'.repeat(20), B = '0x' + 'cd'.repeat(20);
const FA = '0X' + 'AB'.repeat(20), FB = '0X' + 'CD'.repeat(20);

function world({ dstFolders = [FB], importStatus = 200 } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push([init.method ?? 'GET', url, init.body ? JSON.parse(init.body) : undefined, init.headers?.authorization]);
    const ok = (body, status = 200) => ({ status, ok: status < 400, json: async () => body });
    if (url.startsWith('http://src') && url.includes('manifest=1')) return ok({ added: [A, B], folders: [FA, FB] });
    if (url.startsWith('http://dst') && url.includes('manifest=1')) return ok({ added: [], folders: dstFolders });
    if (url.startsWith('http://src') && url.includes('only=')) return ok({ tokens: url.split('only=')[1].split(',').map((folder) => ({ folder, info: {}, logo: null })) });
    if (url.startsWith('http://dst') && url.endsWith('/import')) return ok(importStatus === 200 ? { created: (init.body.includes('"tokens":[{') ? 1 : 0), listed: 5, rejected: [], backup: 'backup/x.json' } : { error: 'owner/admin only' }, importStatus);
    return ok({}, 404);
  };
  return { calls, fetch };
}

test('sends only what the target lacks, signs in once, says PUSHING', async () => {
  const w = world(); const lines = []; let signed = 0;
  const r = await shareTopTokens('http://src', { name: 'Test', url: 'http://dst' }, { fetch: w.fetch, sign: async (u) => { signed++; assert.equal(u, 'http://dst'); return 'tok'; }, log: (l) => lines.push(l) }, [1]);
  assert.equal(r.ok, true); assert.equal(signed, 1); assert.equal(r.sent, 1);
  assert.match(lines[0], /^PUSHING to Test/);
  assert.ok(lines.some((l) => l === `${FA} PUSHING to Test`));
  assert.ok(!lines.some((l) => l.startsWith(FB)));
  const posts = w.calls.filter((c) => c[0] === 'POST');
  assert.equal(posts.length, 2);
  assert.equal(posts[0][2].tokens.length, 1); assert.equal(posts[0][3], 'Bearer tok');
  assert.deepEqual(posts[1][2], { chainId: 1, added: [A, B] });
});

test('a refused sign-in or a 403 is reported, not thrown', async () => {
  const lines = [];
  const a = await shareTopTokens('http://src', { name: 'Prod', url: 'http://dst' }, { fetch: world().fetch, sign: async () => { throw new Error('Rejected'); }, log: (l) => lines.push(l) }, [1]);
  assert.equal(a.ok, false); assert.match(lines.at(-1), /sign in refused: Rejected/);
  const b = await shareTopTokens('http://src', { name: 'Prod', url: 'http://dst' }, { fetch: world({ importStatus: 403 }).fetch, sign: async () => 'tok', log: (l) => lines.push(l) }, [1]);
  assert.equal(b.ok, false); assert.match(b.failed[0], /HTTP 403/);
});
