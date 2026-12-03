const $ = id => document.getElementById(id);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } kids.forEach(c => e.append(c)); return e; };
const STEP_AR = { script: 'كتابة السكريبت', images: 'توليد الصور', voice: 'توليد الصوت', video: 'تركيب الفيديو (سيب الشاشة مفتوحة)', thumb: 'الصورة المصغرة' };
const SVC_AR = { gemini: 'Gemini', anthropic: 'Claude', openai: 'OpenAI', openrouter: 'OpenRouter', opencode: 'OpenCode', groq: 'Groq', mistral: 'Mistral', cerebras: 'Cerebras', deepseek: 'DeepSeek', kimi: 'Kimi', pexels: 'Pexels', coverr: 'Coverr', coverr: 'Coverr', horde: 'AI Horde', unknown: 'غير معروف' };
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

function keyStatus() {
  const tot = Object.values(Keys.summary()).reduce((x, y) => x + y, 0), st = $('keystatus'); st.className = 'status';
  if (Keys.isLocked()) { st.textContent = '🔒 المفاتيح مقفولة. اكتب كلمة السر وافتح.'; st.classList.add('warn'); }
  else if (!tot) { st.textContent = 'مفيش مفاتيح لسه. ارفع ملف الإكسل.'; }
  else if (Keys.isSaved()) { st.textContent = '✓ ' + tot + ' مفتاح اتحفظوا ومتشفرين على موبايلك'; st.classList.add('ok'); }
  else { st.textContent = '⚠ ' + tot + ' مفتاح في الذاكرة بس، هيتمسحوا لو قفلت الصفحة. اكتب كلمة سر واضغط "حفظ وتشفير".'; st.classList.add('warn'); }
  $('btn-save').disabled = !tot || Keys.isLocked();
}
function refreshKeys() {
  keyStatus();
  const s = Keys.summary(), tot = Object.values(s).reduce((a, b) => a + b, 0), locked = Keys.isLocked();
  const chips = $('keychips'); chips.replaceChildren();
  if (locked) chips.append(h('span', { class: 'chip off' }, '🔒 مقفولة'));
  else if (!tot) chips.append(h('span', { class: 'chip off' }, 'مفيش مفاتيح لسه'));
  for (const [k, v] of Object.entries(s)) chips.append(h('span', { class: 'chip on' }, `${SVC_AR[k] || k} ${v}`));
  $('lockbox').hidden = !locked; $('keyactions').hidden = locked;
  $('btn-make').disabled = !s.gemini || busy; $('btn-test').disabled = !tot; $('btn-forget').disabled = !tot;
  $('btn-batch').disabled = !s.gemini || busy; renderUsage();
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
$('storepass').addEventListener('input', () => { const n = $('storepass').value.length; $('passhint').textContent = n === 0 ? '' : n < 8 ? 'كلمة السر قصيرة، فاضل ' + (8 - n) + ' حروف على الأقل.' : 'كلمة السر كويسة ✓'; $('passhint').className = 'hint ' + (n >= 8 ? 'okc' : n ? 'errc' : ''); });
$('btn-save').onclick = async () => {
  const p = $('storepass').value;
  if (p.length < 8) { $('passhint').textContent = 'كلمة السر لازم 8 حروف على الأقل.'; $('passhint').className = 'hint errc'; return; }
  const b = $('btn-save'), bl = b.querySelector('.bl'); b.disabled = true; bl.textContent = 'بيتشفر...';
  try { await Keys.setPassphrase(p); $('storepass').value = ''; $('passhint').textContent = 'اتحفظت ✓ هتحتاج الكلمة دي كل ما تفتح الأداة.'; $('passhint').className = 'hint okc'; } catch { $('passhint').textContent = 'حصلت مشكلة في الحفظ.'; $('passhint').className = 'hint errc'; }
  bl.textContent = 'حفظ وتشفير المفاتيح'; refreshKeys();
};
$('xlsx').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const p = $('storepass').value;
    const n = await Keys.importFile(f); if (!n) alert('ماقدرتش ألاقي مفاتيح في الملف'); else { $('passhint').textContent = 'اتقرا ' + n + ' مفتاح. ' + (p ? '' : 'اكتب كلمة سر واضغط حفظ وتشفير عشان يتحفظوا.'); $('passhint').className = 'hint okc'; }
    if (p && p.length >= 8) { await Keys.setPassphrase(p); $('storepass').value = ''; $('passhint').textContent = 'اتقرا ' + n + ' مفتاح واتحفظوا مشفرين ✓'; }
    else if (p) { $('passhint').textContent = 'اتقرا ' + n + ' مفتاح، بس كلمة السر قصيرة (8 حروف على الأقل) فمتحفظوش. هم في الذاكرة بس.'; $('passhint').className = 'hint errc'; }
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

const curOpt = topic => ({ topic, lang: $('lang').value, n: +$('nscenes').value, style: $('style').value, tone: $('tone').value, voice: $('voice').value, hook: $('hook').checked, toon: $('mode').value === 'toon', tags: +$('tags').value, titleStyle: $('titlestyle').value, emoji: $('emoji').value === '1', descLen: $('desclen').value, cta: $('cta').value === '1' });
function applyCfg() {
  Render.configure({ aspect: $('aspect').value, subOn: $('sub-on').value === '1', subSize: +$('sub-size').value, subColor: $('sub-color').value, subPos: +$('sub-pos').value, subBg: $('sub-bg').value, xf: +$('xf').value, motion: +$('motion').value, intro: $('intro').value.trim(), outro: $('outro').value.trim(), wm: $('wm').value.trim(), wmPos: $('wmpos').value, rate: +$('v-rate').value });
  Api.cfg.aspect = $('aspect').value; Api.cfg.tone = $('v-tone').value; Api.cfg.imgsrc = $('imgsrc').value;
}
async function produce(topic, keep) {
  applyCfg(); const opt = curOpt(topic);
  $('s-prog').hidden = false; if (!keep) { $('s-script').hidden = true; $('s-out').hidden = true; } $('steps').replaceChildren(); bar(0);
  await audioCtx().resume();
  step('script', 'on');
  const sc = await retry(() => Api.script(opt), 'السكريبت'); step('script', 'done'); bar(0.1);
  project = { opt, title: sc.title || topic.slice(0, 80), description: sc.description, hashtags: sc.hashtags, scenes: sc.scenes.slice(0, opt.n).map(s => ({ text: s.narration, prompt: s.image_prompt, query: s.search_query, toon: s.toon })) };
  Draft.save(); renderScenes(); await generateAssets(); await assemble(keep);
}
async function retry(fn, what) { try { return await fn(); } catch (e) { log(what + ' فشل، بحاول مرة تانية: ' + e.message.slice(0, 80)); await new Promise(r => setTimeout(r, 4000)); return fn(); } }
async function make() {
  const topic = $('topic').value.trim(); if (!topic) return alert('اكتب الموضوع الأول');
  if ($('useoai').checked && !confirm('ده هيخصم من رصيد OpenAI لو الصور المجانية فشلت (حوالي ٢-٥ سنت للصورة). متأكد؟')) return;
  $('log').textContent = ''; busy = true; refreshKeys(); Api.allowOpenAI = $('useoai').checked;
  try { await produce(topic, false); } catch (e) { log('خطأ: ' + e.message); } finally { busy = false; refreshKeys(); }
}
let stopBatch = false;
async function makeBatch() {
  const topics = $('batch-topics').value.split('\n').map(t => t.trim()).filter(Boolean).slice(0, 7); if (!topics.length) return alert('اكتب مواضيع الأول');
  if ($('useoai').checked && !confirm('الدفعة ممكن تخصم من رصيد OpenAI لو الصور المجانية فشلت. متأكد؟')) return;
  $('log').textContent = ''; busy = true; stopBatch = false; refreshKeys(); Api.allowOpenAI = $('useoai').checked; $('btn-batch-stop').hidden = false; $('s-batch').hidden = false;
  let okN = 0;
  for (let i = 0; i < topics.length && !stopBatch; i++) {
    log(`--- فيديو ${i + 1} من ${topics.length}: ${topics[i].slice(0, 40)}`);
    try { await produce(topics[i], true); okN++; } catch (e) { log('الفيديو ' + (i + 1) + ' فشل: ' + e.message.slice(0, 120)); }
  }
  log(`خلصت الدفعة: ${okN} من ${topics.length}`); $('btn-batch-stop').hidden = true; busy = false; refreshKeys();
}
$('btn-batch').onclick = makeBatch; $('btn-batch-stop').onclick = () => { stopBatch = true; };
$('btn-ideas').onclick = async () => {
  const b = $('btn-ideas'); b.disabled = true;
  try { const t = await Api.ideas($('topic').value || $('tone').value, $('lang').value); if (t.length) $('batch-topics').value = t.join('\n'); else alert('ماجبتش أفكار'); } catch (e) { alert('فشل: ' + e.message.slice(0, 100)); }
  b.disabled = false;
};

async function loadSceneImage(s, i) {
  s.vid = null;
  if (s.toon) { applyCfg(); s.img = Render.fallbackCard(i); s.thumbSrc = Render.toonShot(s.toon, s.text, project.opt.lang !== 'en', 1.6, true).toDataURL('image/jpeg', 0.7); s.source = 'كرتون'; s.credit = ''; s.failed = false; s.dirtyImg = false; return updateScene(i); }
  if ($('useclip').checked && Keys.byService('coverr').length && s.query) {
    try {
      const c = await Api.clip(s.query, i);
      const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(c.blob);
      await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('video decode')); setTimeout(() => rej(new Error('video timeout')), 20000); });
      v.currentTime = 0.1; await new Promise(r => { v.onseeked = r; setTimeout(r, 1500); });
      const cv = document.createElement('canvas'); cv.width = Render.W; cv.height = Render.H; const g = cv.getContext('2d'), sc = Math.max(Render.W / v.videoWidth, Render.H / v.videoHeight), w = v.videoWidth * sc, hh = v.videoHeight * sc;
      g.drawImage(v, (Render.W - w) / 2, (Render.H - hh) / 2, w, hh);
      s.vid = v; s.img = cv; s.thumbSrc = cv.toDataURL('image/jpeg', 0.7); s.source = 'Coverr فيديو'; s.credit = c.credit; s.failed = false; s.dirtyImg = false; return updateScene(i);
    } catch (e) { s.vid = null; log('فيديو ' + (i + 1) + ' مش متاح (' + Keys.scrub(e.message).slice(0, 60) + ')، هستخدم صورة بحركة'); }
  }
  try { const r = await Api.image({ prompt: s.prompt, query: s.query }, project.opt.style, i); s.img = await Render.loadImg(r.mime, r.b64); s.thumbSrc = `data:${r.mime};base64,${r.b64}`; s.source = r.source; s.credit = r.credit || ''; }
  catch (e) { s.img = Render.fallbackCard(i); s.thumbSrc = ''; s.source = 'خلفية'; s.failed = true; log('صورة ' + (i + 1) + ' فشلت، استخدمت خلفية بسيطة (زر إعادة المحاولة يجرب تاني)'); return updateScene(i); }
  s.failed = false; s.dirtyImg = false; updateScene(i);
}
async function generateAssets() {
  const { opt, scenes } = project;
  step('images', 'on'); let n = 0, bad = 0;
  await mapLimit(scenes, 2, async (s, i) => { if (!s.img || s.dirtyImg || s.failed) { await loadSceneImage(s, i); if (s.source === 'خلفية') bad++; } bar(0.1 + 0.4 * (++n / scenes.length)); });
  step('images', bad === scenes.length ? 'fail' : 'done');
  step('voice', 'on'); n = 0; let badV = 0;
  await mapLimit(scenes, 2, async (s, i) => {
    if (!s.audio || s.dirtyText) {
      try { s.audio = await Render.decodeVoice(audioCtx(), await retry(() => Api.tts(s.text, opt.voice, opt.lang), 'صوت ' + (i + 1))); }
      catch (e) { badV++; s.audio = null; log('صوت ' + (i + 1) + ' فشل: ' + e.message); }
      s.dirtyText = false;
    }
    bar(0.5 + 0.25 * (++n / scenes.length));
  });
  step('voice', badV === scenes.length ? 'fail' : 'done');
  if (badV) log('تنبيه: ' + badV + ' مشهد من غير صوت.');
}

