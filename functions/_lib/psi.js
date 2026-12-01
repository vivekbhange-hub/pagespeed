// Server side of the checker (Cloudflare Pages Functions). Validates the address, asks Google's
// PageSpeed Insights API to test it, and returns a small JSON summary. Files under functions/_lib are
// not routes. Everything here is plain functions with injectable fetch/cache so it can be unit tested.
import { rate } from '../../src/lib/cwv.js';

export const PSI = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';
export const CACHE_SECONDS = 600;
export const RATE_LIMIT = { requests: 12, windowMs: 60_000 };
const MAX_URL = 2048;

export class InputError extends Error {}

const privateV4 = (h) => {
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
};
const privateV6 = (h) => {
  const x = h.replace(/^\[|\]$/g, '').toLowerCase();
  if (!x.includes(':')) return false;
  return x === '::' || x === '::1' || /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || x.startsWith('::ffff:');
};

/** Turns what someone typed into a public http(s) URL, or throws InputError with a plain message. */
export function normaliseUrl(input) {
  let s = String(input ?? '').trim();
  if (!s) throw new InputError('Type the address of a web page to test.');
  if (s.length > MAX_URL) throw new InputError('That address is too long.');
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`;
  let u;
  try { u = new URL(s); } catch { throw new InputError('That does not look like a web address.'); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new InputError('Only http:// and https:// addresses can be tested.');
  if (u.username || u.password) throw new InputError('Addresses with a username or password cannot be tested.');
  const host = u.hostname.toLowerCase();
  if (!host.includes('.') && !host.includes(':')) throw new InputError('Use a full public address, like example.com.');
  if (host === 'localhost' || /\.(localhost|local|internal|lan|home|test|invalid|example)$/.test(host) || privateV4(host) || privateV6(host)) {
    throw new InputError('Only public websites can be tested. Local and private addresses are not reachable by the test.');
  }
  u.hash = '';
  return u.href;
}

export function strategyOf(s) {
  return s === 'desktop' ? 'desktop' : 'mobile';
}

const FIELD_KEYS = {
  lcp: 'LARGEST_CONTENTFUL_PAINT_MS',
  inp: 'INTERACTION_TO_NEXT_PAINT',
  cls: 'CUMULATIVE_LAYOUT_SHIFT_SCORE',
  fcp: 'FIRST_CONTENTFUL_PAINT_MS',
  ttfb: 'EXPERIMENTAL_TIME_TO_FIRST_BYTE',
};
const LAB_KEYS = {
  fcp: 'first-contentful-paint',
  lcp: 'largest-contentful-paint',
  tbt: 'total-blocking-time',
  cls: 'cumulative-layout-shift',
  si: 'speed-index',
};

function field(exp, scope) {
  if (!exp?.metrics || !Object.keys(exp.metrics).length) return null;
  const metrics = {};
  for (const [k, key] of Object.entries(FIELD_KEYS)) {
    const m = exp.metrics[key];
    if (!m || m.percentile == null) continue;
    const value = k === 'cls' ? m.percentile / 100 : m.percentile; // CrUX reports CLS × 100
    metrics[k] = { value, category: rate(k, value) };
  }
  return { scope, overall: exp.overall_category ?? null, metrics };
}

/** Shrinks Google's very large response to what the page shows. */
export function trim(data, strategy) {
  const lh = data?.lighthouseResult;
  if (!lh) throw new Error('No Lighthouse result in the response.');
  const cat = lh.categories || {};
  const pct = (c) => (c?.score == null ? null : Math.round(c.score * 100));
  const audits = lh.audits || {};
  const lab = {};
  for (const [k, id] of Object.entries(LAB_KEYS)) {
    const a = audits[id];
    if (a?.numericValue != null) lab[k] = { value: a.numericValue, display: a.displayValue ?? null, score: a.score ?? null };
  }
  const opportunities = Object.values(audits)
    .map((a) => {
      const ms = a?.details?.overallSavingsMs ?? a?.metricSavings?.LCP ?? a?.metricSavings?.FCP ?? 0;
      const bytes = a?.details?.overallSavingsBytes ?? 0;
      return { a, ms, bytes };
    })
    .filter(({ a, ms, bytes }) => a && a.score != null && a.score < 0.9 && (ms > 0 || bytes > 0)
      && (a.details?.type === 'opportunity' || a.metricSavings))
    .sort((x, y) => y.ms - x.ms || y.bytes - x.bytes)
    .slice(0, 8)
    .map(({ a, ms, bytes }) => ({
      id: a.id,
      title: String(a.title || a.id).replace(/`/g, ''),
      savingsMs: Math.round(ms),
      savingsBytes: Math.round(bytes),
      display: a.displayValue ?? null,
    }));
  const shot = audits['final-screenshot']?.details?.data;
  // Real-user (Chrome UX Report) data for this exact page if there is enough, else for the whole site.
  const pageLevel = data.loadingExperience && !data.loadingExperience.origin_fallback ? field(data.loadingExperience, 'url') : null;
  const fieldData = pageLevel ?? field(data.originLoadingExperience, 'origin');
  return {
    url: data.id ?? lh.requestedUrl ?? null,
    finalUrl: lh.finalDisplayedUrl ?? lh.finalUrl ?? null,
    strategy,
    fetchedAt: lh.fetchTime ?? data.analysisUTCTimestamp ?? null,
    lighthouseVersion: lh.lighthouseVersion ?? null,
    scores: {
      performance: pct(cat.performance),
      accessibility: pct(cat.accessibility),
      bestPractices: pct(cat['best-practices']),
      seo: pct(cat.seo),
    },
    field: fieldData,
    lab,
    opportunities,
    screenshot: typeof shot === 'string' && shot.startsWith('data:image/') && shot.length < 80_000 ? shot : null,
  };
}

