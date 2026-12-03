// Client-side rendering: canvas + WebAudio + MediaRecorder -> video file. Nothing leaves the device.
const Render = (() => {
  let W = 720, H = 1280; const FPS = 30;
  const ASPECTS = { '9:16': [720, 1280], '1:1': [720, 720], '16:9': [1280, 720] };
  const CFG = { subOn: true, subSize: 54, subColor: '#ffffff', subPos: 0.70, subBg: 'outline', xf: 0.4, motion: 1, intro: '', outro: '', wm: '', wmPos: 'bl', rate: 1 };
  function configure(o) { Object.assign(CFG, o); if (o.aspect && ASPECTS[o.aspect]) { W = ASPECTS[o.aspect][0]; H = ASPECTS[o.aspect][1]; } }
  const b64ToBytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  function pcmToBuffer(ctx, b64, rate) {
    const bytes = b64ToBytes(b64), n = bytes.length >> 1, ab = ctx.createBuffer(1, n, rate), ch = ab.getChannelData(0);
    const dv = new DataView(bytes.buffer);
    for (let i = 0; i < n; i++) ch[i] = dv.getInt16(i * 2, true) / 32768;
    return ab;
  }
  async function decodeVoice(ctx, v) {
    if (v.wav) return ctx.decodeAudioData(b64ToBytes(v.b64).buffer);
    return pcmToBuffer(ctx, v.b64, v.rate);
  }
  const loadImg = (mime, b64) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = `data:${mime};base64,${b64}`; });

  function fileToImg(file) {
    return new Promise((res, rej) => {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 12e6) return rej(new Error('bad file'));
      const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { res(i); }; i.onerror = rej; i.src = u;
    });
  }
  function fallbackCard(i) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const hues = [210, 265, 330, 20, 160, 45]; const h = hues[i % hues.length];
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, `hsl(${h},60%,28%)`); gr.addColorStop(1, `hsl(${(h + 50) % 360},70%,12%)`);
    g.fillStyle = gr; g.fillRect(0, 0, W, H); return c;
  }
  function drawCover(g, img, scale, dx, dy) {
    const iw = img.videoWidth || img.width, ih = img.videoHeight || img.height, s = Math.max(W / iw, H / ih) * scale;
    const w = iw * s, h = ih * s, mx = (w - W) / 2, my = (h - H) / 2, cl = (v, m) => Math.max(-m, Math.min(m, v));
    g.drawImage(img, (W - w) / 2 + cl(dx, mx), (H - h) / 2 + cl(dy || 0, my), w, h);
  }
  // Ken Burns: a different slow move per scene (zoom in/out, pan left/right/up, diagonal), eased.
  const MOVES = [[1.05, 1.22, 0, 0, 0, 0], [1.18, 1.18, -40, 40, 0, 0], [1.22, 1.05, 0, 0, 0, 0], [1.18, 1.18, 40, -40, 0, 0], [1.18, 1.18, 0, 0, 60, -60], [1.08, 1.2, -30, 30, 40, -40]];
  function drawMove(g, img, i, p) {
    const m = MOVES[i % MOVES.length], e = p * p * (3 - 2 * p), L = (a, b) => a + (b - a) * e, f = CFG.motion;
    if (!f) return drawCover(g, img, 1.04, 0, 0);
    const sc = v => 1.12 + (v - 1.12) * f;
    drawCover(g, img, sc(L(m[0], m[1])), L(m[2], m[3]) * f, L(m[4], m[5]) * f);
  }
  function wrap(g, text, maxW) {
    const words = text.split(/\s+/).filter(Boolean), lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur); return lines;
  }
  const LABEL = { on: true, size: 'small', pos: 'tr' };
  let HOOK = true; function setHook(v) { HOOK = !!v; }
  function setLabel(o) { Object.assign(LABEL, o); }
  function aiBadge(g) {
    if (!LABEL.on) return;
    const fs = { small: 22, medium: 30, large: 40 }[LABEL.size] || 22, m = Math.round(fs * 0.9), ph = Math.round(fs * 0.45), h = fs + ph * 2;
    g.save(); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${fs}px "Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif`;
    const t = 'ذكاء اصطناعي', w = g.measureText(t).width + fs * 1.2;
    const x = LABEL.pos.endsWith('l') ? m : W - w - m, y = LABEL.pos.startsWith('t') ? m + 40 : H - h - m - 40;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, h / 2) : g.rect(x, y, w, h); g.fill();
    g.fillStyle = '#fff'; g.fillText(t, x + w / 2, y + h / 2 + 1); g.restore();
  }
  function drawSub(g, text, rtl, big) {
    if (!text || !CFG.subOn) return;
    const fs = Math.round(CFG.subSize * (big ? 1.22 : 1));
    g.save(); g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = (big ? '900 ' : '800 ') + fs + 'px "Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif';
    const lines = wrap(g, text, W - 110), lh = Math.round(fs * 1.45), y0 = Math.max(fs, Math.min(H - fs, H * CFG.subPos)) - ((lines.length - 1) * lh) / 2;
    if (CFG.subBg === 'box') {
      const bw = Math.min(W - 40, Math.max(...lines.map(l => g.measureText(l).width)) + 50), bh = lines.length * lh + 16;
      g.fillStyle = 'rgba(0,0,0,.62)'; g.beginPath(); g.roundRect ? g.roundRect((W - bw) / 2, y0 - lh / 2 - 8, bw, bh, 18) : g.rect((W - bw) / 2, y0 - lh / 2 - 8, bw, bh); g.fill();
    }
    g.lineJoin = 'round'; g.lineWidth = Math.round(fs * 0.22); g.strokeStyle = 'rgba(0,0,0,.9)'; g.fillStyle = big ? '#ffd84a' : CFG.subColor;
    lines.forEach((l, i) => { if (CFG.subBg !== 'box') g.strokeText(l, W / 2, y0 + i * lh); g.fillText(l, W / 2, y0 + i * lh); });
    g.restore();
  }
  function card(g, text, rtl, y, alpha) {
    if (!text) return; g.save(); g.globalAlpha = alpha; g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fs = Math.round(Math.min(W, H) * 0.085); g.font = '900 ' + fs + 'px "Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif';
    const lines = wrap(g, text, W - 120), lh = Math.round(fs * 1.4), y0 = H * y - ((lines.length - 1) * lh) / 2;
    const bw = Math.min(W - 40, Math.max(...lines.map(l => g.measureText(l).width)) + 70), bh = lines.length * lh + 30;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect ? g.roundRect((W - bw) / 2, y0 - lh / 2 - 15, bw, bh, 24) : g.rect((W - bw) / 2, y0 - lh / 2 - 15, bw, bh); g.fill();
    g.fillStyle = '#ffd84a'; lines.forEach((l, i) => g.fillText(l, W / 2, y0 + i * lh)); g.restore();
  }
  function watermark(g) {
    if (!CFG.wm) return; g.save(); g.direction = 'auto'; g.textBaseline = 'middle'; g.font = '700 26px "Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif'; g.globalAlpha = 0.8;
    const right = CFG.wmPos.endsWith('r'), top = CFG.wmPos.startsWith('t'); g.textAlign = right ? 'right' : 'left';
    g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 6; g.lineJoin = 'round';
    const x = right ? W - 28 : 28, y = top ? 120 : H - 60; g.strokeText(CFG.wm, x, y); g.fillText(CFG.wm, x, y); g.restore();
  }
  const chunks = (text, n = 4) => { const w = text.split(/\s+/).filter(Boolean), o = []; for (let i = 0; i < w.length; i += n) o.push(w.slice(i, i + n).join(' ')); return o; };

  // Original generated background music (no samples, no downloads, no licence issues).
  async function makeMusic(dur, mood) {
    const sr = 22050, oc = new OfflineAudioContext(2, Math.ceil(sr * dur), sr), out = oc.createGain(); out.gain.value = 0.9; out.connect(oc.destination);
    const f = n => 440 * Math.pow(2, (n - 69) / 12);
    const PROG = { upbeat: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], calm: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], dreamy: [[48, 52, 55, 59], [55, 59, 62, 66], [57, 60, 64, 67], [53, 57, 60, 64]], epic: [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]] };
    const prog = PROG[mood] || PROG.calm;
    const bpm = mood === 'upbeat' ? 104 : mood === 'epic' ? 60 : mood === 'dreamy' ? 56 : 70, beat = 60 / bpm, bar = beat * 4;
    const tone = (t, n, len, type, vol, lp) => { const o = oc.createOscillator(), g = oc.createGain(), fl = oc.createBiquadFilter(); o.type = type; o.frequency.value = f(n); fl.type = 'lowpass'; fl.frequency.value = lp; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.08, len / 3)); g.gain.linearRampToValueAtTime(0, t + len); o.connect(fl); fl.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.05); };
    for (let b = 0, t = 0; t < dur; b++, t += bar) {
      const ch = prog[b % 4];
      if (mood === 'upbeat') {
        ch.forEach((n, i) => { for (let k = 0; k < 8; k++) tone(t + k * beat / 2, n + 12 + (k % 3 === 2 ? 12 : 0), beat * 0.45, 'triangle', 0.05, 2400); });
        tone(t, ch[0] - 24, bar, 'sine', 0.16, 300);
        for (let k = 0; k < 4; k++) { const tt = t + k * beat, o = oc.createOscillator(), g = oc.createGain(); o.frequency.setValueAtTime(130, tt); o.frequency.exponentialRampToValueAtTime(45, tt + 0.12); g.gain.setValueAtTime(0.35, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.22); o.connect(g); g.connect(out); o.start(tt); o.stop(tt + 0.25); }
      } else {
        ch.forEach(n => tone(t, n, bar + 0.6, 'sine', mood === 'dreamy' ? 0.07 : 0.09, 1800));
        if (mood === 'epic') for (let k = 0; k < 2; k++) { const tt = t + k * beat * 2, o = oc.createOscillator(), g = oc.createGain(); o.frequency.setValueAtTime(90, tt); o.frequency.exponentialRampToValueAtTime(38, tt + 0.3); g.gain.setValueAtTime(0.3, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.6); o.connect(g); g.connect(out); o.start(tt); o.stop(tt + 0.65); }
        ch.forEach(n => tone(t, n + 12, bar + 0.6, 'triangle', 0.025, 1400));
        tone(t, ch[0] - 24, bar, 'sine', 0.13, 250);
      }
    }
    return oc.startRendering();
  }
  function pickMime() {
    const c = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    return c.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }

  // scenes: [{text, img (canvas/img), audio (AudioBuffer|null), dur}]
  async function build(scenes, ctx, rtl, onProg, music) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    const dest = ctx.createMediaStreamDestination();
    const stream = cv.captureStream(FPS); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    const mime = pickMime();
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 3500000 } : {});
    const parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
    const done = new Promise(r => rec.onstop = r);
    const starts = []; let t = 0.3; for (const s of scenes) { starts.push(t); t += s.dur; } const total = t + 0.4;
    await ctx.resume();
    let mbuf = null; if (music && music.mood && music.mood !== 'off') { try { mbuf = await makeMusic(total + 1, music.mood); } catch { } }
    const t0 = ctx.currentTime + 0.2; rec.start(250);
    scenes.forEach((s, i) => { if (s.audio) { const src = ctx.createBufferSource(); src.buffer = s.audio; src.playbackRate.value = CFG.rate; src.connect(dest); src.start(t0 + starts[i]); } });
    if (mbuf) { const ms = ctx.createBufferSource(), mg = ctx.createGain(), v = Math.max(0, Math.min(1, music.vol)) * 0.9; ms.buffer = mbuf; mg.gain.setValueAtTime(v, t0); mg.gain.setValueAtTime(v, t0 + total - 1.5); mg.gain.linearRampToValueAtTime(0, t0 + total); ms.connect(mg); mg.connect(dest); ms.start(t0); }
    let wake; try { wake = await navigator.wakeLock?.request('screen'); } catch {}
    await new Promise(res => {
      const frame = () => {
        const now = ctx.currentTime - t0;
        if (now >= total) return res();
        let i = 0; while (i < scenes.length - 1 && now >= starts[i + 1]) i++;
        const s = scenes[i], p = Math.min(1, Math.max(0, (now - starts[i]) / s.dur));
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        if (s.toon && !s.vid) { Toon.frame(g, W, H, { d: s.toon, tr: ['slide', 'flash', 'zoom', 'slide'][i % 4], t: now - starts[i], gp: now / total, rtl, brand: CFG.wm, sub: chunks(s.text)[Math.min(chunks(s.text).length - 1, Math.floor(p * chunks(s.text).length))], subOn: CFG.subOn }); } else {
        const XF = CFG.xf, left = starts[i] + s.dur - now, nx = scenes[i + 1];
        const vid = x => { if (!x.vid) return false; if (x.vid.paused) { try { x.vid.currentTime = 0; x.vid.play().catch(() => { }); } catch { } } return x.vid.readyState >= 2; };
        const layer = (x, k, pp) => { if (vid(x)) drawCover(g, x.vid, 1.0, 0, 0); else drawMove(g, x.img, k, pp); };
        layer(s, i, p);
        if (nx && XF && left < XF + 0.15) vid(nx);
        if (nx && XF && left < XF) { g.globalAlpha = 1 - left / XF; layer(nx, i + 1, 0); g.globalAlpha = 1; }
        const gr = g.createLinearGradient(0, H * 0.5, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = gr; g.fillRect(0, H * 0.5, W, H * 0.5);
        const ch = chunks(s.text), k = Math.min(ch.length - 1, Math.floor(p * ch.length));
        if (now >= starts[i] - 0.05 && now < starts[i] + s.dur) drawSub(g, ch[k], rtl, HOOK && i === 0 && now < 3.2);
        }
        if (CFG.intro && now < 2.4) card(g, CFG.intro, rtl, 0.30, Math.min(1, (2.4 - now) / 0.5, now / 0.2 + 0.01));
        if (CFG.outro && now > total - 0.4 - 2.4 && now < total - 0.2) card(g, CFG.outro, rtl, 0.45, Math.min(1, (now - (total - 2.8)) / 0.4));
        watermark(g); aiBadge(g);
        onProg && onProg(now / total);
        requestAnimationFrame(frame);
      };
      frame();
    });
    scenes.forEach(x => { try { x.vid && x.vid.pause(); } catch { } });
    rec.stop(); await done; try { wake && wake.release(); } catch {}
    const type = (rec.mimeType || mime || 'video/webm').split(';')[0];
    return { blob: new Blob(parts, { type }), ext: type.includes('mp4') ? 'mp4' : 'webm' };
  }

  function toonShot(d, text, rtl, t, small) {
    const c = document.createElement('canvas'); c.width = small ? Math.round(W / 3) : W; c.height = small ? Math.round(H / 3) : H; const g = c.getContext('2d'); if (small) g.scale(1 / 3, 1 / 3);
    Toon.frame(g, W, H, { d, t, gp: 0, rtl, brand: CFG.wm, sub: small ? '' : chunks(text)[0], subOn: CFG.subOn }); aiBadge(g); return c;
  }
  function thumbnail(img, title, rtl) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    drawCover(g, img, 1.05, 0);
    const gr = g.createLinearGradient(0, H * 0.25, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.8)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); aiBadge(g);
    g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 78px "Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif';
    const lines = wrap(g, title, W - 90), lh = 104, y0 = H * 0.74 - ((lines.length - 1) * lh) / 2;
    g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#000'; g.fillStyle = '#ffd84a';
    lines.forEach((l, i) => { g.strokeText(l, W / 2, y0 + i * lh); g.fillText(l, W / 2, y0 + i * lh); });
    return c;
  }
  return { configure, setHook, setLabel, fileToImg, loadImg, decodeVoice, pcmToBuffer, fallbackCard, build, thumbnail, toonShot, get W() { return W; }, get H() { return H; } };
})();
