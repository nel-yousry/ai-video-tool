// Applies the saved theme before first paint (light, dark, or follow the phone). Stores only the word "light" or "dark".
(() => {
  const root = document.documentElement, KEY = 'aivt_theme', mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  const saved = () => { try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : ''; } catch { return ''; } };
  const eff = () => saved() || (mq && mq.matches ? 'dark' : 'light');
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const icon = (b, t) => {
    const s = mk('svg', { viewBox: '0 0 24 24', width: '22', height: '22', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    if (t === 'dark') { s.append(mk('circle', { cx: '12', cy: '12', r: '4' })); [[12, 2, 12, 4], [12, 20, 12, 22], [2, 12, 4, 12], [20, 12, 22, 12], [4.9, 4.9, 6.3, 6.3], [17.7, 17.7, 19.1, 19.1], [4.9, 19.1, 6.3, 17.7], [17.7, 6.3, 19.1, 4.9]].forEach(([a, c, d, e]) => s.append(mk('line', { x1: a, y1: c, x2: d, y2: e }))); }
    else s.append(mk('path', { d: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z' }));
    b.replaceChildren(s);
  };
  const apply = () => {
    const t = eff(); root.setAttribute('data-theme', t);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', t === 'dark' ? '#0b0f1a' : '#f4f6fb');
    const b = document.getElementById('btn-theme'); if (b) { icon(b, t); b.setAttribute('aria-label', t === 'dark' ? 'وضع النهار' : 'وضع الليل'); b.title = b.getAttribute('aria-label'); }
  };
  apply();
  if (mq && mq.addEventListener) mq.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    apply(); const b = document.getElementById('btn-theme'); if (!b) return;
    b.addEventListener('click', () => { const n = eff() === 'dark' ? 'light' : 'dark'; try { localStorage.setItem(KEY, n); } catch { } apply(); });
    b.addEventListener('contextmenu', e => { e.preventDefault(); try { localStorage.removeItem(KEY); } catch { } apply(); });
  });
})();
