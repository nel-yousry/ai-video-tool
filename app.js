const $ = id => document.getElementById(id);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } kids.forEach(c => e.append(c)); return e; };
const STEP_AR = { script: 'كتابة السكريبت', images: 'توليد الصور', voice: 'توليد الصوت', video: 'تركيب الفيديو (سيب الشاشة مفتوحة)', thumb: 'الصورة المصغرة' };
const SVC_AR = { gemini: 'Gemini', anthropic: 'Claude', openai: 'OpenAI', openrouter: 'OpenRouter', opencode: 'OpenCode', groq: 'Groq', mistral: 'Mistral', cerebras: 'Cerebras', deepseek: 'DeepSeek', kimi: 'Kimi', pexels: 'Pexels', horde: 'AI Horde', unknown: 'غير معروف' };
let project = null, ctx = null, outUrl = null, busy = false, hiddenAt = 0;

function log(m) { const l = $('log'); l.textContent += Keys.scrub(m) + '\n'; l.scrollTop = l.scrollHeight; }
Api.onlog = log;
function step(name, state) {
  const box = $('steps'); let d = box.querySelector('[data-s=' + name + ']');
  if (!d) { d = document.createElement('div'); d.dataset.s = name; box.appendChild(d); }
  d.className = state; d.textContent = (state === 'done' ? '✓ ' : state === 'fail' ? '✗ ' : state === 'on' ? '… ' : '') + STEP_AR[name];
}
const bar = p => { $('barfill').style.width = Math.round(p * 100) + '%'; };
const audioCtx = () => { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); return ctx; };

function refreshKeys() {
  const s = Keys.summary(), tot = Object.values(s).reduce((a, b) => a + b, 0), locked = Keys.isLocked();
  const chips = $('keychips'); chips.replaceChildren();
  if (locked) chips.append(h('span', { class: 'chip off' }, '🔒 مقفولة'));
  else if (!tot) chips.append(h('span', { class: 'chip off' }, 'مفيش مفاتيح لسه'));
  for (const [k, v] of Object.entries(s)) chips.append(h('span', { class: 'chip on' }, `${SVC_AR[k] || k} ${v}`));
  $('lockbox').hidden = !locked; $('keyactions').hidden = locked;
  $('btn-make').disabled = !s.gemini || busy; $('btn-test').disabled = !tot; $('btn-forget').disabled = !tot;
  if (tot && !s.gemini) chips.append(h('span', { class: 'chip off' }, 'محتاج مفتاح Gemini للصوت والسكريبت'));
}
async function startup() {
  const st = await Keys.init(); refreshKeys();
  if (st === 'locked') $('unlockpass').focus();
}
let fails = 0;
$('btn-unlock').onclick = async () => {
  const btn = $('btn-unlock'); btn.disabled = true;
  if (fails) await new Promise(r => setTimeout(r, Math.min(30000, 1000 * 2 ** fails))); // slow down guessing
  const ok = await Keys.unlock($('unlockpass').value); $('unlockpass').value = '';
  fails = ok ? 0 : fails + 1; btn.disabled = false;
  $('lockmsg').textContent = ok ? '' : 'كلمة السر غلط'; refreshKeys();
};
$('xlsx').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const p = $('storepass').value;
    if (p && p.length < 8) { e.target.value = ''; return alert('كلمة السر لازم 8 حروف على الأقل'); }
    const n = await Keys.importFile(f); if (!n) alert('ماقدرتش ألاقي مفاتيح في الملف');
    if (p) { await Keys.setPassphrase(p); $('storepass').value = ''; }
  } catch (err) { alert('مشكلة في قراءة الملف: ' + (err.message || '')); }
  e.target.value = ''; refreshKeys();
});
$('btn-add').onclick = async () => { try { await Keys.addOne($('addsvc').value, $('addkey').value); $('addkey').value = ''; refreshKeys(); } catch (e) { alert(e.message); } };
$('btn-setpass').onclick = async () => { const p = $('newpass').value; if (p.length < 8) return alert('كلمة السر قصيرة (8 حروف على الأقل)'); await Keys.setPassphrase(p); $('newpass').value = ''; alert('المفاتيح اتقفلت بكلمة سر'); };
$('btn-nopass').onclick = async () => { await Keys.setPassphrase(null); alert('اتلغى الحفظ: المفاتيح في الذاكرة بس لحد ما تقفل الصفحة'); };
$('btn-forget').onclick = async () => { if (confirm('تمسح المفاتيح من الموبايل؟')) { await Keys.forget(); refreshKeys(); } };
$('btn-wipe').onclick = async () => { if (confirm('تمسح كل البيانات (مفاتيح وتاريخ)؟')) { await Keys.forget(); localStorage.clear(); sessionStorage.clear(); location.reload(); } };
$('btn-test').onclick = async () => {
  const l = $('testlog'); l.hidden = false; l.textContent = 'بيختبر...\n'; $('btn-test').disabled = true;
  await Api.testAll(m => { l.textContent += m + '\n'; }); $('btn-test').disabled = false;
};
// Auto-lock: if a passphrase is set and the page stays in the background for 10 minutes, drop keys from memory.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 600000 && Keys.hasPass()) { Keys.lockNow(); location.reload(); }
});

