import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';

const ctx = { waitUntil() {} };
// Workers provide a global Cache API; Node does not.
globalThis.caches ??= { default: { match: async () => undefined, put: async () => {} } };
const assets = { fetch: async (req) => new Response(`asset:${new URL(req.url).pathname}`, { status: 200 }) };
const env = { ASSETS: assets };

test('static paths go to the assets', async () => {
  const res = await worker.fetch(new Request('https://pagespeed.vivekbhange.tech/compare/'), env, ctx);
  assert.equal(await res.text(), 'asset:/compare/');
});

test('/api/check runs the handler, which rejects a private address without calling Google', async () => {
  const realFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error('no network in tests'); };
  try {
    const res = await worker.fetch(new Request('https://pagespeed.vivekbhange.tech/api/check?url=http://127.0.0.1/&strategy=mobile'), env, ctx);
    assert.ok(res.status >= 400 && res.status < 500, `status ${res.status}`);
    assert.equal(called, false);
  } finally { globalThis.fetch = realFetch; }
});

test('only GET and HEAD reach the API', async () => {
  const res = await worker.fetch(new Request('https://pagespeed.vivekbhange.tech/api/check', { method: 'POST' }), env, ctx);
  assert.equal(res.status, 405);
});
