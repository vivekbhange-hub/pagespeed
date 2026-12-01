// /llms.txt: a plain summary for AI search and answer engines.
import { SITE } from '../data/site.js';

export function GET() {
  const lines = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.name} (${SITE.origin}) is a free, open-source page speed and Core Web Vitals checker. It runs a test through Google's PageSpeed Insights API and shows performance, accessibility, best-practices and SEO scores, real-visitor Core Web Vitals (LCP, INP, CLS, FCP, TTFB) from the Chrome UX Report with a pass or fail, lab metrics, and the fixes with the biggest estimated savings. It can compare two sites and serves README badges. It is not made by or affiliated with Google.`,
    '',
    'Key facts:',
    `- Price: free, no sign-up. Licence: MIT. Source: ${SITE.repo}`,
    '- Privacy: tested addresses go to the PageSpeed Insights API, results are cached for 10 minutes, nothing is logged or stored.',
    `- Badge: ${SITE.origin}/badge?url=example.com`,
    `- Made by ${SITE.author} (${SITE.authorUrl}).`,
    '',
    '## Pages',
    '',
    `- [Check a page](${SITE.origin}/): test one address on mobile or desktop.`,
    `- [Compare two sites](${SITE.origin}/compare/): side-by-side scores and Core Web Vitals.`,
    `- [Core Web Vitals in plain English](${SITE.origin}/core-web-vitals/): LCP, INP and CLS explained with thresholds and fixes.`,
    `- [Privacy](${SITE.origin}/privacy/)`,
    '',
    '## Related',
    '',
    `- [More free tools by ${SITE.author}](${SITE.hub})`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