async function mapLimit(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } })); }

async function make() {
  const topic = $('topic').value.trim(); if (!topic) return alert('اكتب الموضوع الأول');
  if ($('useoai').checked && !confirm('ده هيخصم من رصيد OpenAI لو الصور المجانية فشلت (حوالي ٢-٥ سنت للصورة). متأكد؟')) return;
  const opt = { topic, lang: $('lang').value, n: +$('nscenes').value, style: $('style').value, tone: $('tone').value, voice: $('voice').value };
  $('s-prog').hidden = false; $('s-script').hidden = true; $('s-out').hidden = true; $('steps').replaceChildren(); $('log').textContent = ''; bar(0);
  busy = true; refreshKeys(); Api.allowOpenAI = $('useoai').checked;
  try {
    await audioCtx().resume();
    step('script', 'on');
    const sc = await Api.script(opt); step('script', 'done'); bar(0.1);
    project = { opt, title: sc.title || topic.slice(0, 80), description: sc.description, hashtags: sc.hashtags, scenes: sc.scenes.slice(0, opt.n).map(s => ({ text: s.narration, prompt: s.image_prompt, query: s.search_query })) };
    renderScenes(); await generateAssets(); await assemble();
  } catch (e) { log('خطأ: ' + e.message); } finally { busy = false; refreshKeys(); }
}

async function loadSceneImage(s, i) {
  try { const r = await Api.image({ prompt: s.prompt, query: s.query }, project.opt.style, i); s.img = await Render.loadImg(r.mime, r.b64); s.thumbSrc = `data:${r.mime};base64,${r.b64}`; s.source = r.source; s.credit = r.credit || ''; }
  catch (e) { s.img = Render.fallbackCard(i); s.thumbSrc = ''; s.source = 'خلفية'; log('صورة ' + (i + 1) + ' فشلت، استخدمت خلفية بسيطة'); }
  s.dirtyImg = false; updateScene(i);
}
async function generateAssets() {
  const { opt, scenes } = project;
  step('images', 'on'); let n = 0, bad = 0;
  await mapLimit(scenes, 2, async (s, i) => { if (!s.img || s.dirtyImg) { await loadSceneImage(s, i); if (s.source === 'خلفية') bad++; } bar(0.1 + 0.4 * (++n / scenes.length)); });
  step('images', bad === scenes.length ? 'fail' : 'done');
  step('voice', 'on'); n = 0; let badV = 0;
  await mapLimit(scenes, 2, async (s, i) => {
    if (!s.audio || s.dirtyText) {
      try { s.audio = await Render.decodeVoice(audioCtx(), await Api.tts(s.text, opt.voice, opt.lang)); }
      catch (e) { badV++; s.audio = null; log('صوت ' + (i + 1) + ' فشل: ' + e.message); }
      s.dirtyText = false;
    }
    bar(0.5 + 0.25 * (++n / scenes.length));
  });
  step('voice', badV === scenes.length ? 'fail' : 'done');
  if (badV) log('تنبيه: ' + badV + ' مشهد من غير صوت.');
}