const fname = t => (String(t).replace(/[\\/:*?"<>|\u0000-\u001f\u200e\u200f]/g, '').replace(/\s+/g, '_').replace(/^[._]+|[._]+$/g, '').slice(0, 80)) || 'video';
const fmt = t => { const ms = Math.round(t * 1000), p = (n, l = 2) => String(n).padStart(l, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
async function assemble(keep) {
  applyCfg(); const { opt, scenes } = project, rtl = opt.lang !== 'en';
  step('video', 'on');
  const rate = +$('v-rate').value || 1, gap = +$('gap').value, mind = +$('mindur').value, outro = $('outro').value.trim();
  const sc = scenes.map(s => ({ text: s.text, img: s.img, vid: s.vid, audio: s.audio, dur: Math.max(mind, s.audio ? s.audio.duration / rate + gap : Math.max(2.5, s.text.split(/\s+/).length / 2.6)) }));
  if (outro && sc.length) sc[sc.length - 1].dur += 2.6;
  const out = await Render.build(sc, audioCtx(), rtl, p => bar(0.75 + 0.2 * p), { mood: $('music').value, vol: +$('musicvol').value / 100 });
  step('video', 'done'); step('thumb', 'on');
  const th = scenes[0].toon ? Render.toonShot(scenes[0].toon, '', rtl, 1.6, false) : Render.thumbnail(scenes[0].img, project.title, rtl);
  if (outUrl && !keep) URL.revokeObjectURL(outUrl);
  outUrl = URL.createObjectURL(out.blob);
  $('player').src = outUrl; const dl = $('dl-video'); dl.href = outUrl; dl.download = fname(project.title) + '.' + out.ext; dl.textContent = 'تحميل الفيديو (' + out.ext.toUpperCase() + ')';
  $('thumb').src = th.toDataURL('image/png'); $('dl-thumb').href = $('thumb').src; $('dl-thumb').download = fname(project.title) + '_thumbnail.png'; $('dl-srt').download = fname(project.title) + '.srt';
  let t = 0.3, srt = ''; sc.forEach((s, i) => { srt += `${i + 1}\n${fmt(t)} --> ${fmt(t + s.dur - 0.1)}\n${s.text}\n\n`; t += s.dur; });
  $('dl-srt').href = URL.createObjectURL(new Blob([srt], { type: 'text/plain' }));
  $('o-title').value = project.title; const credits = scenes.map(s => s.credit).filter(Boolean); $('o-desc').value = project.description + (credits.length ? '\n\nCredits:\n' + [...new Set(credits)].join('\n') : ''); $('o-tags').value = project.hashtags.join(' ');
  const credits2 = [...new Set(scenes.map(s => s.credit).filter(Boolean))];
  const fullDesc = $('o-desc').value;
  Hist.add({ topic: project.opt.topic, title: project.title, description: fullDesc, hashtags: project.hashtags.join(' ') });
  Draft.clear();
  if (keep) addBatchCard({ url: outUrl, ext: out.ext, thumb: $('thumb').src, srt: $('dl-srt').href, title: project.title, desc: fullDesc, tags: project.hashtags.join(' ') });
  else $('s-out').hidden = false;
  step('thumb', 'done'); bar(1);
  if (out.ext !== 'mp4') log('ملاحظة: متصفحك طلع WebM مش MP4. يوتيوب وفيسبوك بيقبلوه.');
  if (!keep) $('s-out').scrollIntoView({ behavior: 'smooth' });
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
    up.addEventListener('change', async () => { const f = up.files[0]; if (!f) return; try { s.vid = null; s.toon = null; s.img = await Render.fileToImg(f); s.thumbSrc = s.img.src; s.source = 'من موبايلك'; s.credit = ''; updateScene(i); } catch { alert('الصورة مش مقبولة'); } up.value = ''; });
    const upv = h('input', { type: 'file', accept: 'video/mp4,video/webm,video/quicktime' });
    upv.addEventListener('change', async () => {
      const f = upv.files[0]; upv.value = ''; if (!f) return;
      if (!/^video\/(mp4|webm|quicktime)$/.test(f.type)) return alert('الملف لازم يكون mp4 أو webm أو mov');
      if (f.size > 60 * 1024 * 1024) return alert('الفيديو أكبر من 60 ميجا. قصّه أو صغّره الأول.');
      try {
        applyCfg();
        const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(f);
        await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('decode')); setTimeout(() => rej(new Error('timeout')), 20000); });
        v.currentTime = 0.1; await new Promise(r => { v.onseeked = r; setTimeout(r, 1500); });
        const cv = document.createElement('canvas'); cv.width = Render.W; cv.height = Render.H; const g = cv.getContext('2d'), k = Math.max(Render.W / v.videoWidth, Render.H / v.videoHeight), w = v.videoWidth * k, hh = v.videoHeight * k;
        g.drawImage(v, (Render.W - w) / 2, (Render.H - hh) / 2, w, hh);
        s.vid = v; s.toon = null; s.img = cv; s.thumbSrc = cv.toDataURL('image/jpeg', 0.7); s.source = 'فيديو من موبايلك'; s.credit = ''; s.failed = false; s.dirtyImg = false; updateScene(i);
      } catch { alert('مقدرتش أفتح الفيديو ده. جرّب mp4 (H.264).'); }
    });
    box.append(h('div', { class: 'scene', 'data-i': i }, h('div', { class: 'pic' }, img, src), h('div', { class: 'col' }, ta, h('div', { class: 'btns' }, regen, h('label', {}, 'رفع صورة', up), h('label', {}, 'رفع فيديو', upv)))));
  });
}
function updateScene(i) {
  const d = document.querySelector('.scene[data-i="' + i + '"]'); if (!d) return; const s = project.scenes[i];
  if (s.thumbSrc) d.querySelector('img').src = s.thumbSrc; else d.querySelector('img').removeAttribute('src');
  d.querySelector('.src').textContent = s.source || '';
}

