// Provider calls. Keys go only in request headers to the provider, never into logs or URLs.
const GBASE = 'https://generativelanguage.googleapis.com/v1beta/';
const Api = (() => {
  let rot = 0, models = null; const cool = {};
  const log = (...a) => (Api.onlog || console.log)(a.join(' '));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function gfetch(path, body, method) {
    const ks = Keys.byService('gemini');
    if (!ks.length) throw new Error('مفيش مفاتيح Gemini');
    const errs = []; let fails = 0;
    for (let n = 0; n < ks.length; n++) {
      const i = (rot + n) % ks.length, k = ks[i];
      const ck = path.split(':')[0] + k.key; if (cool[k.key] === Infinity || (cool[ck] && cool[ck] > Date.now())) { errs.push('cooldown'); continue; }
      let r, txt;
      try {
        r = await fetch(GBASE + path, { method: method || 'POST', headers: { 'x-goog-api-key': k.key, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(40000) });
        txt = await r.text();
      } catch (e) { errs.push(e.name === 'TimeoutError' ? 'timeout' : 'network'); if (++fails >= 2) break; continue; }
      if (r.ok) { rot = i; try { return JSON.parse(txt); } catch { errs.push('bad json'); continue; } }
      let msg = txt; try { msg = JSON.parse(txt).error.message; } catch {}
      msg = Keys.scrub(msg).slice(0, 140);
      errs.push(r.status + ' ' + msg);
      if (r.status === 429) cool[ck] = Date.now() + 60000;
      else if (r.status === 401 || r.status === 403) cool[k.key] = Infinity;
      else if (r.status === 400 && /API key/i.test(msg)) cool[k.key] = Infinity;
      else if (r.status === 404) break;
      else if (r.status >= 500 && ++fails >= 2) break;
    }
    const e = new Error('Gemini فشل: ' + [...new Set(errs)].slice(0, 3).join(' | ')); e.errs = errs; throw e;
  }

  async function listModels() {
    if (models) return models;
    const d = await gfetch('models?pageSize=200', null, 'GET');
    models = (d.models || []).map(m => ({ id: m.name.replace('models/', ''), methods: m.supportedGenerationMethods || [] }));
    return models;
  }
  const rank = id => { let s = 0; const v = id.match(/(\d+(?:\.\d+)?)/); if (v) s += parseFloat(v[1]) * 10; if (/preview|exp/.test(id)) s -= 5; if (/latest/.test(id)) s += 1; return s; };
  const pick = (ms, inc, exc, method, prefer) => {
    const c = ms.filter(m => inc.test(m.id) && !(exc && exc.test(m.id)) && m.methods.includes(method)).map(m => m.id);
    const first = (prefer || []).filter(p => c.includes(p));
    return first.concat(c.filter(x => !first.includes(x)).sort((a, b) => rank(b) - rank(a)));
  };

  async function pickModels() {
    const ms = await listModels();
    const BAD = /image|tts|live|audio|embed|robotics|computer|omni|antigravity|research|gemma|transcribe|lyria|nano|aqa|genie|decision|argon|carbon|hydrogen|neon|customtools|pro/;
    return {
      text: pick(ms, /gemini/, BAD, 'generateContent', ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-flash-lite-latest', 'gemini-flash-latest']),
      image: pick(ms, /image|imagen/, /tts|live|lite-image/, 'generateContent', ['gemini-2.5-flash-image', 'gemini-3.1-flash-image', 'gemini-3-pro-image']).concat(pick(ms, /imagen/, null, 'predict')),
      tts: pick(ms, /tts/, /pro/, 'generateContent', ['gemini-2.5-flash-preview-tts', 'gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview']),
    };
  }

  async function tryModels(list, fn, what) {
    let last;
    for (let round = 0; round < 2; round++) {
      for (const m of list.slice(0, 8)) { try { return await fn(m); } catch (e) { last = e; log(what, m, '->', e.message.slice(0, 110)); } }
      if (!/503|timeout|UNAVAILABLE/.test(last ? last.message : '')) break;
      log('الخدمة مشغولة، بحاول تاني بعد ثواني'); await sleep(6000);
    }
    throw last || new Error('مفيش موديل متاح لـ ' + what);
  }

  async function pickOai(base, key, free) {
    const r = await fetch(base + '/models', { headers: { authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('models ' + r.status);
    const ids = ((await r.json()).data || []).map(m => m.id).filter(id => !/whisper|guard|tts|embed|orpheus|ocr|moderation|vision|image|audio|safeguard/i.test(id) && (!free || /:free$/.test(id)));
    const pref = [/gpt-oss-120b/, /llama.*(70b|3\.3)/i, /qwen/i, /mistral|large|medium|small/i, /llama/i, /.*/];
    for (const p of pref) { const f = ids.find(id => p.test(id)); if (f) return f; }
    throw new Error('no chat model');
  }
  async function oaiCompat(base, key, prompt, free) {
    const model = await pickOai(base, key, free);
    const r = await fetch(base + '/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.8 }), signal: AbortSignal.timeout(90000) });
    const t = await r.text(); if (!r.ok) throw new Error(r.status + ' ' + Keys.scrub(t).slice(0, 100));
    return JSON.parse(t).choices[0].message.content;
  }
  const FALLBACKS = [
    ['groq', 'https://api.groq.com/openai/v1'],
    ['cerebras', 'https://api.cerebras.ai/v1'],
    ['openrouter', 'https://openrouter.ai/api/v1', true],
    ['mistral', 'https://api.mistral.ai/v1'],
    ['deepseek', 'https://api.deepseek.com/v1'],
  ];

  function parseJson(t) {
    t = String(t).replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    return JSON.parse(t.slice(a, b + 1));
  }

  async function script(opt) {
    const langName = { egy: 'Egyptian Arabic colloquial (عامية مصرية)', msa: 'Modern Standard Arabic', en: 'English' }[opt.lang];
    const prompt = `You write short vertical videos for YouTube Shorts and Facebook Reels.
Topic: ${opt.topic}
Tone/type: ${opt.tone || 'engaging'}
Narration language: ${langName}. Exactly ${opt.n} scenes. Strong hook in scene 1, clear ending/CTA in last scene. Each narration is 1-2 short sentences (max 22 words), written to be spoken aloud, no emojis, no scene numbers.
Image style: ${opt.style}. Each image_prompt is in English, vivid, vertical 9:16 composition, no text or letters in the image, consistent characters/look across scenes.
Return ONLY JSON: {"title":"...","description":"...","hashtags":["#a","#b"],"scenes":[{"narration":"...","image_prompt":"..."}]}
title/description/hashtags are in the narration language (hashtags 5-8).`;
    let raw, err;
    if (Keys.byService('gemini').length) {
      try {
        const m = await pickModels();
        raw = await tryModels(m.text, async id => {
          const d = await gfetch(`models/${id}:generateContent`, { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.9 } });
          return d.candidates[0].content.parts.map(p => p.text || '').join('');
        }, 'script');
      } catch (e) { err = e; log('Gemini script failed, trying others'); }
    }
    if (!raw) {
      for (const [svc, base, free] of FALLBACKS) for (const k of Keys.byService(svc)) {
        try { raw = await oaiCompat(base, k.key, prompt, free); log('script via', svc); break; } catch (e) { log(svc, e.message); }
      }
    }
    if (!raw) throw err || new Error('مفيش مزود كتب السكريبت');
    const j = parseJson(raw);
    if (!j.scenes || !j.scenes.length) throw new Error('السكريبت رجع فاضي');
    return j;
  }

  let geminiImageDead = false;
  const blobToB64 = blob => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1]); f.onerror = rej; f.readAsDataURL(blob); });
  async function pollinations(p, seed) {
    const u = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(p) + '?width=576&height=1024&nologo=true&model=flux&seed=' + seed;
    for (let a = 0; a < 2; a++) {
      try {
        const r = await fetch(u, { signal: AbortSignal.timeout(60000) });
        if (r.ok && /image/.test(r.headers.get('content-type') || '')) { const b = await r.blob(); return { mime: b.type, b64: await blobToB64(b) }; }
        log('pollinations', r.status);
      } catch (e) { log('pollinations', e.name); }
      await sleep(3000);
    }
    throw new Error('pollinations failed');
  }
  async function image(prompt, style, idx) {
    const p = `${prompt}. Style: ${style}. Vertical 9:16, no text, no letters, no watermark.`;
    if (!geminiImageDead && Keys.byService('gemini').length) {
      try {
        const m = await pickModels();
        return await tryModels(m.image.slice(0, 2), async id => {
          if (/imagen/.test(id)) {
            const d = await gfetch(`models/${id}:predict`, { instances: [{ prompt: p }], parameters: { sampleCount: 1, aspectRatio: '9:16' } });
            return { mime: 'image/png', b64: d.predictions[0].bytesBase64Encoded };
          }
          const d = await gfetch(`models/${id}:generateContent`, { contents: [{ parts: [{ text: p }] }], generationConfig: { responseModalities: ['IMAGE'] } });
          const part = d.candidates[0].content.parts.find(x => x.inlineData || x.inline_data);
          if (!part) throw new Error('no image in reply');
          const inl = part.inlineData || part.inline_data; return { mime: inl.mimeType || inl.mime_type, b64: inl.data };
        }, 'image');
      } catch (e) { if (/429|403|quota|free tier/i.test(e.message)) { geminiImageDead = true; log('صور Gemini مش متاحة على الباقة المجانية، هستخدم مصدر صور مجاني بدل كده'); } }
    }
    try { return await pollinations(p, 1000 + (idx || 0) * 7); }
    catch (e) {
      if (Api.allowOpenAI && Keys.byService('openai').length) {
        const k = Keys.byService('openai')[0].key;
        const r = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + k }, body: JSON.stringify({ model: 'gpt-image-1', prompt: p, size: '1024x1536', quality: 'low' }), signal: AbortSignal.timeout(90000) });
        const t = await r.text(); if (!r.ok) throw new Error('openai ' + r.status + ' ' + Keys.scrub(t).slice(0, 90));
        return { mime: 'image/png', b64: JSON.parse(t).data[0].b64_json };
      }
      throw e;
    }
  }

  async function tts(text, voice, lang) {
    const m = await pickModels();
    const lead = lang === 'en' ? 'Say in a natural, engaging voice: ' : lang === 'egy' ? 'Say in a natural, engaging Egyptian Arabic voice: ' : 'Say in a natural, clear Modern Standard Arabic voice: ';
    return tryModels(m.tts, async id => {
      const d = await gfetch(`models/${id}:generateContent`, { contents: [{ parts: [{ text: lead + text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } });
      const part = d.candidates[0].content.parts.find(x => x.inlineData || x.inline_data);
      const inl = part.inlineData || part.inline_data;
      const rate = parseInt((inl.mimeType || inl.mime_type || '').match(/rate=(\d+)/)?.[1] || '24000');
      return { b64: inl.data, rate };
    }, 'tts');
  }

  // Minimal one-call checks for the "test keys" button.
  async function testAll(report) {
    const sum = Keys.summary();
    for (const [svc, n] of Object.entries(sum)) {
      let ok = 0, bad = 0, last = '';
      const ks = Keys.byService(svc);
      for (const k of ks) {
        try {
          if (svc === 'gemini') { const r = await fetch(GBASE + 'models?pageSize=1', { headers: { 'x-goog-api-key': k.key } }); if (r.ok) ok++; else { bad++; last = r.status; } }
          else if (svc === 'groq') { const r = await fetch('https://api.groq.com/openai/v1/models', { headers: { authorization: 'Bearer ' + k.key } }); r.ok ? ok++ : (bad++, last = r.status); }
          else if (svc === 'openrouter') { const r = await fetch('https://openrouter.ai/api/v1/auth/key', { headers: { authorization: 'Bearer ' + k.key } }); r.ok ? ok++ : (bad++, last = r.status); }
          else if (svc === 'mistral') { const r = await fetch('https://api.mistral.ai/v1/models', { headers: { authorization: 'Bearer ' + k.key } }); r.ok ? ok++ : (bad++, last = r.status); }
          else if (svc === 'openai') { const r = await fetch('https://api.openai.com/v1/models', { headers: { authorization: 'Bearer ' + k.key } }); r.ok ? ok++ : (bad++, last = r.status); }
          else if (svc === 'deepseek') { const r = await fetch('https://api.deepseek.com/models', { headers: { authorization: 'Bearer ' + k.key } }); r.ok ? ok++ : (bad++, last = r.status); }
          else if (svc === 'cerebras') { const r = await fetch('https://api.cerebras.ai/v1/models', { headers: { authorization: 'Bearer ' + k.key } }); r.ok ? ok++ : (bad++, last = r.status); }
          else { report(`${svc}: ${n} (مش بيتختبر من المتصفح)`); break; }
        } catch (e) { bad++; last = 'blocked/network'; }
      }
      if (['gemini','groq','openrouter','mistral','openai','deepseek','cerebras'].includes(svc)) report(`${svc}: ${ok} شغال، ${bad} فاشل${last ? ' (' + last + ')' : ''}`);
    }
    if (Keys.byService('gemini').length) {
      try { const m = await pickModels(); report('موديلات Gemini: نص=' + (m.text[0] || '-') + ' | صور=' + (m.image[0] || '-') + ' | صوت=' + (m.tts[0] || '-')); } catch (e) { report('تعذر قراءة موديلات Gemini'); }
    }
  }
  return { script, image, tts, testAll, pickModels, set onlog(f) { Api._l = f; }, get onlog() { return Api._l; } };
})();