const fmt = t => { const ms = Math.round(t * 1000), p = (n, l = 2) => String(n).padStart(l, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
async function assemble() {
  const { opt, scenes } = project, rtl = opt.lang !== 'en';
  step('video', 'on');
  const sc = scenes.map(s => ({ text: s.text, img: s.img, audio: s.audio, dur: s.audio ? s.audio.duration + 0.35 : Math.max(2.5, s.text.split(/\s+/).length / 2.6) }));
  const out = await Render.build(sc, audioCtx(), rtl, p => bar(0.75 + 0.2 * p));
  step('video', 'done'); step('thumb', 'on');
  const th = Render.thumbnail(scenes[0].img, project.title, rtl);
  if (outUrl) URL.revokeObjectURL(outUrl);
  outUrl = URL.createObjectURL(out.blob);
  $('player').src = outUrl; const dl = $('dl-video'); dl.href = outUrl; dl.download = 'video.' + out.ext; dl.textContent = 'تحميل الفيديو (' + out.ext.toUpperCase() + ')';
  $('thumb').src = th.toDataURL('image/png'); $('dl-thumb').href = $('thumb').src;
  let t = 0.3, srt = ''; sc.forEach((s, i) => { srt += `${i + 1}\n${fmt(t)} --> ${fmt(t + s.dur - 0.1)}\n${s.text}\n\n`; t += s.dur; });
  $('dl-srt').href = URL.createObjectURL(new Blob([srt], { type: 'text/plain' }));
  $('o-title').value = project.title; const credits = scenes.map(s => s.credit).filter(Boolean); $('o-desc').value = project.description + (credits.length ? '\n\nImage credits:\n' + [...new Set(credits)].join('\n') : ''); $('o-tags').value = project.hashtags.join(' ');
  $('s-out').hidden = false; step('thumb', 'done'); bar(1);
  if (out.ext !== 'mp4') log('ملاحظة: متصفحك طلع WebM مش MP4. يوتيوب وفيسبوك بيقبلوه.');
  $('s-out').scrollIntoView({ behavior: 'smooth' });
}

function renderScenes() {
  const box = $('scenes'); box.replaceChildren(); $('s-script').hidden = false;
  project.scenes.forEach((s, i) => {
    const img = h('img', { alt: '' }), src = h('div', { class: 'src' });
    const ta = h('textarea', { maxlength: '320' }); ta.value = s.text;
    ta.addEventListener('input', () => { s.text = ta.value; s.dirtyText = true; });
    const regen = h('button', { type: 'button' }, 'صورة جديدة');
    regen.addEventListener('click', async () => { regen.disabled = true; await loadSceneImage(s, i + Math.floor(Math.random() * 50)); regen.disabled = false; });
    const up = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
    up.addEventListener('change', async () => { const f = up.files[0]; if (!f) return; try { s.img = await Render.fileToImg(f); s.thumbSrc = s.img.src; s.source = 'من موبايلك'; s.credit = ''; updateScene(i); } catch { alert('الصورة مش مقبولة'); } up.value = ''; });
    box.append(h('div', { class: 'scene', 'data-i': i }, h('div', { class: 'pic' }, img, src), h('div', { class: 'col' }, ta, h('div', { class: 'btns' }, regen, h('label', {}, 'رفع صورة', up)))));
  });
}
function updateScene(i) {
  const d = document.querySelector('.scene[data-i="' + i + '"]'); if (!d) return; const s = project.scenes[i];
  if (s.thumbSrc) d.querySelector('img').src = s.thumbSrc; else d.querySelector('img').removeAttribute('src');
  d.querySelector('.src').textContent = s.source || '';
}

$('btn-make').onclick = make;
$('btn-regen').onclick = async () => {
  if (!project || busy) return; busy = true; $('s-prog').hidden = false; $('steps').replaceChildren();
  try { await audioCtx().resume(); await generateAssets(); await assemble(); } catch (e) { log('خطأ: ' + e.message); } finally { busy = false; refreshKeys(); }
};
document.querySelectorAll('.copy').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText($(b.dataset.for).value); b.textContent = 'اتنسخ'; setTimeout(() => { b.textContent = 'نسخ'; }, 1200); } catch {} });
if ('serviceWorker' in navigator && location.protocol === 'https:') { let u = 'sw.js'; try { if (window.trustedTypes) u = trustedTypes.createPolicy('aivt-sw', { createScriptURL: s => { if (s !== 'sw.js') throw new Error('blocked'); return s; } }).createScriptURL('sw.js'); } catch (e) { } navigator.serviceWorker.register(u).catch(() => {}); }
if (window.top !== window.self) { document.body.replaceChildren(); throw new Error('framed'); } // clickjacking guard
startup();

// AI label setting (non-secret, kept locally)
(() => {
  let st = { on: true, size: 'small', pos: 'tr' };
  try { const v = JSON.parse(localStorage.getItem('aivt_label') || '{}'); if (typeof v.on === 'boolean') st.on = v.on; if (['small', 'medium', 'large'].includes(v.size)) st.size = v.size; if (['tr', 'tl', 'br', 'bl'].includes(v.pos)) st.pos = v.pos; } catch (e) { }
  const on = $('lab-on'), sz = $('lab-size'), ps = $('lab-pos'), note = $('lab-note');
  on.value = st.on ? '1' : '0'; sz.value = st.size; ps.value = st.pos;
  const apply = () => { st = { on: on.value === '1', size: sz.value, pos: ps.value }; Render.setLabel(st); note.hidden = st.on; try { localStorage.setItem('aivt_label', JSON.stringify(st)); } catch (e) { } };
  [on, sz, ps].forEach(e => e.addEventListener('change', apply)); apply();
})();