$('btn-make').onclick = make;
$('btn-regen').textContent = 'أعد التركيب (وبجرب تاني اللي فشل)';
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

// ---- batch result cards ----
function addBatchCard(r) {
  const mk = (txt, val, rows) => { const t = h('textarea', { rows: String(rows || 2) }); t.value = val; const b = h('button', { type: 'button', class: 'secondary' }, 'نسخ ' + txt); b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(t.value); b.textContent = 'اتنسخ'; setTimeout(() => { b.textContent = 'نسخ ' + txt; }, 1200); } catch { } }); return [t, b]; };
  const v = h('video', { controls: '', playsinline: '' }); v.src = r.url;
  const dl = (href, name, txt) => { const a = h('a', { class: 'btn secondary', download: name }, txt); a.href = href; return a; };
  const card = h('div', { class: 'bcard' }, h('h3', {}, r.title), v,
    h('div', { class: 'row' }, dl(r.url, fname(r.title) + '.' + r.ext, 'الفيديو'), dl(r.thumb, fname(r.title) + '_thumbnail.png', 'الصورة'), dl(r.srt, fname(r.title) + '.srt', 'الترجمة')),
    ...mk('الوصف', r.desc, 3), ...mk('الهاشتاجات', r.tags, 1));
  $('batch-out').append(card);
}

