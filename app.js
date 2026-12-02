const $ = id => document.getElementById(id);
const STEPS = ['script', 'images', 'voice', 'video', 'thumb'];
const STEP_AR = { script: 'كتابة السكريبت', images: 'توليد الصور', voice: 'توليد الصوت', video: 'تركيب الفيديو (سيب الشاشة مفتوحة)', thumb: 'الصورة المصغرة' };
let project = null, ctx = null;

function log(m) { const l = $('log'); l.textContent += Keys.scrub(m) + '\n'; l.scrollTop = l.scrollHeight; }
Api.onlog = log;
function step(name, state) {
  const box = $('steps'); let d = box.querySelector('[data-s=' + name + ']');
  if (!d) { d = document.createElement('div'); d.dataset.s = name; box.appendChild(d); }
  d.className = state; d.textContent = (state === 'done' ? '✓ ' : state === 'fail' ? '✗ ' : state === 'on' ? '… ' : '') + STEP_AR[name];
}
const bar = p => $('barfill').style.width = Math.round(p * 100) + '%';

function refreshKeys() {
  const s = Keys.summary(), tot = Object.values(s).reduce((a, b) => a + b, 0);
  $('keysummary').textContent = tot ? 'محفوظ على الموبايل: ' + tot + ' مفتاح (' + Object.entries(s).map(([k, v]) => k + ' ' + v).join('، ') + ')' : 'مفيش مفاتيح متحملة لسه';
  const has = !!(s.gemini || s.groq || s.mistral || s.cerebras || s.deepseek || s.openrouter);
  $('btn-make').disabled = !s.gemini; $('btn-test').disabled = !tot; $('btn-forget').disabled = !tot;
  if (tot && !s.gemini) $('keysummary').textContent += ' | محتاج مفتاح Gemini على الأقل للصور والصوت';
}
$('xlsx').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const k = await Keys.importFile(f); if (!k.length) alert('ماقدرتش ألاقي مفاتيح في الملف'); } catch (err) { alert('مشكلة في قراءة الملف'); }
  e.target.value = ''; refreshKeys();
});
$('btn-forget').onclick = () => { if (confirm('تمسح المفاتيح من الموبايل؟')) { Keys.forget(); refreshKeys(); } };
$('btn-test').onclick = async () => {
  const l = $('testlog'); l.hidden = false; l.textContent = 'بيختبر...\n'; $('btn-test').disabled = true;
  await Api.testAll(m => l.textContent += m + '\n'); $('btn-test').disabled = false;
};

const wait = ms => new Promise(r => setTimeout(r, ms));
async function mapLimit(items, n, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; }

async function make() {
  const topic = $('topic').value.trim(); if (!topic) return alert('اكتب الموضوع الأول');
  const opt = { topic, lang: $('lang').value, n: +$('nscenes').value, style: $('style').value, tone: $('tone').value, voice: $('voice').value };
  $('s-prog').hidden = false; $('s-script').hidden = true; $('s-out').hidden = true; $('steps').innerHTML = ''; $('log').textContent = ''; bar(0);
  $('btn-make').disabled = true; Api.allowOpenAI = $('useoai').checked;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    await ctx.resume();
    step('script', 'on');
    const sc = await Api.script(opt); step('script', 'done'); bar(0.1);
    project = { opt, title: sc.title || topic, description: sc.description || '', hashtags: sc.hashtags || [], scenes: sc.scenes.map(s => ({ text: s.narration, prompt: s.image_prompt })) };
    renderScenes();
    await generateAssets(); await assemble();
  } catch (e) { log('خطأ: ' + e.message); } finally { $('btn-make').disabled = false; }
}

