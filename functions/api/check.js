// GET /api/check?url=…&strategy=mobile|desktop  →  trimmed PageSpeed Insights result (see functions/_lib/psi.js)
import { check } from '../_lib/psi.js';

export async function onRequestGet({ request, env }) {
  return check(request, env, { cache: caches.default });
}