// ---- history (non-secret: titles and text only) ----
const Hist = (() => {
  const LS = 'aivt_hist';
  const get = () => { try { const v = JSON.parse(localStorage.getItem(LS) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  const put = l => { try { localStorage.setItem(LS, JSON.stringify(l.slice(0, 100))); } catch { } };
  function render() {
    const box = $('hist-list'); box.replaceChildren(); const l = get();
    if (!l.length) box.append(h('p', { class: 'hint' }, 'مفيش فيديوهات لسه.'));
    for (const e of l) {
      const d = h('details', { class: 'more' }, h('summary', {}, new Date(e.ts).toLocaleDateString('ar-EG') + ' · ' + String(e.title).slice(0, 60)));
      const t = h('textarea', { rows: '5' }); t.value = String(e.title) + '\n\n' + String(e.description) + '\n\n' + String(e.hashtags);
      const b = h('button', { type: 'button', class: 'secondary' }, 'نسخ'); b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(t.value); b.textContent = 'اتنسخ'; setTimeout(() => { b.textContent = 'نسخ'; }, 1200); } catch { } });
      d.append(t, b); box.append(d);
    }
  }
  const add = e => { const l = get(); l.unshift({ ts: Date.now(), topic: String(e.topic).slice(0, 200), title: String(e.title).slice(0, 120), description: String(e.description).slice(0, 2000), hashtags: String(e.hashtags).slice(0, 300) }); put(l); render(); };
  $('btn-hist-clear').onclick = () => { if (confirm('تمسح السجل؟')) { localStorage.removeItem(LS); render(); } };
  render(); return { add };
})();