// Best-effort per-IP limit. It lives in one Worker isolate's memory, so it resets when the isolate
// is recycled and is not shared between Cloudflare locations. Nothing is written to storage or logs.
const hits = new Map();
export function limited(ip, now = Date.now()) {
  if (!ip) return false;
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_LIMIT.windowMs);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > RATE_LIMIT.requests;
}
export function resetLimits() { hits.clear(); }

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
});

/**
 * GET /api/check?url=…&strategy=mobile|desktop
 * deps: { fetch, cache } (cache is optional; caches.default on Cloudflare).
 */
export async function check(request, env = {}, deps = {}) {
  const doFetch = deps.fetch ?? fetch;
  const cache = deps.cache ?? null;
  const q = new URL(request.url).searchParams;
  let target;
  try { target = normaliseUrl(q.get('url')); } catch (e) {
    if (e instanceof InputError) return json({ error: e.message }, 400);
    throw e;
  }
  const strategy = strategyOf(q.get('strategy'));
  const cacheKey = new Request(`https://cache.pagespeed.vivekbhange.tech/v1/${strategy}?u=${encodeURIComponent(target)}`);
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const body = await hit.json();
      return json({ ...body, cached: true });
    }
  }
  if (limited(request.headers.get('cf-connecting-ip'))) {
    return json({ error: 'Too many tests from your network in the last minute. Wait a minute and try again.' }, 429, { 'Retry-After': '60' });
  }
  const api = new URL(PSI);
  api.searchParams.set('url', target);
  api.searchParams.set('strategy', strategy);
  for (const c of ['performance', 'accessibility', 'best-practices', 'seo']) api.searchParams.append('category', c);
  if (env.PSI_API_KEY) api.searchParams.set('key', env.PSI_API_KEY);
  let res;
  try {
    res = await doFetch(api.href, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout?.(55_000) });
  } catch {
    return json({ error: 'The test service did not answer in time. Try again in a moment.' }, 504);
  }
  if (!res.ok) {
    let msg = '';
    try { msg = (await res.json())?.error?.message ?? ''; } catch {}
    if (res.status === 429) return json({ error: 'The free testing quota is used up for now. Try again in a few minutes.' }, 429, { 'Retry-After': '120' });
    if (/FAILED_DOCUMENT_REQUEST|ERRORED_DOCUMENT_REQUEST|DNS|NO_FCP|unable to/i.test(msg)) {
      return json({ error: 'That page could not be loaded for testing. Check the address and that the site is public.' }, 422);
    }
    return json({ error: 'The test could not be run for that page. Try again, or check the address.' }, 502);
  }
  let body;
  try { body = trim(await res.json(), strategy); } catch {
    return json({ error: 'The test returned an unexpected result. Try again.' }, 502);
  }
  if (cache) {
    await cache.put(cacheKey, new Response(JSON.stringify(body), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${CACHE_SECONDS}` },
    }));
  }
  return json(body);
}
