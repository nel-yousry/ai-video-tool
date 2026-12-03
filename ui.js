// Layout helpers only: collapsible keys panel. No data handling here.
(() => {
  const sec = document.getElementById('s-keys'); if (!sec) return;
  const head = sec.querySelector('.card-h'); if (!head) return;
  head.setAttribute('role', 'button'); head.setAttribute('tabindex', '0'); head.setAttribute('aria-expanded', 'true');
  const set = c => { sec.classList.toggle('collapsed', c); head.setAttribute('aria-expanded', String(!c)); };
  head.addEventListener('click', () => set(!sec.classList.contains('collapsed')));
  head.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(!sec.classList.contains('collapsed')); } });
  // Collapse only once the keys are safely saved (keystatus gets the ok class),
  // so the passphrase field stays reachable until then. Re-open if they ever leave that state.
  const st = document.getElementById('keystatus');
  new MutationObserver(() => set(st.classList.contains('ok'))).observe(st, { attributes: true, attributeFilter: ['class'] });
})();
