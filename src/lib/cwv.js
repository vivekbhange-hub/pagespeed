// Core Web Vitals thresholds, from web.dev (the 75th percentile of page loads is what counts).
// Shared by the server function (to label field data) and the page (to explain it).

export const METRICS = {
  lcp: { name: 'Largest Contentful Paint', short: 'LCP', unit: 'ms', good: 2500, poor: 4000, core: true,
    what: 'How long until the biggest thing on screen (usually a hero image or headline) has loaded.' },
  inp: { name: 'Interaction to Next Paint', short: 'INP', unit: 'ms', good: 200, poor: 500, core: true,
    what: 'How quickly the page responds when someone taps, clicks or types.' },
  cls: { name: 'Cumulative Layout Shift', short: 'CLS', unit: '', good: 0.1, poor: 0.25, core: true,
    what: 'How much the layout jumps around while the page loads.' },
  fcp: { name: 'First Contentful Paint', short: 'FCP', unit: 'ms', good: 1800, poor: 3000, core: false,
    what: 'How long until anything at all appears on screen.' },
  ttfb: { name: 'Time to First Byte', short: 'TTFB', unit: 'ms', good: 800, poor: 1800, core: false,
    what: 'How long the server takes to start sending the page.' },
};

/** 'good' | 'needs-improvement' | 'poor' for a metric value. */
export function rate(metric, value) {
  const m = METRICS[metric];
  if (!m || value == null || Number.isNaN(value)) return null;
  if (value <= m.good) return 'good';
  if (value <= m.poor) return 'needs-improvement';
  return 'poor';
}

/** Lighthouse category score (0-100) to a colour band, as PageSpeed Insights shows it. */
export function scoreBand(score) {
  if (score == null) return null;
  if (score >= 90) return 'good';
  if (score >= 50) return 'needs-improvement';
  return 'poor';
}

export function format(metric, value) {
  if (value == null) return '–';
  if (metric === 'cls') return value.toFixed(2);
  if (value >= 1000) return `${(value / 1000).toFixed(1)} s`;
  return `${Math.round(value)} ms`;
}

/** A site passes the Core Web Vitals assessment when LCP, INP and CLS are all good. */
export function passes(field) {
  if (!field?.metrics) return null;
  const core = ['lcp', 'inp', 'cls'].map((k) => field.metrics[k]);
  if (core.some((m) => !m)) {
    // With no INP data (e.g. too few interactions), Google assesses on LCP and CLS.
    const known = core.filter(Boolean);
    if (known.length < 2) return null;
    return known.every((m) => m.category === 'good');
  }
  return core.every((m) => m.category === 'good');
}
