/* code·it — editor: lays out and paints the prompt in ink on paper (monospace, from the
   top-left corner). Words carry the colour of the motif they planted.                 */
(function (G) {
  'use strict';
  const CI = G.CI, TAU = CI.TAU;
  const FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", "DejaVu Sans Mono", monospace';
  const NAMES = CI.COLOR_NAMES;
  const ACCENTS = ['red', 'blue', 'yellow', 'green', 'pink', 'orange', 'violet', 'teal'];

  CI.createEditor = function (canvas) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1, fs = 16, cw = 9.6, lh = 26, pad = 26, cols = 80;
    let text = '', runs = [], L = null;
    let scroll = 0, scrollTarget = 0, lastTypeTime = -10;
    const recent = [], ripples = [];

    const font = () => fs + 'px ' + FONT;

    function resize(w, h, ratio) {
      W = w; H = h; dpr = ratio;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      fs = Math.round(CI.clamp(Math.min(W, H) * 0.022, 13, 21));
      ctx.font = font();
      cw = ctx.measureText('M').width || fs * 0.6;
      lh = Math.round(fs * 1.6);
      pad = Math.round(fs * 1.7);
      cols = Math.max(12, Math.floor((W - pad * 2) / cw));
    }

    function layout(t) {
      const n = t.length, pos = new Float32Array(2 * (n + 1)), right = new Float32Array(n + 1);
      let col = 0, row = 0, maxX = 0;
      for (let i = 0; i < n; i++) {
        right[i] = maxX;
        const c = t.charCodeAt(i);
        if (c === 10) { pos[2 * i] = pad + col * cw; pos[2 * i + 1] = pad + row * lh; col = 0; row++; continue; }
        const wide = c >= 0xd800 && c <= 0xdbff;
        if (col >= cols || (wide && col >= cols - 1)) { col = 0; row++; }
        pos[2 * i] = pad + col * cw; pos[2 * i + 1] = pad + row * lh;
        col++;
        maxX = Math.max(maxX, pad + col * cw);
      }
      right[n] = maxX;
      if (col >= cols) { col = 0; row++; }
      pos[2 * n] = pad + col * cw; pos[2 * n + 1] = pad + row * lh;
      return {
        pos, cw, lh, rows: row + 1,
        // the area the text occupies up to a given character (plus room for the rest of the line)
        textBox: (end) => ({ x: Math.min(W, Math.max(right[end] + cw * 10, W * 0.28)), y: pos[2 * Math.min(end, n) + 1] + lh * 3 }),
      };
    }

    function setText(t, kinds, colors, lay) {
      if (t.length <= text.length) recent.length = 0;
      text = t; L = lay;
      runs = [];
      let cur = null;
      for (let i = 0; i < t.length; i++) {
        const c = t.charCodeAt(i);
        if (c === 10 || c === 13) { cur = null; continue; }
        const y = L.pos[2 * i + 1], kd = kinds[i], col = colors[i];
        const isLow = c >= 0xdc00 && c <= 0xdfff;
        if (cur && y === cur.y && ((kd === cur.kind && col === cur.color) || isLow)) { cur.e = i + 1; continue; }
        cur = { s: i, e: i + 1, x: L.pos[2 * i], y, kind: kd, color: col };
        runs.push(cur);
      }
      for (const r of runs) {
        r.str = t.slice(r.s, r.e).replace(/\t/g, ' ');
        r.name = r.color >= 0 ? NAMES[r.color] : null;
      }
    }

    function caretXY(i) {
      if (!L) return [pad, pad];
      const j = Math.min(i, text.length);
      return [L.pos[2 * j], L.pos[2 * j + 1] - scroll];
    }

    function noteTyped(i0, i1, time) {
      lastTypeTime = time;
      for (let i = i0; i < i1; i++) recent.push({ i, t: time, c: ACCENTS[(i * 7) % ACCENTS.length] });
      while (recent.length > 40) recent.shift();
      const [x, y] = caretXY(Math.max(0, i1 - 1));
      ripples.push({ x: x + cw * 0.5, y: y + scroll + lh * 0.5, t: time });
      if (ripples.length > 12) ripples.shift();
    }

    function render(time, dt, caret) {
      if (L) {
        const cy = L.pos[2 * Math.min(caret, text.length) + 1];
        if (cy + lh + pad > scrollTarget + H) scrollTarget = cy + lh + pad - H;
        if (cy - pad < scrollTarget) scrollTarget = Math.max(0, cy - pad);
      }
      scroll += (scrollTarget - scroll) * Math.min(1, dt * 8);
      if (Math.abs(scroll - scrollTarget) < 0.3) scroll = scrollTarget;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // a thin ink ring answers each keystroke
      for (let k = ripples.length - 1; k >= 0; k--) {
        const p = ripples[k], age = time - p.t;
        if (age > 0.7) { ripples.splice(k, 1); continue; }
        ctx.beginPath();
        ctx.arc(p.x, p.y - scroll, 6 + age * 55, 0, TAU);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(22,22,22,' + (1 - age / 0.7) * 0.3 + ')';
        ctx.stroke();
      }

      ctx.font = font();
      ctx.textBaseline = 'top';
      const yo = (lh - fs) / 2 - scroll;
      for (const r of runs) {
        const y = r.y + yo;
        if (y < -lh || y > H) continue;
        const width = (r.e - r.s) * cw;
        ctx.fillStyle = 'rgba(247,243,234,0.86)';
        ctx.fillRect(r.x - 2, y - (lh - fs) / 2 + 2, width + 4, lh - 4);
        let fill = 'rgba(22,22,22,0.88)', line = null;
        switch (r.kind) {
          case 1: fill = CI.TEXT_COLORS[r.name] || fill; line = r.name; break;
          case 7: line = r.name; break;
          case 2: fill = CI.TEXT_COLORS.violet; break;
          case 3: fill = r.name ? CI.TEXT_COLORS[r.name] : 'rgba(22,22,22,0.55)'; break;
          case 4: fill = r.name ? CI.TEXT_COLORS[r.name] : 'rgba(22,22,22,0.55)'; break;
          case 6: fill = 'rgba(22,22,22,' + (0.5 + 0.4 * Math.sin(time * 6)) + ')'; break;
          default: break;
        }
        ctx.fillStyle = fill;
        ctx.fillText(r.str, r.x, y);
        if (line && CI.COLORS[line]) {
          ctx.fillStyle = line === 'white' ? CI.INK : CI.COLORS[line];
          ctx.fillRect(r.x, y + fs + 2, width, Math.max(2, fs * 0.13));
        }
      }

      // freshly typed glyphs flash in colour, then settle into ink
      if (recent.length && L) {
        for (const q of recent) {
          const age = time - q.t;
          if (age > 0.6 || q.i >= text.length) continue;
          const ch = text[q.i];
          if (ch === '\n' || ch === ' ') continue;
          ctx.globalAlpha = 1 - age / 0.6;
          ctx.fillStyle = CI.TEXT_COLORS[q.c];
          ctx.fillText(ch, L.pos[2 * q.i], L.pos[2 * q.i + 1] + yo);
        }
        ctx.globalAlpha = 1;
      }

      const [cx, cyS] = caretXY(caret);
      const since = time - lastTypeTime;
      const blink = since < 0.7 ? 1 : 0.5 + 0.5 * Math.cos((since - 0.7) * 4.2);
      ctx.fillStyle = 'rgba(22,22,22,' + (0.2 + 0.8 * blink) + ')';
      ctx.fillRect(cx, cyS + lh * 0.1, Math.max(2, cw * 0.14), lh * 0.8);
    }

    return {
      resize, layout, setText, render, noteTyped, caretXY,
      get lineHeight() { return lh; },
      get charWidth() { return cw; },
    };
  };
})(window);
