/* code·it — editor: lays out and paints the prompt (monospace, from the top-left corner),
   the caret, and the spores each keystroke releases.                                   */
(function (G) {
  'use strict';
  const CI = G.CI, TAU = CI.TAU;
  const FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", "DejaVu Sans Mono", monospace';
  const MASK_DIV = 3;

  CI.createEditor = function (canvas) {
    const ctx = canvas.getContext('2d');
    const mask = document.createElement('canvas');
    const mctx = mask.getContext('2d');
    const noise = CI.makeNoise(0x5eed);

    let W = 0, H = 0, dpr = 1, fs = 16, cw = 9.6, lh = 26, pad = 26, cols = 80;
    let text = '', kinds = new Uint8Array(0), runs = [], L = null;
    let scroll = 0, scrollTarget = 0, maskDirty = true, lastMaskScroll = -1;
    let lastTypeTime = -10;
    const recent = []; // {i, t}
    const spores = [];

    function font() { return fs + 'px ' + FONT; }

    function resize(w, h, ratio) {
      W = w; H = h; dpr = ratio;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      fs = Math.round(CI.clamp(Math.min(W, H) * 0.022, 13, 22));
      ctx.font = font();
      cw = ctx.measureText('M').width || fs * 0.6;
      lh = Math.round(fs * 1.6);
      pad = Math.round(fs * 1.7);
      cols = Math.max(12, Math.floor((W - pad * 2) / cw));
      mask.width = Math.max(1, Math.round(W / MASK_DIV));
      mask.height = Math.max(1, Math.round(H / MASK_DIV));
      maskDirty = true;
    }

    function layout(t) {
      const n = t.length, pos = new Float32Array(2 * (n + 1));
      let col = 0, row = 0;
      for (let i = 0; i < n; i++) {
        const c = t.charCodeAt(i);
        if (c === 10) { pos[2 * i] = pad + col * cw; pos[2 * i + 1] = pad + row * lh; col = 0; row++; continue; }
        const wide = c >= 0xd800 && c <= 0xdbff;
        if (col >= cols || (wide && col >= cols - 1)) { col = 0; row++; }
        pos[2 * i] = pad + col * cw; pos[2 * i + 1] = pad + row * lh;
        col++;
      }
      if (col >= cols) { col = 0; row++; }
      pos[2 * n] = pad + col * cw; pos[2 * n + 1] = pad + row * lh;
      const usable = Math.max(lh, H - pad * 2 - lh);
      return {
        pos, cw, lh, rows: row + 1,
        anchorY: (y) => pad + ((y - pad) % usable),
      };
    }

    function setText(t, k, lay) {
      const grew = t.length > text.length;
      text = t; kinds = k; L = lay;
      runs = [];
      let cur = null;
      for (let i = 0; i < t.length; i++) {
        const c = t.charCodeAt(i);
        if (c === 10 || c === 13) { cur = null; continue; }
        const x = L.pos[2 * i], y = L.pos[2 * i + 1], kd = k[i];
        const isLow = c >= 0xdc00 && c <= 0xdfff;
        if (cur && (y === cur.y && (kd === cur.kind || isLow))) { cur.e = i + 1; continue; }
        cur = { s: i, e: i + 1, x, y, kind: kd };
        runs.push(cur);
      }
      for (const r of runs) r.str = t.slice(r.s, r.e).replace(/\t/g, ' ');
      if (!grew) recent.length = 0;
      maskDirty = true;
    }

    // text colours: palette pulled towards white so the prompt stays legible
    function tc(pal, t, a, w) {
      const c = CI.palRGB(pal, t), k = w === undefined ? 0.45 : w;
      return 'rgba(' + (((c[0] * (1 - k) + k) * 255) | 0) + ',' + (((c[1] * (1 - k) + k) * 255) | 0) + ',' +
        (((c[2] * (1 - k) + k) * 255) | 0) + ',' + a + ')';
    }

    function caretXY(i) {
      if (!L) return [pad, pad];
      const j = Math.min(i, text.length);
      return [L.pos[2 * j], L.pos[2 * j + 1] - scroll];
    }

    function noteTyped(i0, i1, time) {
      lastTypeTime = time;
      for (let i = i0; i < i1; i++) recent.push({ i, t: time });
      while (recent.length > 40) recent.shift();
    }

    function emit(i, count, pal) {
      if (!L) return;
      const [x, y] = caretXY(i);
      for (let k = 0; k < count && spores.length < 700; k++) {
        const a = Math.random() * TAU, s = Math.random() * 1.6;
        spores.push({
          x: x + cw * 0.5, y: y + lh * 0.5, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.3,
          life: 0, max: 1.2 + Math.random() * 2, size: 0.6 + Math.random() * 1.6,
          c: tc(pal, Math.random(), 1, 0.2),
        });
      }
    }

    function drawMask() {
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.globalCompositeOperation = 'source-over';
      mctx.fillStyle = '#000';
      mctx.fillRect(0, 0, mask.width, mask.height);
      mctx.setTransform(1 / MASK_DIV, 0, 0, 1 / MASK_DIV, 0, 0);
      mctx.font = font();
      mctx.textBaseline = 'top';
      mctx.fillStyle = '#fff';
      mctx.shadowColor = '#fff';
      mctx.shadowBlur = 7;
      const yo = (lh - fs) / 2 - scroll;
      for (const r of runs) {
        const y = r.y + yo;
        if (y < -lh || y > H + lh) continue;
        mctx.fillText(r.str, r.x, y);
      }
      mctx.shadowBlur = 0;
      maskDirty = false;
      lastMaskScroll = scroll;
    }

    function render(time, dt, pal, caret) {
      // keep the caret in view
      if (L) {
        const cy = L.pos[2 * Math.min(caret, text.length) + 1];
        if (cy + lh + pad > scrollTarget + H) scrollTarget = cy + lh + pad - H;
        if (cy - pad < scrollTarget) scrollTarget = Math.max(0, cy - pad);
      }
      scroll += (scrollTarget - scroll) * Math.min(1, dt * 8);
      if (Math.abs(scroll - scrollTarget) < 0.3) scroll = scrollTarget;
      if (Math.abs(scroll - lastMaskScroll) > 0.5) maskDirty = true;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // spores drift on a slow noise wind
      ctx.globalCompositeOperation = 'lighter';
      for (let k = spores.length - 1; k >= 0; k--) {
        const p = spores[k];
        p.life += dt;
        if (p.life >= p.max) { spores.splice(k, 1); continue; }
        const a = noise(p.x * 0.004, p.y * 0.004 + time * 0.08) * TAU * 2;
        p.vx = (p.vx + Math.cos(a) * 0.06) * 0.985;
        p.vy = (p.vy + Math.sin(a) * 0.06 - 0.012) * 0.985;
        p.x += p.vx; p.y += p.vy;
        ctx.globalAlpha = (1 - p.life / p.max) * 0.85;
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      ctx.font = font();
      ctx.textBaseline = 'top';
      ctx.lineJoin = 'round';
      const yo = (lh - fs) / 2 - scroll;
      const tt = time * 0.035;
      let gRow = -1, grad = null;
      for (const r of runs) {
        const y = r.y + yo;
        if (y < -lh || y > H) continue;
        const rowT = r.y / lh * 0.045;
        let fill, glow = 0;
        switch (r.kind) {
          case 1: fill = tc(pal, rowT + tt + 0.15, 1, 0.3); glow = 12; break;
          case 2: fill = tc(pal, rowT + tt + 0.55, 1, 0.35); glow = 8; break;
          case 3: fill = tc(pal, rowT + tt + 0.3, 0.95, 0.4); break;
          case 4: fill = tc(pal, rowT + tt + 0.75, 0.9, 0.35); break;
          case 6: fill = tc(pal, rowT + tt + 0.15, 0.65 + 0.35 * Math.sin(time * 6), 0.3); glow = 6; break;
          default:
            if (gRow !== r.y) {
              gRow = r.y;
              grad = ctx.createLinearGradient(pad, 0, W - pad, 0);
              for (let s = 0; s <= 4; s++) grad.addColorStop(s / 4, tc(pal, rowT - tt + s * 0.16, 0.93, 0.5));
            }
            fill = grad;
        }
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(r.x - 2, y - (lh - fs) / 2 + 2, (r.e - r.s) * cw + 4, lh - 4);
        ctx.lineWidth = 3.6;
        ctx.strokeStyle = 'rgba(0,0,0,0.62)';
        ctx.strokeText(r.str, r.x, y);
        if (glow) { ctx.shadowBlur = glow; ctx.shadowColor = typeof fill === 'string' ? fill : '#fff'; }
        ctx.fillStyle = fill;
        ctx.fillText(r.str, r.x, y);
        if (glow) ctx.shadowBlur = 0;
      }

      // freshly typed glyphs flare up
      if (recent.length && L) {
        ctx.globalCompositeOperation = 'lighter';
        for (const q of recent) {
          const age = time - q.t;
          if (age > 0.9 || q.i >= text.length) continue;
          const ch = text[q.i];
          if (ch === '\n' || ch === ' ') continue;
          const a = 1 - age / 0.9;
          ctx.shadowBlur = 18 * a;
          ctx.shadowColor = tc(pal, q.i * 0.07 + tt, 1, 0.2);
          ctx.fillStyle = tc(pal, q.i * 0.07 + tt, a * 0.8, 0.6);
          ctx.fillText(ch, L.pos[2 * q.i], L.pos[2 * q.i + 1] + yo);
        }
        ctx.shadowBlur = 0;
        ctx.globalCompositeOperation = 'source-over';
      }

      // caret
      const [cx, cyS] = caretXY(caret);
      const since = time - lastTypeTime;
      const blink = since < 0.7 ? 1 : 0.5 + 0.5 * Math.cos((since - 0.7) * 4.2);
      ctx.shadowBlur = 10;
      ctx.shadowColor = tc(pal, tt * 3, 1, 0.3);
      ctx.fillStyle = tc(pal, tt * 3, 0.25 + 0.75 * blink, 0.4);
      ctx.fillRect(cx, cyS + lh * 0.1, Math.max(2, cw * 0.14), lh * 0.8);
      ctx.shadowBlur = 0;

      if (maskDirty) { drawMask(); return true; }
      return false;
    }

    return {
      resize, layout, setText, render, emit, noteTyped, caretXY, mask,
      get lineHeight() { return lh; },
      get charWidth() { return cw; },
    };
  };
})(window);
