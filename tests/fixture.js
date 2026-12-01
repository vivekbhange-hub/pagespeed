// A small PageSpeed Insights v5 response with the same shape as the real one.
export function psiResponse({ originFallback = false } = {}) {
  const exp = (lcp, inp, cls) => ({
    metrics: {
      LARGEST_CONTENTFUL_PAINT_MS: { percentile: lcp, category: 'FAST' },
      INTERACTION_TO_NEXT_PAINT: { percentile: inp, category: 'FAST' },
      CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: cls, category: 'FAST' },
      FIRST_CONTENTFUL_PAINT_MS: { percentile: 1200, category: 'FAST' },
      EXPERIMENTAL_TIME_TO_FIRST_BYTE: { percentile: 900, category: 'AVERAGE' },
    },
    overall_category: 'FAST',
  });
  return {
    id: 'https://example.com/',
    loadingExperience: originFallback ? { id: 'https://example.com/', origin_fallback: true, ...exp(1, 1, 1) } : { id: 'https://example.com/', ...exp(2100, 150, 5) },
    originLoadingExperience: { id: 'https://example.com', ...exp(3100, 260, 30) },
    analysisUTCTimestamp: '2026-12-01T10:00:00.000Z',
    lighthouseResult: {
      requestedUrl: 'https://example.com/',
      finalDisplayedUrl: 'https://example.com/',
      fetchTime: '2026-12-01T10:00:00.000Z',
      lighthouseVersion: '12.8.0',
      categories: {
        performance: { score: 0.87 }, accessibility: { score: 0.96 }, 'best-practices': { score: 1 }, seo: { score: 0.91 },
      },
      audits: {
        'first-contentful-paint': { id: 'first-contentful-paint', numericValue: 1400, displayValue: '1.4 s', score: 0.9 },
        'largest-contentful-paint': { id: 'largest-contentful-paint', numericValue: 2600, displayValue: '2.6 s', score: 0.7 },
        'total-blocking-time': { id: 'total-blocking-time', numericValue: 120, displayValue: '120 ms', score: 0.95 },
        'cumulative-layout-shift': { id: 'cumulative-layout-shift', numericValue: 0.02, displayValue: '0.02', score: 1 },
        'speed-index': { id: 'speed-index', numericValue: 2000, displayValue: '2.0 s', score: 0.9 },
        'render-blocking-resources': { id: 'render-blocking-resources', title: 'Eliminate render-blocking resources', score: 0.4, displayValue: 'Potential savings of 450 ms', details: { type: 'opportunity', overallSavingsMs: 450, overallSavingsBytes: 0 } },
        'uses-optimized-images': { id: 'uses-optimized-images', title: 'Efficiently encode images', score: 0.5, details: { type: 'opportunity', overallSavingsMs: 150, overallSavingsBytes: 90000 } },
        'image-delivery-insight': { id: 'image-delivery-insight', title: 'Improve image delivery', score: 0, metricSavings: { LCP: 800 }, details: { type: 'table' } },
        'already-good': { id: 'already-good', title: 'Fine already', score: 1, details: { type: 'opportunity', overallSavingsMs: 999 } },
        'final-screenshot': { id: 'final-screenshot', details: { type: 'screenshot', data: 'data:image/jpeg;base64,AAAA' } },
      },
    },
  };
}
