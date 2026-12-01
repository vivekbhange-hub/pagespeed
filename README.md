# Page Speed Check

**A free page speed and Core Web Vitals checker.**
Test any public page on mobile or desktop, see how real visitors experience it, and get the fixes that matter most. Uses Google's PageSpeed Insights API; not affiliated with Google.

**Live:** https://pagespeed.vivekbhange.tech

## What it does

- **Four scores out of 100:** performance, accessibility, best practices and SEO, from a Lighthouse test.
- **Real-visitor Core Web Vitals** (LCP, INP, CLS, plus FCP and TTFB) from the Chrome UX Report, with a pass or fail and a bar showing where each value sits against Google's thresholds. Falls back to whole-site data when a page has too few visits.
- **Lab metrics** and the **top fixes**, ordered by estimated time saved.
- **Compare two sites** side by side (`/compare/`).
- **Shareable results:** `/?url=example.com&strategy=desktop` re-runs the check.
- **README badge:** `![page speed](https://pagespeed.vivekbhange.tech/badge?url=example.com)`
- **Recent checks** remembered in your own browser.
- A plain-English **Core Web Vitals guide** at `/core-web-vitals/`.

## How it works

The page only talks to this site. A Cloudflare Pages Function calls the PageSpeed Insights API and returns a trimmed result.

| File | Job |
|---|---|
| `functions/_lib/psi.js` | Validates the address (public http/https only; localhost, private and link-local IPs are refused), calls the API, trims the response to what the page shows, caches it for 10 minutes and applies a light per-IP limit. |
| `functions/api/check.js` | `GET /api/check?url=…&strategy=mobile|desktop` |
| `functions/badge.js` | `GET /badge?url=…`: an SVG badge with the mobile performance score. |
| `src/lib/cwv.js` | Core Web Vitals thresholds, shared by the function and the page. |
| `src/scripts/` | The page: form, report rendering (every value escaped), comparison and history. |

## Limits

- **Quota.** Without an API key, Google's shared quota is often exhausted, so set `PSI_API_KEY` in production (see Deploy). With a key, the PageSpeed Insights API allows about 25,000 tests a day.
- **Rate limiting** is best effort: 12 fresh tests per minute per IP, counted in the memory of one Cloudflare Worker instance. Cached results don't count.
- **Caching:** results are cached for 10 minutes per address and device, at the Cloudflare location that served them.
- Tests run from Google's servers, so only public pages can be tested.

## Run it locally

Requires Node 22.23.4 or newer (see `.nvmrc`).

```sh
npm install
npm test         # URL validation, response trimming, thresholds, caching, errors, badge
npm run build    # static site in dist/
npx wrangler pages dev dist   # site plus functions (add PSI_API_KEY to .dev.vars to call Google)
```

## Deploy

Cloudflare Pages, connected to this repo:

- Build command `npm run build`, output folder `dist`, environment variable `NODE_VERSION=22.23.4`.
- The `functions/` folder is picked up automatically.
- Add a secret `PSI_API_KEY`: in Google Cloud console, create or pick a project, enable the **PageSpeed Insights API**, then create an API key and restrict it to that API.

## Author

Built by [Vivek Bhange](https://vivekbhange.tech), Full-Stack AI Engineer.
See this project on my portfolio: https://vivekbhange.tech/projects/pagespeed/
More free tools: https://vivekbhange.tech/tools/

## Licence

MIT.
