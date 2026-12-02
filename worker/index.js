// Cloudflare Worker entry. The site is deployed as a Worker with static assets (see wrangler.jsonc),
// which ignores the Pages-style functions/ folder, so this routes the two dynamic paths to the same
// handlers and hands everything else to the static files in dist/.
import { onRequestGet as check } from '../functions/api/check.js';
import { onRequestGet as badge } from '../functions/badge.js';

const ROUTES = { '/api/check': check, '/badge': badge };

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    const handler = ROUTES[pathname.replace(/\/$/, '') || '/'];
    if (handler) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      return handler({ request, env, waitUntil: (p) => ctx.waitUntil(p) });
    }
    return env.ASSETS.fetch(request);
  },
};