// ---- draft / resume (text only, no keys, no media) ----
const Draft = (() => {
  const LS = 'aivt_draft';
  function save() { if (!project) return; try { localStorage.setItem(LS, JSON.stringify({ ts: Date.now(), opt: project.opt, title: project.title, description: project.description, hashtags: project.hashtags, scenes: project.scenes.map(s => ({ text: s.text, prompt: s.prompt, query: s.query, toon: s.toon })) })); } catch { } }
  const clear = () => localStorage.removeItem(LS);
  const get = () => { try { const v = JSON.parse(localStorage.getItem(LS) || 'null'); return v && Array.isArray(v.scenes) && v.scenes.length ? v : null; } catch { return null; } };
  function show() { const d = get(); $('s-draft').hidden = !d; if (d) $('draft-msg').textContent = 'في مسودة مكتوبة قبل كده: "' + String(d.title).slice(0, 60) + '". تكمّلها (الصور والصوت هيتولدوا تاني).'; }
  $('btn-draft-del').onclick = () => { clear(); show(); };
  $('btn-draft-go').onclick = async () => {
    const d = get(); if (!d || busy) return;
    const cl = s => String(s || '');
    project = { opt: { ...d.opt, voice: $('voice').value }, title: cl(d.title), description: cl(d.description), hashtags: (d.hashtags || []).map(cl), scenes: d.scenes.slice(0, 12).map(s => ({ text: cl(s.text).slice(0, 320), prompt: cl(s.prompt).slice(0, 400), query: cl(s.query).slice(0, 60), toon: s.toon ? Api.cleanToon(s.toon) : undefined })) };
    $('topic').value = cl(d.opt && d.opt.topic).slice(0, 500);
    busy = true; refreshKeys(); $('s-draft').hidden = true; $('s-prog').hidden = false; $('steps').replaceChildren(); $('log').textContent = '';
    try { await audioCtx().resume(); renderScenes(); await generateAssets(); await assemble(false); } catch (e) { log('خطأ: ' + e.message); } finally { busy = false; refreshKeys(); }
  };
  document.addEventListener('input', e => { if (e.target.closest && e.target.closest('.scene') && project) setTimeout(save, 300); });
  return { save, clear, show };
})();
Draft.show();

