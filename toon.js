// Cartoon "explainer" scenes drawn in canvas code: dark background, header, chapter pill,
// colored key word in the title, an animated template, a vector character and a subtitle box.
// Nothing is downloaded; all drawing is local.
const Toon = (() => {
  const FONT = '"Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif';
  const PAL = { cyan: '#38bdf8', yellow: '#ffd84a', orange: '#ff9a3c', red: '#ff5a6a', green: '#34d399', purple: '#8b7cf6' };
  const TPL_COLOR = { clock: 'orange', counter: 'red', checklist: 'green', shield: 'green', warning: 'red', stamp: 'yellow', terminal: 'green', key: 'yellow', servers: 'red', compare: 'cyan', flow: 'cyan', cta: 'purple' };
  const TEMPLATES = Object.keys(TPL_COLOR), POSES = ['neutral', 'worried', 'happy', 'think', 'typing', 'shocked', 'excited'];
  const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const back = x => { x = Math.min(1, Math.max(0, x)); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const norm = s => String(s).replace(/[^\p{L}\p{N}]/gu, '');
  const rr = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };

  const iso = s => String(s).replace(/[A-Za-z0-9_][A-Za-z0-9_.\-]*|\.[A-Za-z0-9_][A-Za-z0-9_.\-]*/g, m => '\u2066' + m + '\u2069');
  function measureWords(g, words) { return words.map(w => g.measureText(w).width); }
  function wrapWords(g, words, maxW, sp) {
    const lines = []; let cur = [], cw = 0;
    for (const w of words) { const ww = g.measureText(w).width; if (cur.length && cw + sp + ww > maxW) { lines.push(cur); cur = [w]; cw = ww; } else { cw += (cur.length ? sp : 0) + ww; cur.push(w); } }
    if (cur.length) lines.push(cur); return lines;
  }
  // Draw one line word by word (so each word keeps its Arabic letter joining) with key words colored.
  function richLine(g, words, hlSet, cx, y, rtl, base, hc, stroke) {
    const sp = g.measureText(' ').width || 10, ws = measureWords(g, words), total = ws.reduce((a, b) => a + b, 0) + sp * (words.length - 1);
    const lat = w => !/[\u0590-\u08ff]/.test(w); let order = words.map((w, i) => i);
    if (rtl) { const runs = []; order.forEach(i => { const L = runs[runs.length - 1]; if (L && lat(words[i]) && lat(words[L[0]])) L.push(i); else runs.push([i]); }); order = runs.reverse().flat(); }
    g.textAlign = 'left'; g.direction = rtl ? 'rtl' : 'ltr';
    let x = cx - total / 2;
    for (const i of order) {
      if (stroke) { g.lineJoin = 'round'; g.lineWidth = stroke; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(words[i], x, y); }
      g.fillStyle = hlSet && hlSet.has(norm(words[i])) && norm(words[i]) ? hc : base; g.fillText(rtl ? iso(words[i]) : words[i], x, y); x += ws[i] + sp;
    }
  }
  function richBlock(g, text, hl, cx, y, maxW, lh, rtl, base, hc, stroke) {
    const words = String(text).split(/\s+/).filter(Boolean), sp = g.measureText(' ').width || 10;
    const hs = new Set(String(hl || '').split(/\s+/).map(norm).filter(Boolean));
    const lines = wrapWords(g, words, maxW, sp); const y0 = y - ((lines.length - 1) * lh) / 2;
    g.textBaseline = 'middle'; lines.forEach((l, i) => richLine(g, l, hs, cx, y0 + i * lh, rtl, base, hc, stroke));
    return lines.length;
  }

  // ---------- templates (drawn in a 720-wide virtual column, centered on cx,cy) ----------
  function tClock(g, cx, cy, t, d, hc, rtl) {
    const R = 140, a = ease(t / 0.5); g.save(); g.translate(cx, cy); g.scale(0.6 + 0.4 * a, 0.6 + 0.4 * a); g.globalAlpha = a;
    g.fillStyle = '#0f1630'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = hc; g.stroke();
    g.strokeStyle = '#6b7aa8'; g.lineWidth = 4; for (let i = 0; i < 12; i++) { const an = i * Math.PI / 6; g.beginPath(); g.moveTo(Math.sin(an) * (R - 14), -Math.cos(an) * (R - 14)); g.lineTo(Math.sin(an) * (R - 4), -Math.cos(an) * (R - 4)); g.stroke(); }
    const num = d.num || 10, v = num * ease(t / 2.2), am = (v / 60) * Math.PI * 2 * 6, ah = am / 12;
    g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(ah) * 62, -Math.cos(ah) * 62); g.stroke();
    g.strokeStyle = hc; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(am) * 100, -Math.cos(am) * 100); g.stroke();
    g.fillStyle = hc; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); g.restore();
    g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.direction = 'ltr'; g.textBaseline = 'middle'; g.font = '800 64px ' + FONT; g.fillStyle = '#fff';
    const mm = String(Math.round(v)).padStart(2, '0'); g.fillText(mm + ':00', cx, cy + R + 56);
    if (d.unit) { g.font = '700 28px ' + FONT; g.fillStyle = hc; g.direction = rtl ? 'rtl' : 'ltr'; g.fillText(d.unit, cx, cy + R + 104); } g.restore();
  }
  function tCounter(g, cx, cy, t, d, hc) {
    const a = ease(t / 0.4), v = (d.num || 100) * ease(t / 1.6), u = d.unit || '';
    const pre = /^[$€£]$/.test(u) ? u : '', suf = pre ? '' : u;
    const txt = pre + Math.round(v).toLocaleString('en-US') + (suf ? ' ' + suf : '');
    g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.direction = 'ltr'; g.textBaseline = 'middle';
    let fs = 120; g.font = '900 ' + fs + 'px ' + FONT; while (g.measureText(txt).width > 600 && fs > 40) { fs -= 6; g.font = '900 ' + fs + 'px ' + FONT; }
    const sc = 1 + 0.03 * Math.sin(t * 6); g.translate(cx, cy - 20); g.scale(sc, sc); g.shadowColor = hc; g.shadowBlur = 30; g.fillStyle = hc; g.fillText(txt, 0, 0); g.shadowBlur = 0; g.restore();
    g.save(); g.globalAlpha = a; g.fillStyle = '#1b2442'; rr(g, cx - 220, cy + 70, 440, 18, 9); g.fill(); g.fillStyle = hc; rr(g, cx - 220, cy + 70, Math.max(18, 440 * ease(t / 1.6)), 18, 9); g.fill(); g.restore();
  }
  function tCheck(g, x, y, p, col) { g.save(); g.strokeStyle = col; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); const a = [[x - 12, y], [x - 3, y + 10], [x + 14, y - 10]]; const tot = 1; const q = Math.min(1, Math.max(0, p));
    g.moveTo(a[0][0], a[0][1]); if (q < 0.4) { const k = q / 0.4; g.lineTo(a[0][0] + (a[1][0] - a[0][0]) * k, a[0][1] + (a[1][1] - a[0][1]) * k); } else { g.lineTo(a[1][0], a[1][1]); const k = (q - 0.4) / 0.6; g.lineTo(a[1][0] + (a[2][0] - a[1][0]) * k, a[1][1] + (a[2][1] - a[1][1]) * k); } g.stroke(); g.restore(); }
  function tChecklist(g, cx, cy, t, d, hc, rtl) {
    const items = (d.items.length ? d.items : ['1', '2', '3']).slice(0, 4), rh = 84, gap = 16, top = cy - (items.length * (rh + gap) - gap) / 2;
    items.forEach((it, i) => {
      const st = 0.3 + i * 0.8, a = ease((t - st) / 0.4); if (a <= 0) return; const x0 = cx - 300, y = top + i * (rh + gap) + (1 - a) * 24;
      g.save(); g.globalAlpha = a; g.fillStyle = '#10183a'; rr(g, x0, y, 600, rh, 22); g.fill(); g.strokeStyle = '#2b3a78'; g.lineWidth = 2; g.stroke();
      const bx = rtl ? x0 + 600 - 52 : x0 + 52; g.fillStyle = hc; g.beginPath(); g.arc(bx, y + rh / 2, 26, 0, 7); g.fill(); g.fillStyle = '#06101f'; g.font = '900 30px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillText(String(i + 1), bx, y + rh / 2 + 2);
      g.font = '700 34px ' + FONT; g.fillStyle = '#fff'; g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = rtl ? 'right' : 'left'; let fs = 34; while (g.measureText(it).width > 400 && fs > 20) { fs -= 2; g.font = '700 ' + fs + 'px ' + FONT; }
      g.fillText(rtl ? iso(it) : it, rtl ? bx - 44 : bx + 44, y + rh / 2 + 2); tCheck(g, rtl ? x0 + 44 : x0 + 556, y + rh / 2, (t - st - 0.35) / 0.4, PAL.green); g.restore();
    });
  }
  function tShield(g, cx, cy, t, d, hc, rtl) {
    const s = back(t / 0.7); g.save(); g.translate(cx, cy); g.scale(s, s);
    const gr = g.createLinearGradient(0, -140, 0, 150); gr.addColorStop(0, '#10b981'); gr.addColorStop(1, '#0b5d4b');
    g.beginPath(); g.moveTo(0, -150); g.bezierCurveTo(60, -120, 110, -112, 130, -108); g.lineTo(130, 10); g.bezierCurveTo(130, 90, 70, 130, 0, 160); g.bezierCurveTo(-70, 130, -130, 90, -130, 10); g.lineTo(-130, -108); g.bezierCurveTo(-110, -112, -60, -120, 0, -150); g.closePath();
    g.fillStyle = '#0a2a2a'; g.fill(); g.lineWidth = 10; g.strokeStyle = hc; g.stroke();
    g.save(); g.scale(3.2, 3.2); tCheck(g, 0, 3, (t - 0.5) / 0.5, '#fff'); g.restore(); g.restore();
    const lab = d.items[0] || ''; if (lab) { const a = ease((t - 0.9) / 0.4); g.save(); g.globalAlpha = a; g.font = '800 30px ' + FONT; g.direction = rtl ? 'rtl' : 'ltr'; const w = g.measureText(lab).width + 50; g.fillStyle = '#0b2a2a'; rr(g, cx - w / 2, cy + 190, w, 52, 26); g.fill(); g.strokeStyle = hc; g.lineWidth = 2; g.stroke(); g.fillStyle = '#baf7e0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, cx, cy + 217); g.restore(); }
  }
  function tWarning(g, cx, cy, t, d, hc) {
    const s = back(t / 0.5), pu = 1 + 0.05 * Math.sin(t * 7); g.save(); g.translate(cx, cy); g.scale(s * pu, s * pu);
    for (let k = 0; k < 2; k++) { const r = ((t * 0.8 + k * 0.5) % 1); g.globalAlpha = (1 - r) * 0.5; g.strokeStyle = hc; g.lineWidth = 4; g.beginPath(); g.arc(0, 20, 120 + r * 110, 0, 7); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = '#2a0d18'; g.strokeStyle = hc; g.lineWidth = 12; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -120); g.lineTo(125, 100); g.lineTo(-125, 100); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = hc; g.fillRect(-9, -50, 18, 90); g.beginPath(); g.arc(0, 68, 11, 0, 7); g.fill(); g.restore();
  }
  function tStamp(g, cx, cy, t, d, hc, rtl) {
    const a = ease(t / 0.3), k = t < 0.5 ? 2.2 - 1.2 * ease(t / 0.5) : 1 + 0.02 * Math.sin(t * 9); g.save(); g.translate(cx, cy); g.rotate(-0.16); g.scale(k, k); g.globalAlpha = a;
    const txt = d.items[0] || 'DONE'; g.font = '900 78px ' + FONT; g.direction = rtl && /[\u0600-\u06ff]/.test(txt) ? 'rtl' : 'ltr'; const w = g.measureText(txt).width + 70;
    g.fillStyle = 'rgba(255,90,106,.12)'; rr(g, -w / 2, -70, w, 140, 14); g.fill(); g.lineWidth = 9; g.strokeStyle = hc; g.stroke(); g.fillStyle = hc; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, 4); g.restore();
  }
  function tTerminal(g, cx, cy, t, d, hc) {
    const a = ease(t / 0.35), lines = (d.items.length ? d.items : ['ready']).slice(0, 4), x0 = cx - 310, w = 620, h = 90 + lines.length * 58;
    g.save(); g.globalAlpha = a; g.translate(0, (1 - a) * 20); g.fillStyle = '#070c1c'; rr(g, x0, cy - h / 2, w, h, 20); g.fill(); g.strokeStyle = '#2b3a78'; g.lineWidth = 2; g.stroke();
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x0 + 30 + i * 28, cy - h / 2 + 28, 8, 0, 7); g.fill(); });
    g.font = '700 30px "Courier New",monospace'; g.textAlign = 'left'; g.direction = 'ltr'; g.textBaseline = 'middle'; let tc = Math.max(0, t - 0.5) * 22, y = cy - h / 2 + 80;
    lines.forEach((l, i) => { const n = Math.max(0, Math.min(l.length, Math.floor(tc))); tc -= l.length + 4; g.fillStyle = hc; g.fillText('$', x0 + 28, y + i * 58); g.fillStyle = '#e6f0ff'; g.fillText(l.slice(0, n), x0 + 62, y + i * 58); if (n < l.length && n > 0 || (i === lines.length - 1 && n >= l.length && Math.floor(t * 2) % 2 === 0)) { const cw = g.measureText(l.slice(0, n)).width; g.fillStyle = hc; g.fillRect(x0 + 64 + cw, y + i * 58 - 16, 14, 30); } });
    g.restore();
  }
  function tKey(g, cx, cy, t, d, hc) {
    const a = back(t / 0.6), open = ease((t - 1) / 0.5); g.save(); g.translate(cx, cy); g.scale(a, a);
    g.fillStyle = '#0f1630'; rr(g, -110, -10, 220, 170, 24); g.fill(); g.lineWidth = 8; g.strokeStyle = hc; g.stroke();
    g.beginPath(); g.lineWidth = 22; g.lineCap = 'round'; g.strokeStyle = '#9aa6c8'; g.moveTo(-60, -10); g.lineTo(-60, -50 - open * 28); g.arc(0, -50 - open * 28, 60, Math.PI, 0); g.lineTo(60, open ? -10 - open * 12 : -10); g.stroke();
    g.fillStyle = hc; g.beginPath(); g.arc(0, 62, 20, 0, 7); g.fill(); g.fillRect(-7, 62, 14, 50);
    g.save(); g.translate(150 - open * 40, 60 + Math.sin(t * 3) * 4); g.rotate(-0.4); g.strokeStyle = hc; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.stroke(); g.fillStyle = hc; g.fillRect(20, -6, 90, 12); g.fillRect(80, 4, 10, 24); g.fillRect(98, 4, 10, 18); g.restore(); g.restore();
  }
  function tServers(g, cx, cy, t, d, hc) {
    const cols = 4, rows = 3, cw = 130, ch = 70, gx = 16, gy = 16, x0 = cx - (cols * cw + (cols - 1) * gx) / 2, y0 = cy - (rows * ch + (rows - 1) * gy) / 2 - 20, a = ease(t / 0.4);
    g.save(); g.globalAlpha = a;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c, on = t > 0.5 + i * 0.12, x = x0 + c * (cw + gx), y = y0 + r * (ch + gy);
      g.fillStyle = on ? '#2a0d18' : '#10183a'; rr(g, x, y, cw, ch, 12); g.fill(); g.strokeStyle = on ? hc : '#2b3a78'; g.lineWidth = 2; g.stroke();
      g.fillStyle = on ? (Math.floor(t * 4 + i) % 2 ? hc : '#ffb3bb') : '#3a4570'; g.beginPath(); g.arc(x + 20, y + ch / 2, 7, 0, 7); g.fill(); g.fillStyle = on ? '#552033' : '#1b2442'; g.fillRect(x + 40, y + 22, cw - 56, 8); g.fillRect(x + 40, y + 40, cw - 56, 8); }
    const cnt = d.num ? Math.round(d.num * ease((t - 0.5) / 1.5)) : 0; if (d.num) { g.font = '800 34px ' + FONT; g.direction = 'ltr'; g.textAlign = 'center'; g.fillStyle = hc; g.fillText((d.unit ? d.unit + ' ' : '') + cnt, cx, y0 + rows * (ch + gy) + 36); }
    g.restore();
  }
  function tCompare(g, cx, cy, t, d, hc, rtl) {
    const it = d.items.length >= 2 ? d.items : [d.items[0] || 'قبل', 'بعد'], cols = [[PAL.red, '✗'], [PAL.green, '✓']];
    for (let k = 0; k < 2; k++) { const a = ease((t - 0.2 - k * 0.5) / 0.4); if (a <= 0) continue; const right = rtl ? k === 0 : k === 1, x = cx + (right ? 12 : -312), y = cy - 130 + (1 - a) * 24, col = cols[k][0];
      g.save(); g.globalAlpha = a; g.fillStyle = '#10183a'; rr(g, x, y, 300, 260, 24); g.fill(); g.lineWidth = 4; g.strokeStyle = col; g.stroke();
      g.fillStyle = col; g.beginPath(); g.arc(x + 150, y + 70, 36, 0, 7); g.fill(); g.strokeStyle = '#06101f'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); if (k === 0) { g.moveTo(x + 136, y + 56); g.lineTo(x + 164, y + 84); g.moveTo(x + 164, y + 56); g.lineTo(x + 136, y + 84); } else { g.moveTo(x + 134, y + 70); g.lineTo(x + 146, y + 82); g.lineTo(x + 168, y + 58); } g.stroke();
      g.fillStyle = '#fff'; g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 34; g.font = '800 ' + fs + 'px ' + FONT; while (g.measureText(it[k]).width > 260 && fs > 18) { fs -= 2; g.font = '800 ' + fs + 'px ' + FONT; } g.fillText(rtl ? iso(it[k]) : it[k], x + 150, y + 175); g.restore(); }
  }
  function tFlow(g, cx, cy, t, d, hc, rtl) {
    const it = (d.items.length ? d.items : ['1', '2', '3']).slice(0, 4), n = it.length, step = 640 / n, ord = it.map((x, i) => i);
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) { const pos = rtl ? n - 1 - i : i, x = cx - 320 + step * (pos + 0.5), a = ease((t - 0.3 - i * 0.6) / 0.35); if (i < n - 1) { const nx = x + (rtl ? -step : step), p = ease((t - 0.55 - i * 0.6) / 0.35); g.strokeStyle = '#2b3a78'; g.lineWidth = 6; g.beginPath(); g.moveTo(x + (rtl ? -34 : 34), cy - 30); g.lineTo(nx - (rtl ? -34 : 34), cy - 30); g.stroke(); g.strokeStyle = hc; g.beginPath(); g.moveTo(x + (rtl ? -34 : 34), cy - 30); g.lineTo(x + (rtl ? -34 : 34) + ((nx - (rtl ? -34 : 34)) - (x + (rtl ? -34 : 34))) * p, cy - 30); g.stroke(); }
      if (a <= 0) continue; g.save(); g.globalAlpha = a; g.translate(x, cy - 30); g.scale(0.6 + 0.4 * a, 0.6 + 0.4 * a); g.fillStyle = '#10183a'; g.beginPath(); g.arc(0, 0, 36, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = hc; g.stroke(); g.fillStyle = hc; g.font = '900 32px ' + FONT; g.direction = 'ltr'; g.fillText(String(i + 1), 0, 2); g.restore();
      g.save(); g.globalAlpha = a; g.fillStyle = '#fff'; g.direction = rtl ? 'rtl' : 'ltr'; let fs = 26; g.font = '700 ' + fs + 'px ' + FONT; while (g.measureText(it[i]).width > step - 14 && fs > 16) { fs -= 2; g.font = '700 ' + fs + 'px ' + FONT; } g.fillText(it[i], x, cy + 40); g.restore(); }
    g.restore();
  }
  function tCta(g, cx, cy, t, d, hc, rtl) {
    const a = back(t / 0.6), pu = 1 + 0.05 * Math.sin(t * 6), txt = d.items[0] || (rtl ? 'تابعني' : 'Follow');
    g.save(); g.translate(cx, cy - 20); g.scale(a * pu, a * pu); g.font = '900 56px ' + FONT; g.direction = rtl ? 'rtl' : 'ltr'; const w = g.measureText(txt).width + 120;
    g.shadowColor = hc; g.shadowBlur = 30; g.fillStyle = hc; rr(g, -w / 2, -50, w, 100, 50); g.fill(); g.shadowBlur = 0; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, 4); g.restore();
    g.save(); g.translate(cx, cy + 140); g.rotate(Math.sin(t * 8) * 0.25 * Math.max(0, 1 - (t % 2) / 1.2)); g.fillStyle = PAL.yellow; g.beginPath(); g.moveTo(-30, 20); g.quadraticCurveTo(-30, -30, 0, -34); g.quadraticCurveTo(30, -30, 30, 20); g.lineTo(38, 30); g.lineTo(-38, 30); g.closePath(); g.fill(); g.beginPath(); g.arc(0, 40, 9, 0, 7); g.fill(); g.restore();
  }
  const T = { clock: tClock, counter: tCounter, checklist: tChecklist, shield: tShield, warning: tWarning, stamp: tStamp, terminal: tTerminal, key: tKey, servers: tServers, compare: tCompare, flow: tFlow, cta: tCta };

  // ---------- character ----------
  function character(g, cx, by, pose, t) {
    const bob = Math.sin(t * 3) * 2.5, blink = (t % 3.2) > 3.08 ? 0.15 : 1; g.save(); g.translate(cx, by + bob);
    // body
    g.fillStyle = '#6d5bd0'; g.beginPath(); g.moveTo(-95, 0); g.quadraticCurveTo(-100, -78, -40, -88); g.lineTo(40, -88); g.quadraticCurveTo(100, -78, 95, 0); g.closePath(); g.fill();
    g.fillStyle = '#5847b8'; g.fillRect(-14, -90, 28, 40);
    // neck + head
    g.fillStyle = '#e8bf9a'; g.fillRect(-16, -100, 32, 20);
    g.beginPath(); g.arc(0, -148, 60, 0, 7); g.fill();
    g.fillStyle = '#3b2a22'; g.beginPath(); g.arc(0, -158, 62, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(40, -178, 0, -176); g.quadraticCurveTo(-40, -178, -62, -158); g.fill();
    // face
    const ey = -146; g.fillStyle = '#1b1b2a'; for (const sx of [-24, 24]) { g.save(); g.translate(sx, ey); g.scale(1, blink); g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.restore(); }
    g.strokeStyle = '#1b1b2a'; g.lineWidth = 4; g.beginPath(); g.arc(-24, ey, 19, 0, 7); g.stroke(); g.beginPath(); g.arc(24, ey, 19, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-5, ey); g.lineTo(5, ey); g.stroke();
    g.lineWidth = 4; g.lineCap = 'round';
    const brow = (x, a) => { g.beginPath(); g.moveTo(x - 14, ey - 30 + a); g.lineTo(x + 14, ey - 30 - a); g.stroke(); };
    if (pose === 'worried') { brow(-24, -9); brow(24, 9); g.beginPath(); g.arc(0, -98, 13, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); const sy = -190 + ((t * 40) % 30); g.fillStyle = '#7dd3fc'; g.beginPath(); g.moveTo(66, sy - 14); g.quadraticCurveTo(80, sy + 4, 66, sy + 8); g.quadraticCurveTo(52, sy + 4, 66, sy - 14); g.fill(); }
    else if (pose === 'happy') { brow(-24, 0); brow(24, 0); g.fillStyle = '#7a2d2d'; g.beginPath(); g.arc(0, -112, 16, 0, Math.PI); g.fill(); }
    else if (pose === 'think') { brow(-24, 0); brow(24, 8); g.beginPath(); g.moveTo(-10, -108); g.lineTo(12, -112); g.stroke(); g.fillStyle = '#fff'; g.font = '900 44px ' + FONT; g.textAlign = 'center'; g.direction = 'ltr'; g.fillText('?', 82, -170 + Math.sin(t * 4) * 5); }
    else if (!['shocked', 'excited', 'typing'].includes(pose)) { brow(-24, 0); brow(24, 0); g.beginPath(); g.arc(0, -118, 14, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
    if (pose === 'shocked') { g.fillStyle = '#fff'; for (const sx of [-24, 24]) { g.beginPath(); g.arc(sx, ey, 14, 0, 7); g.fill(); } g.fillStyle = '#1b1b2a'; for (const sx of [-24, 24]) { g.beginPath(); g.arc(sx, ey, 4, 0, 7); g.fill(); } brow(-24, 7); brow(24, -7); g.fillStyle = '#7a2d2d'; g.beginPath(); g.ellipse(0, -108, 9, 13, 0, 0, 7); g.fill(); }
    if (pose === 'excited') { brow(-24, 0); brow(24, 0); g.fillStyle = '#7a2d2d'; g.beginPath(); g.arc(0, -114, 18, 0, Math.PI); g.fill(); g.fillStyle = '#ffd84a'; g.font = '900 30px ' + FONT; g.textAlign = 'center'; g.direction = 'ltr'; g.fillText('\u2605', -84, -190 + Math.sin(t * 6) * 6); g.fillText('\u2605', 88, -176 + Math.cos(t * 6) * 6); }
    if (pose === 'typing') { brow(-24, 0); brow(24, 0); g.beginPath(); g.arc(0, -116, 11, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); g.fillStyle = '#e8bf9a'; for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * (40 + 6 * Math.sin(t * 14 + sx)), -50 + 4 * Math.sin(t * 16 + sx * 2), 13, 0, 7); g.fill(); } }
    for (const sg of (pose === 'excited' ? [1, -1] : pose === 'happy' ? [1] : [])) { g.save(); g.scale(sg, 1); g.translate(108, -50 - 6 * Math.sin(t * 5)); g.fillStyle = '#e8bf9a'; g.strokeStyle = '#6d5bd0'; g.lineWidth = 30; g.lineCap = 'round'; g.beginPath(); g.moveTo(-22, 40); g.lineTo(0, 0); g.stroke(); g.fillStyle = '#e8bf9a'; rr(g, -18, -18, 36, 30, 10); g.fill(); rr(g, -8, -44, 14, 34, 7); g.fill(); g.restore(); }
    // laptop
    g.fillStyle = '#c9ceda'; rr(g, -78, -48, 156, 50, 6); g.fill(); g.fillStyle = '#9aa1b5'; g.fillRect(-92, -2, 184, 8); g.fillStyle = '#38bdf8'; g.beginPath(); g.arc(0, -22, 7, 0, 7); g.fill();
    g.restore();
  }

  function pill(g, text, cx, y, col, rtl) {
    g.save(); g.font = '800 22px ' + FONT; g.direction = rtl ? 'rtl' : 'ltr'; const w = g.measureText(text).width + 40; g.fillStyle = 'rgba(8,14,36,.9)'; rr(g, cx - w / 2, y - 18, w, 36, 18); g.fill(); g.strokeStyle = col; g.lineWidth = 2; g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cx, y + 1); g.restore();
  }

  // o: {d (scene data), t (seconds in scene), gp (0..1 whole video), rtl, brand, sub, subOn}
  function frame(g, W, H, o) {
    const d = o.d, hc = PAL[TPL_COLOR[d.tpl] || 'cyan'], u = H / 1280, cw = 720, cx = cw / 2, rtl = o.rtl, t = o.t;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b1230'); bg.addColorStop(1, '#050816'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const tr = o.tr || 'none', te = ease(t / 0.3); g.save();
    if (t < 0.3) { if (tr === 'slide') g.translate((rtl ? -1 : 1) * (1 - te) * W, 0); else if (tr === 'zoom') { g.translate(W / 2, H / 2); g.scale(1.15 - 0.15 * te, 1.15 - 0.15 * te); g.translate(-W / 2, -H / 2); g.globalAlpha = 0.4 + 0.6 * te; } }
    g.save(); g.translate((W - cw * u) / 2, 0); g.scale(u, u);
    const gl = g.createRadialGradient(cx, 560, 20, cx, 560, 380); gl.addColorStop(0, hc + '33'); gl.addColorStop(1, hc + '00'); g.fillStyle = gl; g.fillRect(-200, 150, cw + 400, 800);
    g.textBaseline = 'middle';
    if (o.brand) { g.font = '800 22px ' + FONT; g.direction = 'auto'; g.textAlign = 'center'; g.fillStyle = '#c9d4f5'; g.fillText(o.brand, cx, 36); }
    if (d.chapter) pill(g, d.chapter, cx, 82, hc, rtl);
    // title
    const ta = ease(t / 0.35); g.save(); g.globalAlpha = ta; g.translate(0, (1 - ta) * -30); g.font = '900 62px ' + FONT;
    richBlock(g, d.title, d.hl, cx, 205, 640, 82, rtl, '#ffffff', hc, 0); g.restore();
    // illustration
    g.save(); (T[d.tpl] || tWarning)(g, cx, 560, t, d, hc, rtl); g.restore();
    // character + subtitle
    character(g, cx, 1040, POSES.includes(d.pose) ? d.pose : 'neutral', t);
    if (o.sub && o.subOn) {
      g.font = '800 40px ' + FONT; const hs = d.hl; const words = o.sub.split(/\s+/).filter(Boolean), sp = g.measureText(' ').width, lines = wrapWords(g, words, 600, sp), lh = 58;
      const bw = Math.min(660, Math.max(...lines.map(l => l.reduce((a, w) => a + g.measureText(w).width, 0) + sp * (l.length - 1))) + 56), bh = lines.length * lh + 26, y0 = 1160 - (lines.length - 1) * lh / 2;
      g.fillStyle = 'rgba(0,0,0,.62)'; rr(g, cx - bw / 2, y0 - lh / 2 - 13, bw, bh, 22); g.fill();
      const hset = new Set(String(hs || '').split(/\s+/).map(norm).filter(Boolean)); lines.forEach((l, i) => richLine(g, l, hset, cx, y0 + i * lh, rtl, '#fff', hc, 0));
    }
    g.restore();
    if (t < 0.3 && tr === 'flash') { g.fillStyle = 'rgba(255,255,255,' + (0.7 * (1 - t / 0.3)).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, W, 6); const pg = g.createLinearGradient(0, 0, W, 0); pg.addColorStop(0, PAL.cyan); pg.addColorStop(1, PAL.purple); g.fillStyle = pg; g.fillRect(0, 0, W * Math.min(1, Math.max(0, o.gp || 0)), 6);
  }

  function clean(x, cl) {
    x = x || {}; const s = (v, n) => cl(v, n), num = Number(x.num);
    return { tpl: TEMPLATES.includes(x.tpl) ? x.tpl : 'warning', title: s(x.title, 70), hl: s(x.hl, 30), chapter: s(x.chapter, 24), unit: s(x.unit, 14), pose: POSES.includes(x.pose) ? x.pose : 'neutral',
      num: Number.isFinite(num) ? Math.max(0, Math.min(1e9, num)) : 0, items: (Array.isArray(x.items) ? x.items : []).slice(0, 4).map(i => s(i, 34)).filter(Boolean) };
  }
  return { frame, clean, TEMPLATES, POSES };
})();
