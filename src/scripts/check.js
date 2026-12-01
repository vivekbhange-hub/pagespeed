// Page glue for the home and compare pages. The browser only talks to this site's /api/check;
// that function talks to Google. Recent checks are remembered in this browser only.
import { renderReport, cta, esc } from './report.js';

const HISTORY = 'speed:history';
const history = {
  get() { try { return JSON.parse(localStorage.getItem(HISTORY) || '[]'); } catch { return []; } },
  add(entry) {
    try {
      const list = this.get().filter((h) => !(h.url === entry.url && h.strategy === entry.strategy));
      list.unshift(entry);
      localStorage.setItem(HISTORY, JSON.stringify(list.slice(0, 12)));
    } catch {}
  },
};

async function run(url, strategy) {
  const res = await fetch(`/api/check?url=${encodeURIComponent(url)}&strategy=${strategy}`);
  let data;
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) throw new Error(data.error || 'The test could not be run. Try again in a moment.');
  return data;
}

const loading = (url) => `<div class="loading" role="status"><span class="spinner" aria-hidden="true"></span><p>Testing <b>${esc(url)}</b>. Google loads the page from its servers, so this takes 15 to 40 seconds.</p></div>`;

const form = document.querySelector('[data-check]');
if (form) init(form);

function init(form) {
  const compare = form.dataset.check === 'compare';
  const inputs = [...form.querySelectorAll('input[type=url], input[type=text]')];
  const out = document.querySelector('[data-results]');
  const recent = document.querySelector('[data-recent]');
  const btn = form.querySelector('button[type=submit]');

  const params = new URLSearchParams(location.search);
  const strategy = () => form.querySelector('input[name=strategy]:checked')?.value || 'mobile';
  if (params.get('strategy') === 'desktop') form.querySelector('input[value=desktop]').checked = true;

  function showRecent() {
    if (!recent) return;
    const list = history.get();
    recent.hidden = !list.length;
    recent.querySelector('ul').innerHTML = list.map((h) => `<li><a href="/?url=${encodeURIComponent(h.url)}&strategy=${h.strategy}"><span>${esc(h.url.replace(/^https?:\/\//, ''))}</span><small>${h.strategy} · ${h.performance ?? '–'}</small></a></li>`).join('');
  }

  async function go() {
    const urls = inputs.map((i) => i.value.trim()).filter(Boolean);
    if (urls.length < (compare ? 2 : 1)) { inputs.find((i) => !i.value.trim())?.focus(); return; }
    const st = strategy();
    const q = new URLSearchParams(compare ? { a: urls[0], b: urls[1], strategy: st } : { url: urls[0], strategy: st });
    window.history.replaceState(null, '', `${location.pathname}?${q}`);
    btn.disabled = true;
    out.hidden = false;
    out.setAttribute('aria-busy', 'true');
    if (compare) {
      out.innerHTML = `<div class="compare-grid">${urls.map((u, i) => `<div class="col" data-col="${i}">${loading(u)}</div>`).join('')}</div>`;
      const results = await Promise.allSettled(urls.map((u) => run(u, st)));
      results.forEach((r, i) => {
        const col = out.querySelector(`[data-col="${i}"]`);
        col.innerHTML = r.status === 'fulfilled' ? renderReport(r.value, { compact: true }) : `<p class="error" role="alert">${esc(r.reason.message)}</p>`;
        if (r.status === 'fulfilled') history.add({ url: r.value.finalUrl || urls[i], strategy: st, performance: r.value.scores.performance });
      });
      const ok = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
      if (ok.length === 2) {
        const [x, y] = ok;
        const diff = (x.scores.performance ?? 0) - (y.scores.performance ?? 0);
        const lead = diff === 0 ? 'Both pages score the same for performance.' : `${esc((diff > 0 ? x : y).finalUrl)} scores ${Math.abs(diff)} points higher for performance.`;
        out.insertAdjacentHTML('afterbegin', `<p class="summary" role="status">${lead}</p>`);
      }
      out.insertAdjacentHTML('beforeend', ok.map(cta).find(Boolean) || '');
    } else {
      out.innerHTML = loading(urls[0]);
      try {
        const data = await run(urls[0], st);
        out.innerHTML = renderReport(data) + cta(data) + `<p class="share dim small">Share this result: <a href="${esc(location.href)}">${esc(location.href)}</a>. Add a badge to a README: <code>${esc(`${location.origin}/badge?url=${data.finalUrl || urls[0]}`)}</code></p>`;
        history.add({ url: data.finalUrl || urls[0], strategy: st, performance: data.scores.performance });
        out.querySelector('.r-url')?.setAttribute('tabindex', '-1');
        out.querySelector('.r-url')?.focus();
      } catch (e) {
        out.innerHTML = `<p class="error" role="alert">${esc(e.message)}</p>`;
      }
    }
    out.removeAttribute('aria-busy');
    btn.disabled = false;
    showRecent();
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); go(); });
  showRecent();
  // Shared links (?url=… or ?a=…&b=…) run straight away.
  const initial = compare ? [params.get('a'), params.get('b')] : [params.get('url')];
  if (initial.every(Boolean)) { initial.forEach((v, i) => { inputs[i].value = v; }); go(); }
}