// ---- usage list ----
function renderUsage() {
  const box = $('usage-list'); if (!box) return; box.replaceChildren();
  const ls = Usage.lines(SVC_AR); if (!ls.length) box.append(h('p', { class: 'hint' }, 'مفيش مفاتيح محملة.'));
  for (const l of ls) box.append(h('div', { class: 'urow ' + l.st }, l.text));
}
$('btn-usage-reset').onclick = () => { Usage.reset(); renderUsage(); };
$('btn-test').addEventListener('click', () => setTimeout(renderUsage, 12000));
setInterval(renderUsage, 5000);

// ---- voice preview ----
const prevCache = {};
$('btn-voice').onclick = async () => {
  const b = $('btn-voice'), bl = b.querySelector('.bl'), v = $('voice').value, lang = $('lang').value, k = v + lang; b.disabled = true; const old = bl.textContent; bl.textContent = 'بيجهّز...';
  try {
    const text = lang === 'en' ? 'Hi there, this is how I sound in your video. What do you think?' : 'أهلا بيك، ده صوتي في الفيديو بتاعك. إيه رأيك؟';
    await audioCtx().resume();
    if (!prevCache[k]) prevCache[k] = await Render.decodeVoice(audioCtx(), await Api.tts(text, v, lang));
    const src = audioCtx().createBufferSource(); src.buffer = prevCache[k]; src.connect(audioCtx().destination); src.start();
  } catch (e) { alert('ماقدرتش أسمّع: ' + Keys.scrub(e.message).slice(0, 100)); }
  b.disabled = false; bl.textContent = old;
};

