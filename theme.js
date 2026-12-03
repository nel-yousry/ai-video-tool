// Applies the saved theme before first paint (light, dark, or follow the phone). Stores only the word "light" or "dark".
(() => {
  const root = document.documentElement, KEY = 'aivt_theme', mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  const saved = () => { try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : ''; } catch { return ''; } };
  const eff = () => saved() || (mq && mq.matches ? 'dark' : 'light');
  const apply = () => {
    const t = eff(); root.setAttribute('data-theme', t);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', t === 'dark' ? '#0b0f1a' : '#f4f6fb');
    const b = document.getElementById('btn-theme'); if (b) { b.textContent = t === 'dark' ? '☀️' : '🌙'; b.setAttribute('aria-label', t === 'dark' ? 'وضع النهار' : 'وضع الليل'); b.title = b.getAttribute('aria-label'); }
  };
  apply();
  if (mq && mq.addEventListener) mq.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    apply(); const b = document.getElementById('btn-theme'); if (!b) return;
    b.addEventListener('click', () => { const n = eff() === 'dark' ? 'light' : 'dark'; try { localStorage.setItem(KEY, n); } catch { } apply(); });
    b.addEventListener('contextmenu', e => { e.preventDefault(); try { localStorage.removeItem(KEY); } catch { } apply(); });
  });
})();
