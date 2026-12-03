// Layout helpers only: collapsible keys panel. No data handling here.
(() => {
  const sec = document.getElementById('s-keys'), chips = document.getElementById('keychips'); if (!sec || !chips) return;
  const head = sec.querySelector('.card-h'); if (!head) return;
  head.setAttribute('role', 'button'); head.setAttribute('tabindex', '0'); head.setAttribute('aria-expanded', 'true');
  const set = c => { sec.classList.toggle('collapsed', c); head.setAttribute('aria-expanded', String(!c)); };
  head.addEventListener('click', () => set(!sec.classList.contains('collapsed')));
  head.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(!sec.classList.contains('collapsed')); } });
  let done = false;
  new MutationObserver(() => { if (!done && chips.querySelector('.chip.on')) { done = true; set(true); } }).observe(chips, { childList: true, subtree: true, attributes: true });
})();
