// Turns a trimmed result from /api/check into HTML. Every value that came from the network is escaped.
import { METRICS, rate, scoreBand, format, passes } from '../lib/cwv.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LABEL = { good: 'Good', 'needs-improvement': 'Needs improvement', poor: 'Poor' };

function gauge(score, label) {
  const band = scoreBand(score) ?? 'none';
  const r = 34, c = 2 * Math.PI * r;
  const dash = score == null ? 0 : (score / 100) * c;
  return `<figure class="gauge" data-band="${band}">
    <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="${r}" class="g-track"/><circle cx="40" cy="40" r="${r}" class="g-fill" stroke-dasharray="${dash.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 40 40)"/></svg>
    <span class="g-num">${score ?? '–'}</span>
    <figcaption>${esc(label)}</figcaption>
  </figure>`;
}

function bar(metric, value) {
  const m = METRICS[metric];
  const max = m.poor * 1.5;
  const pos = Math.min(100, (value / max) * 100);
  return `<span class="bar" aria-hidden="true"><i class="b-good" style="width:${(m.good / max) * 100}%"></i><i class="b-ni" style="width:${((m.poor - m.good) / max) * 100}%"></i><i class="b-poor"></i><b style="left:${pos}%"></b></span>`;
}

function fieldBlock(field) {
  if (!field || !Object.keys(field.metrics).length) {
    return `<section class="card cwv"><h3>Core Web Vitals: real visitors</h3>
      <p class="dim">Not enough real-visitor data. Google only reports Core Web Vitals for pages and sites with enough Chrome traffic over the last 28 days. Use the lab results below instead.</p></section>`;
  }
  const pass = passes(field);
  const verdict = pass == null ? 'Not enough data' : pass ? 'Passed' : 'Failed';
  const rows = Object.entries(field.metrics).map(([k, m]) => `
    <li data-band="${m.category}">
      <span class="m-name"><abbr title="${esc(METRICS[k].name)}">${METRICS[k].short}</abbr>${METRICS[k].core ? '' : ' <small>(extra)</small>'}</span>
      <span class="m-val">${format(k, m.value)}</span>
      <span class="chip">${LABEL[m.category]}</span>
      ${bar(k, m.value)}
    </li>`).join('');
  return `<section class="card cwv">
    <h3>Core Web Vitals: real visitors <span class="verdict" data-pass="${pass}">${verdict}</span></h3>
    <p class="dim">${field.scope === 'url' ? 'For this page' : 'For the whole site (this page has too few visits on its own)'}, from the Chrome UX Report over the last 28 days. 75% of visits were at least this fast.</p>
    <ul class="metrics">${rows}</ul>
    <p class="dim small">Good: LCP up to 2.5 s, INP up to 200 ms, CLS up to 0.1. <a href="/core-web-vitals/">What these mean</a>.</p>
  </section>`;
}

function labBlock(lab) {
  const names = { fcp: 'First Contentful Paint', lcp: 'Largest Contentful Paint', tbt: 'Total Blocking Time', cls: 'Cumulative Layout Shift', si: 'Speed Index' };
  const items = Object.entries(lab).map(([k, m]) => {
    const band = m.score == null ? 'none' : m.score >= 0.9 ? 'good' : m.score >= 0.5 ? 'needs-improvement' : 'poor';
    return `<li data-band="${band}"><span>${names[k]}</span><b>${esc(m.display ?? format(k, m.value))}</b></li>`;
  }).join('');
  return `<section class="card"><h3>Lab test</h3><p class="dim">One load on Google's servers, on a simulated device.</p><ul class="lab">${items}</ul></section>`;
}

function oppBlock(list) {
  if (!list.length) return `<section class="card"><h3>What to fix first</h3><p>No big opportunities found. Nice work.</p></section>`;
  const items = list.map((o) => {
    const save = [o.savingsMs ? `about ${format('lcp', o.savingsMs)} faster` : '', o.savingsBytes ? `${Math.round(o.savingsBytes / 1024)} KB smaller` : ''].filter(Boolean).join(', ');
    return `<li><span>${esc(o.title)}</span>${save ? `<small>${esc(save)}</small>` : ''}</li>`;
  }).join('');
  return `<section class="card"><h3>What to fix first</h3><p class="dim">Biggest estimated savings first.</p><ol class="opps">${items}</ol></section>`;
}

export function cta(data) {
  const perf = data?.scores?.performance;
  const weak = (perf != null && perf < 90) || passes(data?.field) === false;
  if (!weak) return '';
  return `<aside class="cta"><div><h3>Want this fixed?</h3><p>Logic &amp; Loop, the studio I co-founded, makes slow sites fast: images, scripts, hosting and Core Web Vitals, measured before and after.</p></div><a class="btn primary" href="https://logicandloop.vivekbhange.tech" rel="noopener">Talk to Logic &amp; Loop</a></aside>`;
}

export function renderReport(data, { compact = false } = {}) {
  const s = data.scores;
  const when = data.fetchedAt ? new Date(data.fetchedAt).toLocaleString() : '';
  return `<header class="r-head">
      <div><h2 class="r-url">${esc(data.finalUrl || data.url)}</h2>
      <p class="dim small">${data.strategy === 'desktop' ? 'Desktop' : 'Mobile'} · ${esc(when)}${data.cached ? ' · from the last 10 minutes' : ''}</p></div>
      ${data.screenshot && !compact ? `<img class="shot" src="${esc(data.screenshot)}" alt="How the page looked at the end of the test" width="90">` : ''}
    </header>
    <div class="gauges">${gauge(s.performance, 'Performance')}${gauge(s.accessibility, 'Accessibility')}${gauge(s.bestPractices, 'Best practices')}${gauge(s.seo, 'SEO')}</div>
    ${fieldBlock(data.field)}
    ${labBlock(data.lab)}
    ${compact ? '' : oppBlock(data.opportunities)}`;
}

export { rate };
