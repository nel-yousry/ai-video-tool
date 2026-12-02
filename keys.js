// Key storage. Keys live ONLY in this browser (localStorage), optionally encrypted with a passphrase
// (PBKDF2-SHA256 600k iterations + AES-GCM). They are only ever sent to the matching provider (see Net in api.js).
const Keys = (() => {
  const LS = 'aivt.keys.v2', MAX_FILE = 2 * 1024 * 1024, MAX_KEYS = 60;
  let cache = [], pass = null; // pass only lives in memory
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = u8 => btoa(String.fromCharCode(...u8)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  const SERVICES = ['gemini', 'anthropic', 'openai', 'openrouter', 'opencode', 'groq', 'mistral', 'cerebras', 'deepseek', 'kimi', 'pexels', 'horde', 'coverr'];
  const detect = (key, svc) => {
    const s = String(svc || '').toLowerCase();
    if (/gemini|google|aistudio/.test(s)) return 'gemini';
    if (/anthropic|claude/.test(s)) return 'anthropic';
    if (/openrouter/.test(s)) return 'openrouter';
    if (/opencode|zen/.test(s)) return 'opencode';
    if (/openai|chatgpt|gpt/.test(s)) return 'openai';
    if (/groq/.test(s)) return 'groq';
    if (/mistral/.test(s)) return 'mistral';
    if (/cerebras/.test(s)) return 'cerebras';
    if (/deepseek/.test(s)) return 'deepseek';
    if (/kimi|moonshot/.test(s)) return 'kimi';
    if (/coverr/.test(s)) return 'coverr';
    if (/pexels/.test(s)) return 'pexels';
    if (/horde/.test(s)) return 'horde';
    if (/^AIza|^AQ\./.test(key)) return 'gemini';
    if (/^gsk_/.test(key)) return 'groq';
    if (/^sk-ant/.test(key)) return 'anthropic';
    if (/^sk-or-/.test(key)) return 'openrouter';
    if (/^csk-/.test(key)) return 'cerebras';
    if (/^sk-/.test(key)) return 'openai';
    return 'unknown';
  };
  const looksKey = v => typeof v === 'string' && /^[A-Za-z0-9_\-\.]{16,300}$/.test(v.trim());
  function parseRows(rows) {
    rows = rows.filter(r => Array.isArray(r) && r.some(c => String(c ?? '').trim()));
    if (!rows.length) return [];
    const head = rows[0].map(c => String(c ?? '').trim().toLowerCase());
    let ik = head.findIndex(h => /^(api[ _-]?)?key$|مفتاح/.test(h));
    let il = head.findIndex(h => /label|name|اسم|account|email/.test(h));
    let is = head.findIndex(h => /service|provider|خدمة|موقع|platform/.test(h));
    let body = rows;
    if (ik >= 0) body = rows.slice(1); else { ik = rows[0].findIndex(looksKey); if (ik < 0) ik = 0; il = -1; is = -1; }
    const out = [];
    for (const r of body) {
      const key = String(r[ik] ?? '').trim();
      if (!looksKey(key)) continue;
      const label = il >= 0 ? String(r[il] ?? '').trim().slice(0, 40) : '';
      const svcText = is >= 0 ? String(r[is] ?? '') : (il >= 0 ? '' : String(r[1] ?? '') + ' ' + String(r[2] ?? ''));
      out.push({ key, label, service: detect(key, (svcText || label).slice(0, 60)) });
    }
    return out;
  }

  async function derive(p, salt) {
    const base = await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  // Keys are only ever written to storage ENCRYPTED. Without a passphrase they live in memory only (gone on reload).
  async function persist() {
    if (!cache.length || !pass) { localStorage.removeItem(LS); return; }
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await derive(pass, salt), enc.encode(JSON.stringify(cache))));
    localStorage.setItem(LS, JSON.stringify({ v: 3, enc: true, salt: b64(salt), iv: b64(iv), ct: b64(ct) }));
  }
  const stored = () => { try { return JSON.parse(localStorage.getItem(LS)); } catch { return null; } };
  const isLocked = () => { const s = stored(); return !!(s && s.enc && !pass); };
  async function init() { // plain storage loads immediately; encrypted waits for unlock
    const s = stored(); if (!s) return 'empty';
    if (s.enc) return 'locked';
    localStorage.removeItem(LS); return 'empty'; // legacy plain-text store: discard
  }
  async function unlock(p) {
    const s = stored(); if (!s || !s.enc) return true;
    try {
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) }, await derive(p, unb64(s.salt)), unb64(s.ct));
      cache = JSON.parse(dec.decode(pt)); pass = p; return true;
    } catch { return false; }
  }
  async function setPassphrase(p) { pass = p || null; await persist(); }
  const isSaved = () => !!(pass && cache.length && stored() && stored().enc);
  const hasPass = () => !!pass || !!(stored() && stored().enc);

  async function importFile(file) {
    if (file.size > MAX_FILE) throw new Error('الملف كبير زيادة (أقصى 2MB)');
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) throw new Error('نوع الملف غير مدعوم');
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', cellFormula: false, cellHTML: false, cellStyles: false, sheetRows: 500, bookVBA: false });
    let all = [];
    for (const n of wb.SheetNames.slice(0, 5)) all = all.concat(parseRows(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: false })));
    return merge(all);
  }
  async function merge(list) {
    const seen = new Set(cache.map(k => k.key));
    for (const k of list) if (!seen.has(k.key) && cache.length < MAX_KEYS) { seen.add(k.key); cache.push(k); }
    await persist(); return cache.length;
  }
  async function addOne(service, key, label) {
    key = String(key || '').trim(); if (!SERVICES.includes(service) || !looksKey(key)) throw new Error('المفتاح شكله مش صح');
    return merge([{ key, label: label || '', service }]);
  }
  async function forget() { cache = []; pass = null; localStorage.removeItem(LS); localStorage.removeItem('aivt.keys.v1'); localStorage.removeItem('aivt.keys.v2'); }
  const lockNow = () => { cache = []; pass = null; };
  const load = () => cache;
  const byService = s => cache.filter(k => k.service === s);
  const idOf = v => { const x = cache.find(c => c.key === v); if (!x) return ''; return x.service + '#' + (cache.filter(c => c.service === x.service).indexOf(x) + 1); };
  const list = () => cache.map(c => ({ service: c.service, pos: cache.filter(z => z.service === c.service).indexOf(c) + 1, id: c.service + '#' + (cache.filter(z => z.service === c.service).indexOf(c) + 1) }));
  const summary = () => { const c = {}; cache.forEach(k => c[k.service] = (c[k.service] || 0) + 1); return c; };
  const scrub = t => { let s = String(t); for (const k of cache) s = s.split(k.key).join('[key]'); return s.replace(/(AIza|AQ\.|sk-[a-z]*-?|gsk_|csk-)[A-Za-z0-9_\-\.]{12,}/g, '[key]'); };
  return { isSaved, idOf, list, importFile, addOne, load, forget, byService, summary, scrub, init, unlock, lockNow, isLocked, setPassphrase, hasPass, SERVICES };
})();
