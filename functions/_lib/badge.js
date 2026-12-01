import { scoreBand } from '../../src/lib/cwv.js';

const COLOURS = { good: '#0c7a43', 'needs-improvement': '#b25e00', poor: '#c5221f' };

/** A shields-style SVG badge: "page speed | 97 mobile". */
export function badgeSvg(score, strategy = 'mobile') {
  const label = 'page speed';
  const value = score == null ? 'unavailable' : `${score} ${strategy}`;
  const colour = COLOURS[scoreBand(score)] ?? '#6b6a70';
  const w = (s) => Math.round(s.length * 6.6 + 12);
  const lw = w(label), vw = w(value), total = lw + vw;
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="20" role="img" aria-label="${esc(label)}: ${esc(value)}">
<title>${esc(label)}: ${esc(value)}</title>
<clipPath id="r"><rect width="${total}" height="20" rx="3" fill="#fff"/></clipPath>
<g clip-path="url(#r)"><rect width="${lw}" height="20" fill="#444"/><rect x="${lw}" width="${vw}" height="20" fill="${colour}"/></g>
<g fill="#fff" text-anchor="middle" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11">
<text x="${lw / 2}" y="14">${esc(label)}</text><text x="${lw + vw / 2}" y="14">${esc(value)}</text></g>
</svg>`;
}