async function generateAssets() {
  const { opt, scenes } = project;
  step('images', 'on'); let nImg = 0, failedImg = 0;
  await mapLimit(scenes, 2, async (s, i) => {
    if (s.img && !s.dirtyImg) return;
    try { const r = await Api.image(s.prompt, opt.style, i); s.img = await Render.loadImg(r.mime, r.b64); s.thumbSrc = `data:${r.mime};base64,${r.b64}`; }
    catch (e) { failedImg++; s.img = Render.fallbackCard(i); log('صورة ' + (i + 1) + ' فشلت، استخدمت خلفية بسيطة'); }
    bar(0.1 + 0.4 * (++nImg / scenes.length)); updateThumbs();
  });
  step('images', failedImg === scenes.length ? 'fail' : 'done');
  step('voice', 'on'); let nV = 0, failedV = 0;
  await mapLimit(scenes, 2, async (s, i) => {
    if (s.audio && !s.dirtyText) return;
    try { const r = await Api.tts(s.text, opt.voice, opt.lang); s.audio = Render.pcmToBuffer(ctx, r.b64, r.rate); }
    catch (e) { failedV++; s.audio = null; log('صوت ' + (i + 1) + ' فشل: ' + e.message); }
    s.dirtyText = false; bar(0.5 + 0.25 * (++nV / scenes.length));
  });
  step('voice', failedV === scenes.length ? 'fail' : 'done');
  if (failedV) log('تنبيه: ' + failedV + ' مشهد من غير صوت (الفيديو هيطلع صامت في الأجزاء دي).');
}

async function assemble() {
  const { opt, scenes } = project, rtl = opt.lang !== 'en';
  step('video', 'on');
  const sc = scenes.map(s => {
    const words = s.text.split(/\s+/).length;
    return { text: s.text, img: s.img, audio: s.audio, dur: s.audio ? s.audio.duration + 0.35 : Math.max(2.5, words / 2.6) };
  });
  const out = await Render.build(sc, ctx, rtl, p => bar(0.75 + 0.2 * p));
  step('video', 'done'); step('thumb', 'on');
  const th = Render.thumbnail(scenes[0].img, project.title, rtl);
  const url = URL.createObjectURL(out.blob);
  $('player').src = url; const dl = $('dl-video'); dl.href = url; dl.download = 'video.' + out.ext; dl.textContent = 'تحميل الفيديو (' + out.ext.toUpperCase() + ')';
  $('thumb').src = th.toDataURL('image/png'); $('dl-thumb').href = $('thumb').src;
  $('o-title').value = project.title; $('o-desc').value = project.description; $('o-tags').value = (project.hashtags || []).join(' ');
  $('s-out').hidden = false; step('thumb', 'done'); bar(1);
  if (out.ext !== 'mp4') log('ملاحظة: متصفحك طلع WebM مش MP4. يوتيوب وفيسبوك بيقبلوه، ولو عايز MP4 جرب Chrome حديث.');
  $('s-out').scrollIntoView({ behavior: 'smooth' });
}

function renderScenes() {
  const box = $('scenes'); box.innerHTML = ''; $('s-script').hidden = false;
  project.scenes.forEach((s, i) => {
    const d = document.createElement('div'); d.className = 'scene';
    d.innerHTML = '<img alt=""><label>مشهد ' + (i + 1) + '<textarea></textarea></label>';
    const ta = d.querySelector('textarea'); ta.value = s.text;
    ta.oninput = () => { s.text = ta.value; s.dirtyText = true; };
    box.appendChild(d);
  });
}
function updateThumbs() { document.querySelectorAll('.scene img').forEach((im, i) => { const s = project.scenes[i]; if (s && s.thumbSrc) im.src = s.thumbSrc; }); }

$('btn-make').onclick = make;
$('btn-regen').onclick = async () => {
  if (!project) return; $('btn-regen').disabled = true; $('s-prog').hidden = false; $('steps').innerHTML = '';
  try { ctx = ctx || new AudioContext(); await generateAssets(); await assemble(); } catch (e) { log('خطأ: ' + e.message); } finally { $('btn-regen').disabled = false; }
};
document.querySelectorAll('.copy').forEach(b => b.onclick = () => { const el = $(b.dataset.for); navigator.clipboard.writeText(el.value); b.textContent = 'اتنسخ'; setTimeout(() => b.textContent = 'نسخ', 1200); });
refreshKeys();