// ---- remember non-secret preferences (generic: every [data-pref] control) ----
(() => {
  const LS = 'aivt_prefs', els = [...document.querySelectorAll('[data-pref]')];
  let p = {}; try { p = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch { }
  const get = e => e.type === 'checkbox' ? e.checked : e.value;
  for (const e of els) {
    const v = p[e.id]; if (v === undefined) continue;
    if (e.type === 'checkbox') { if (typeof v === 'boolean') e.checked = v; }
    else if (typeof v === 'string' && (e.tagName !== 'SELECT' || [...e.options].some(o => o.value === v))) e.value = v.slice(0, 80);
  }
  Render.setHook($('hook').checked);
  const save = () => { const o = {}; els.forEach(e => { o[e.id] = get(e); }); Render.setHook($('hook').checked); try { localStorage.setItem(LS, JSON.stringify(o)); } catch { } };
  els.forEach(e => e.addEventListener('change', save));
  els.forEach(e => e.addEventListener('input', save));
  $('btn-reset').onclick = () => { if (!confirm('ترجّع كل الإعدادات للأصل؟ (المفاتيح مش هتتمسح)')) return; ['aivt_prefs', 'aivt_label'].forEach(k => { try { localStorage.removeItem(k); } catch { } }); location.reload(); };
})();

// ---- "؟" help icons ----
(() => {
  const H = {
    lang: 'لغة الكلام والكتابة في الفيديو.', nscenes: 'كل ما المشاهد أكتر الفيديو أطول وبياخد وقت أكتر في التصنيع.', style: 'شكل الصور اللي بتتولد. مش بيأثر على صور الستوك الحقيقية.',
    voice: 'اسم الصوت اللي هيقرا السكريبت. جرّب كذا واحد.', tone: 'نوع المحتوى بيساعد الذكاء الاصطناعي يكتب بالأسلوب المناسب.', music: 'موسيقى بتتولد جوه الموبايل وملهاش حقوق.', musicvol: 'علّيها أو وطّيها. الأحسن تبقى أوطى من الصوت.',
    hook: 'أول 3 ثواني بجملة جاذبة وخط أكبر عشان الناس ماتعملش سكرول.', useclip: 'لو عندك مفتاح Coverr بيستخدم فيديوهات حقيقية بدل صور ثابتة.', useoai: 'لو الصور المجانية فشلت بيستخدم OpenAI، وده بيخصم من رصيدك.',
    'sub-on': 'إظهار أو إخفاء الكلام المكتوب على الفيديو.', 'sub-size': 'حجم خط الترجمة. الكبير أوضح على الموبايل.', 'sub-color': 'لون كلام الترجمة.', 'sub-pos': 'مكان الترجمة على الشاشة. خليها بعيد عن أزرار المنصة اللي تحت.', 'sub-bg': 'حدود غامقة حوالين الحروف، أو مربع شفاف ورا الكلام.',
    'v-tone': 'بتقول للصوت يقرا بإحساس معين، زي هادي أو حماسي.', 'v-rate': 'سرعة الكلام. الأسرع بيناسب الشورتس.', gap: 'الوقفة الصغيرة بعد كل مشهد.', mindur: 'لو المشهد قصير، نمدّه لحد المدة دي.',
    motion: 'حركة تقريب وإبعاد بطيئة على الصور عشان ماتبقاش ثابتة.', xf: 'طريقة الانتقال من مشهد للي بعده. القطع المباشر أسرع.',
    mode: 'كرتون شرح: خلفية غامقة وشخصية ورسمة متحركة لكل مشهد (ساعة، عداد، قايمة، درع...) وعنوان بكلمة ملونة. مفيش صور ولا فيديوهات حقيقية.', aspect: '9:16 للشورتس والريلز وتيك توك، 1:1 للمربع، 16:9 ليوتيوب العادي.', imgsrc: 'تلقائي بيجرب الأحسن. ستوك بس يعني صور حقيقية. الذكاء الاصطناعي الأول بيجرب توليد الصور قبل.',
    intro: 'كلمة قصيرة بتظهر في أول ثانيتين. سيبها فاضية لو مش عايزها.', outro: 'كلمة بتظهر في آخر ثانيتين، زي "تابعني". بتزود حوالي ثانيتين على الفيديو.', wm: 'اسم قناتك بيظهر صغير على الفيديو كله.', wmpos: 'مكان العلامة المائية.',
    titlestyle: 'أسلوب كتابة العنوان المقترح.', emoji: 'إضافة إيموجي واحد في العنوان.', desclen: 'طول الوصف المقترح.', cta: 'جملة في آخر الوصف بتطلب لايك وتعليق.', tags: 'عدد الهاشتاجات اللي هتتكتب.'
  };
  for (const [id, t] of Object.entries(H)) {
    const e = $(id); if (!e) continue; const lab = e.closest('label'); if (!lab) continue;
    const b = h('button', { type: 'button', class: 'qm', 'aria-label': 'شرح' }, '؟'), tip = h('span', { class: 'tip', hidden: '' }, t);
    b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); tip.hidden = !tip.hidden; });
    lab.append(b, tip);
  }
})();
