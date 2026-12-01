// GET /badge?url=…&strategy=mobile|desktop  →  an SVG badge with the performance score, for READMEs.
// Uses the same cached check as the page, so a busy README does not run a fresh test on every view.
import { check } from './_lib/psi.js';
import { badgeSvg } from './_lib/badge.js';

export async function onRequestGet({ request, env }) {
  const res = await check(request, env, { cache: caches.default });
  const data = await res.json().catch(() => ({}));
  return new Response(badgeSvg(res.ok ? data.scores?.performance : null, data.strategy ?? 'mobile'), {
    headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': res.ok ? 'public, max-age=3600' : 'no-store' },
  });
}
