// Key storage. Keys live ONLY in this browser's localStorage. Never sent anywhere except the matching API provider.
const Keys = (() => {
  const LS = 'aivt.keys.v1';
  const detect = (key, svc) => {
    const s = String(svc || '').toLowerCase();
    if (/gemini|google|aistudio/.test(s)) return 'gemini';
    if (/anthropic|claude/.test(s)) return 'anthropic';
    if (/openrouter/.test(s)) return 'openrouter';
    if (/opencode/.test(s)) return 'opencode';
    if (/openai|chatgpt|gpt/.test(s)) return 'openai';
    if (/groq/.test(s)) return 'groq';
    if (/mistral/.test(s)) return 'mistral';
    if (/cerebras/.test(s)) return 'cerebras';
    if (/deepseek/.test(s)) return 'deepseek';
    if (/kimi|moonshot/.test(s)) return 'kimi';
    if (/^AIza/.test(key)) return 'gemini';
    if (/^gsk_/.test(key)) return 'groq';
    if (/^sk-ant/.test(key)) return 'anthropic';
    if (/^sk-or-/.test(key)) return 'openrouter';
    if (/^csk-/.test(key)) return 'cerebras';
    if (/^sk-/.test(key)) return 'openai';
    return 'unknown';
  };
  const looksKey = v => typeof v === 'string' && /^[A-Za-z0-9_\-\.]{20,}$/.test(v.trim());
  function parseRows(rows) {
    rows = rows.filter(r => r && r.some(c => String(c ?? '').trim()));
    if (!rows.length) return [];
    const head = rows[0].map(c => String(c ?? '').trim().toLowerCase());
    let ik = head.findIndex(h => /^(api[ _-]?)?key$|مفتاح/.test(h));
    let il = head.findIndex(h => /label|name|اسم|account|email/.test(h));
    let is = head.findIndex(h => /service|provider|خدمة|موقع|platform/.test(h));
    let body = rows;
    if (ik >= 0) body = rows.slice(1);
    else {
      ik = rows[0].findIndex(looksKey);
      if (ik < 0) ik = 0;
      il = -1; is = -1;
    }
    const out = [];
    for (const r of body) {
      const key = String(r[ik] ?? '').trim();
      if (!looksKey(key)) continue;
      const label = il >= 0 ? String(r[il] ?? '').trim() : '';
      const svc = is >= 0 ? String(r[is] ?? '').trim() : (il >= 0 ? '' : String(r[1] ?? '') + ' ' + String(r[2] ?? ''));
      out.push({ key, label, service: detect(key, svc || label) });
    }
    return out;
  }
  async function importFile(file) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    let all = [];
    for (const n of wb.SheetNames) all = all.concat(parseRows(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' })));
    const seen = new Set();
    all = all.filter(k => !seen.has(k.key) && seen.add(k.key));
    localStorage.setItem(LS, JSON.stringify(all));
    return all;
  }
  const load = () => { try { return JSON.parse(localStorage.getItem(LS)) || []; } catch { return []; } };
  const forget = () => localStorage.removeItem(LS);
  const byService = s => load().filter(k => k.service === s);
  const summary = () => { const c = {}; load().forEach(k => c[k.service] = (c[k.service] || 0) + 1); return c; };
  const scrub = t => { let s = String(t); for (const k of load()) s = s.split(k.key).join('[key]'); return s; };
  return { importFile, load, forget, byService, summary, scrub, detect };
})();
