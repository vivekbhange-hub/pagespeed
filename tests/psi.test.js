import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { normaliseUrl, trim, check, limited, resetLimits, RATE_LIMIT, InputError } from '../functions/_lib/psi.js';
import { badgeSvg } from '../functions/_lib/badge.js';
import { rate, scoreBand, format, passes } from '../src/lib/cwv.js';
import { psiResponse } from './fixture.js';

beforeEach(() => resetLimits());

test('URL validation: accepts public sites, adds https, drops the hash', () => {
  assert.equal(normaliseUrl('example.com'), 'https://example.com/');
  assert.equal(normaliseUrl(' http://example.com/a?b=1#top '), 'http://example.com/a?b=1');
  assert.equal(normaliseUrl('https://sub.example.co.uk/path'), 'https://sub.example.co.uk/path');
});

test('URL validation: rejects local, private and non-web addresses', () => {
  for (const bad of [
    '', 'localhost', 'http://localhost:3000', 'http://foo.localhost', 'http://127.0.0.1', 'http://127.1.2.3/x',
    'http://10.0.0.5', 'http://192.168.1.1', 'http://172.16.0.1', 'http://172.31.255.1', 'http://169.254.169.254',
    'http://100.64.0.1', 'http://0.0.0.0', 'http://[::1]/', 'http://[fd00::1]/', 'http://[fe80::1]/', 'http://[::ffff:127.0.0.1]/',
    'file:///etc/passwd', 'javascript:alert(1)', 'ftp://example.com', 'data:text/html,hi', 'http://user:pw@example.com',
    'http://intranet', 'http://printer.local', 'https://x.' + 'a'.repeat(2100) + '.com',
  ]) {
    assert.throws(() => normaliseUrl(bad), InputError, bad);
  }
  assert.doesNotThrow(() => normaliseUrl('http://172.32.0.1')); // just outside 172.16/12
});

test('CWV thresholds and bands', () => {
  assert.equal(rate('lcp', 2500), 'good');
  assert.equal(rate('lcp', 2501), 'needs-improvement');
  assert.equal(rate('lcp', 4001), 'poor');
  assert.equal(rate('inp', 200), 'good');
  assert.equal(rate('inp', 501), 'poor');
  assert.equal(rate('cls', 0.1), 'good');
  assert.equal(rate('cls', 0.2), 'needs-improvement');
  assert.equal(rate('cls', 0.26), 'poor');
  assert.equal(rate('ttfb', 900), 'needs-improvement');
  assert.equal(rate('nope', 1), null);
  assert.deepEqual([scoreBand(90), scoreBand(89), scoreBand(49), scoreBand(null)], ['good', 'needs-improvement', 'poor', null]);
  assert.deepEqual([format('lcp', 2600), format('inp', 150), format('cls', 0.123), format('fcp', null)], ['2.6 s', '150 ms', '0.12', '–']);
});

test('trim keeps scores, page-level field data, lab metrics and the top opportunities', () => {
  const t = trim(psiResponse(), 'mobile');
  assert.deepEqual(t.scores, { performance: 87, accessibility: 96, bestPractices: 100, seo: 91 });
  assert.equal(t.field.scope, 'url');
  assert.deepEqual(t.field.metrics.lcp, { value: 2100, category: 'good' });
  assert.deepEqual(t.field.metrics.cls, { value: 0.05, category: 'good' });
  assert.equal(t.field.metrics.ttfb.category, 'needs-improvement');
  assert.equal(passes(t.field), true);
  assert.equal(t.lab.lcp.value, 2600);
  assert.deepEqual(t.opportunities.map((o) => o.id), ['image-delivery-insight', 'render-blocking-resources', 'uses-optimized-images']);
  assert.equal(t.screenshot, 'data:image/jpeg;base64,AAAA');
  assert.ok(JSON.stringify(t).length < 4000, 'the trimmed result is small');
});

test('trim falls back to whole-site data when the page has too little traffic', () => {
  const t = trim(psiResponse({ originFallback: true }), 'desktop');
  assert.equal(t.field.scope, 'origin');
  assert.equal(t.field.metrics.lcp.category, 'needs-improvement');
  assert.equal(passes(t.field), false);
  assert.equal(t.strategy, 'desktop');
});

const req = (q, ip = '1.2.3.4') => new Request(`https://pagespeed.vivekbhange.tech/api/check?${q}`, { headers: { 'cf-connecting-ip': ip } });
const okFetch = (calls) => async (url) => { calls.push(url); return new Response(JSON.stringify(psiResponse()), { status: 200 }); };
function memCache() {
  const m = new Map();
  return { match: async (r) => m.get(r.url)?.clone(), put: async (r, res) => { m.set(r.url, res); }, size: () => m.size };
}

test('check: calls the API once, then serves from cache', async () => {
  const calls = [];
  const cache = memCache();
  const first = await check(req('url=example.com&strategy=desktop'), { PSI_API_KEY: 'k' }, { fetch: okFetch(calls), cache });
  assert.equal(first.status, 200);
  const body = await first.json();
  assert.equal(body.scores.performance, 87);
  const api = new URL(calls[0]);
  assert.equal(api.searchParams.get('url'), 'https://example.com/');
  assert.equal(api.searchParams.get('strategy'), 'desktop');
  assert.deepEqual(api.searchParams.getAll('category'), ['performance', 'accessibility', 'best-practices', 'seo']);
  assert.equal(api.searchParams.get('key'), 'k');
  const second = await (await check(req('url=example.com&strategy=desktop'), {}, { fetch: okFetch(calls), cache })).json();
  assert.equal(second.cached, true);
  assert.equal(calls.length, 1);
});

test('check: bad input, rate limits and upstream errors give plain messages', async () => {
  const calls = [];
  const bad = await check(req('url=http://192.168.0.1'), {}, { fetch: okFetch(calls) });
  assert.equal(bad.status, 400);
  assert.match((await bad.json()).error, /public/);
  assert.equal(calls.length, 0);

  for (let i = 0; i < RATE_LIMIT.requests; i++) assert.equal(limited('9.9.9.9'), false);
  assert.equal(limited('9.9.9.9'), true);
  assert.equal((await check(req('url=example.com', '9.9.9.9'), {}, { fetch: okFetch(calls) })).status, 429);

  const quota = await check(req('url=example.com'), {}, { fetch: async () => new Response('{}', { status: 429 }) });
  assert.equal(quota.status, 429);
  const unreachable = await check(req('url=example.com'), {}, { fetch: async () => new Response(JSON.stringify({ error: { message: 'Lighthouse returned error: FAILED_DOCUMENT_REQUEST' } }), { status: 500 }) });
  assert.equal(unreachable.status, 422);
  const down = await check(req('url=example.com'), {}, { fetch: async () => { throw new Error('net'); } });
  assert.equal(down.status, 504);
});

test('badge shows the score and colour, or "unavailable"', () => {
  const s = badgeSvg(97, 'mobile');
  assert.match(s, /97 mobile/);
  assert.match(s, /#0c7a43/);
  assert.match(badgeSvg(null), /unavailable/);
  assert.match(badgeSvg(40, 'desktop'), /#c5221f/);
});
