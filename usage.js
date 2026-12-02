// Per-key usage hints. Never stores or shows key values: entries are keyed by "service#position" only.
// "حقيقي" numbers come from provider response headers/key-info calls when the provider exposes them to browsers.
// Everything else is the tool's own request counter and 429 marking, which is an ESTIMATE.
const Usage = (() => {
  const LS = 'aivt_usage', HOSTS = { 'generativelanguage.googleapis.com': 'gemini', 'api.groq.com': 'groq', 'api.cerebras.ai': 'cerebras', 'openrouter.ai': 'openrouter', 'api.mistral.ai': 'mistral', 'api.deepseek.com': 'deepseek', 'api.openai.com': 'openai', 'api.pexels.com': 'pexels', 'api.coverr.co': 'coverr' };
  const HDR = ['x-ratelimit-remaining-requests', 'x-ratelimit-limit-requests', 'x-ratelimit-remaining-requests-day', 'x-ratelimit-limit-requests-day', 'x-ratelimit-remaining-tokens', 'x-ratelimit-limit-tokens', 'x-ratelimit-remaining', 'x-ratelimit-limit', 'x-ratelimit-reset-requests', 'retry-after'];
  const today = () => new Date().toISOString().slice(0, 10);
  let d = { day: today(), k: {} };
  try { const v = JSON.parse(localStorage.getItem(LS) || 'null'); if (v && typeof v.k === 'object') d = v; } catch { }
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(d)); } catch { } };
  const rec = id => { if (d.day !== today()) { d.day = today(); for (const k of Object.values(d.k)) k.n = 0; } return d.k[id] || (d.k[id] = { n: 0 }); };
  const nextPacific = () => { const t = new Date(); t.setUTCHours(8, 0, 0, 0); if (t <= Date.now()) t.setUTCDate(t.getUTCDate() + 1); return +t; }; // ~midnight Pacific (estimate)
  function keyOf(opt) {
    const h = (opt && opt.headers) || {}; let v = h['x-goog-api-key'] || h.authorization || h.Authorization || '';
    return String(v).replace(/^Bearer\s+/i, '');
  }
  function note(opt, host, res) {
    const svc = HOSTS[host]; if (!svc) return;
    const id = Keys.idOf(keyOf(opt)); if (!id) return;
    const r = rec(id); r.n++; r.t = Date.now();
    const real = {}; for (const n of HDR) { let v = null; try { v = res.headers.get(n); } catch { } if (v != null && v.length < 40) real[n] = v; }
    if (Object.keys(real).some(k => k !== 'retry-after')) { r.real = real; r.rt = Date.now(); }
    if (res.status === 429) {
      const ra = parseInt(real['retry-after'] || '', 10);
      res.clone().text().then(t => { r.ex = /PerDay|per day|daily/i.test(t) ? nextPacific() : Date.now() + (ra > 0 ? ra * 1000 : 60000); r.exd = /PerDay|per day|daily/i.test(t); save(); }).catch(() => { r.ex = Date.now() + 60000; save(); });
    } else if (res.status === 401 || res.status === 403) r.bad = true;
    else if (res.ok) { r.bad = false; if (r.ex && r.ex < Date.now()) r.ex = 0; }
    if (svc === 'openrouter' && res.ok && /\/auth\/key$/.test(new URL(res.url || 'https://x/').pathname)) {
      res.clone().json().then(j => { const x = j && j.data; if (x) { r.or = { rem: x.limit_remaining, lim: x.limit, used: x.usage, free: x.is_free_tier }; r.rt = Date.now(); save(); } }).catch(() => { });
    }
    save();
  }
  const clock = t => new Date(t).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  function lines(names) { // [{text, state}] for every loaded key
    return Keys.list().map(k => {
      const r = d.k[k.id] || { n: 0 }, parts = [`${names[k.service] || k.service} #${k.pos}`];
      let st = 'ok';
      if (r.bad) { parts.push('المفتاح مرفوض (غلط أو متوقف)'); st = 'bad'; }
      else if (r.ex && r.ex > Date.now()) { parts.push(`⛔ خلصت الحصة تقريبا لحد ${clock(r.ex)}${r.exd ? ' (حصة يومية)' : ''} (تقدير)`); st = 'ex'; }
      const rl = r.real || {};
      const rem = rl['x-ratelimit-remaining-requests-day'] ?? rl['x-ratelimit-remaining-requests'] ?? rl['x-ratelimit-remaining'];
      const lim = rl['x-ratelimit-limit-requests-day'] ?? rl['x-ratelimit-limit-requests'] ?? rl['x-ratelimit-limit'];
      if (r.or && r.or.rem != null) parts.push(`باقي رصيد ${r.or.rem} (حقيقي من المزود)`);
      else if (r.or) parts.push(`استخدمت ${r.or.used}$ (حقيقي من المزود، من غير حد)`);
      else if (rem != null) parts.push(`باقي ${rem}${lim ? ' من ' + lim : ''} طلب (حقيقي من المزود)`);
      else parts.push(`${r.n} طلب النهاردة من الأداة (تقدير، المزود مش بيبعت الرقم)`);
      return { text: parts.join(' · '), st };
    });
  }
  const reset = () => { d = { day: today(), k: {} }; save(); };
  return { note, lines, reset };
})();
