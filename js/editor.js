/* code·it — editor: paints the code on a canvas from the top-left corner (monospace, char wrap),
   with syntax colours, results to the right of each statement, and blocks (matrices, plots,
   printed text) that open below it with a smooth animation.                              */
(function (G) {
  'use strict';
  const CI = G.CI, TAU = CI.TAU;

  CI.createEditor = function (canvas) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1, fs = 15, cw = 9, lh = 24, pad = 26, cols = 80;
    let theme = CI.THEMES.claro, font = '', fontI = '';
    let text = '', toks = [], runs = [];
    let cx = new Float32Array(1), crow = new Int32Array(1), rows = [{ s: 0, e: 0, line: 0 }], lastRow = [0], lineRight = [0];
    let rowY = new Float32Array(1), contentH = 0;
    let outputs = new Map(), gaps = new Map();
    let scroll = 0, scrollTarget = 0, follow = true;
    let caret = 0, selS = 0, selE = 0, match = null, lastTypeTime = -10;
    const recent = [], ripples = [];
    const metrics = () => ({ cw, lh, fs });

    function resize(w, h, ratio) {
      W = w; H = h; dpr = ratio;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      fs = Math.round(CI.clamp(Math.min(W, H) * 0.02, 13, 18));
      font = fs + 'px ' + CI.FONT; fontI = 'italic ' + font;
      ctx.font = font;
      cw = ctx.measureText('M').width || fs * 0.6;
      lh = Math.round(fs * 1.7);
      pad = Math.round(Math.max(fs * 1.6, Math.min(W * 0.04, 56)));
      cols = Math.max(16, Math.floor((W - pad * 2) / cw));
      layout();
      remeasure();
    }

    const countNl = (s, a, b) => { let c = 0; for (let i = a; i < b; i++) if (s.charCodeAt(i) === 10) c++; return c; };

    function setText(t, tokens) {
      // keep the open blocks attached to their lines when lines are added or removed above them
      let p = 0;
      const m = Math.min(t.length, text.length);
      while (p < m && t.charCodeAt(p) === text.charCodeAt(p)) p++;
      const delta = countNl(t, 0, t.length) - countNl(text, 0, text.length);
      if (delta) {
        const pl = countNl(text, 0, p), next = new Map();
        for (const [ln, g] of gaps) {
          const nl = ln > pl ? Math.max(pl, ln + delta) : ln;
          if (!next.has(nl) || next.get(nl) < g) next.set(nl, g);
        }
        gaps = next;
      }
      if (t.length < text.length) recent.length = 0;
      text = t; toks = tokens;
      layout();
    }

    function layout() {
      const n = text.length;
      cx = new Float32Array(n + 1); crow = new Int32Array(n + 1);
      rows = []; lastRow = []; lineRight = [];
      let col = 0, row = 0, line = 0, rs = 0;
      for (let i = 0; i < n; i++) {
        const c = text.charCodeAt(i);
        if (c !== 10 && col >= cols) { rows.push({ s: rs, e: i, line }); row++; col = 0; rs = i; }
        cx[i] = pad + col * cw; crow[i] = row;
        if (c === 10) {
          rows.push({ s: rs, e: i, line }); lastRow[line] = row; lineRight[line] = Math.max(lineRight[line] || 0, pad + col * cw);
          row++; col = 0; rs = i + 1; line++;
          continue;
        }
        col++;
        lineRight[line] = Math.max(lineRight[line] || 0, pad + col * cw);
      }
      if (col >= cols && n > 0) { rows.push({ s: rs, e: n, line }); row++; col = 0; rs = n; }
      cx[n] = pad + col * cw; crow[n] = row;
      rows.push({ s: rs, e: n, line }); lastRow[line] = row;
      if (lineRight[line] === undefined) lineRight[line] = pad + col * cw;
      rowY = new Float32Array(rows.length);
      // coloured runs, cut at row breaks
      runs = [];
      for (const tk of toks) {
        if (tk.t === 'ws' || tk.t === 'nl') continue;
        let a = tk.s;
        while (a < tk.e) {
          const r = crow[a];
          let b = a;
          while (b < tk.e && crow[b] === r && text.charCodeAt(b) !== 10) b++;
          if (b > a) runs.push({ row: r, x: cx[a], s: text.slice(a, b).replace(/\t/g, ' '), c: tk.c });
          a = b;
          while (a < tk.e && text.charCodeAt(a) === 10) a++;
        }
      }
    }

    /* outputs: Map line → { inline, block: [items], dim, err, errDim, indent } */
    function setOutputs(map) { outputs = map; remeasure(); }
    function remeasure() {
      const m = metrics();
      for (const o of outputs.values()) {
        o.x = pad + Math.min(o.indent || 0, 24) * cw + cw * 1.2;
        o.h = o.block && o.block.length ? CI.out.measure(o.block, m, Math.max(120, W - o.x - pad)) + lh * 0.45 : 0;
      }
    }

    function setCaret(c, s, e, mt) {
      if (c !== caret || s !== selS || e !== selE) follow = true;
      caret = c; selS = s; selE = e; match = mt;
    }
    function setTheme(t) { theme = t; }
    function scrollBy(dy) { follow = false; scrollTarget = CI.clamp(scrollTarget + dy, 0, Math.max(0, contentH - H)); }

    function noteTyped(i0, i1, time) {
      lastTypeTime = time;
      for (let i = i0; i < i1; i++) recent.push({ i, t: time, c: theme.flash[(i * 7) % theme.flash.length] });
      while (recent.length > 40) recent.shift();
      const j = Math.max(0, Math.min(text.length, i1 - 1));
      ripples.push({ i: j, t: time });
      if (ripples.length > 12) ripples.shift();
    }

    /* geometry */
    function indexAt(x, y) {
      const yy = y + scroll;
      let r = 0;
      while (r + 1 < rows.length && rowY[r + 1] <= yy) r++;
      return nearestInRow(r, x);
    }
    function nearestInRow(r, x) {
      const row = rows[r];
      let best = row.s, bd = Infinity;
      for (let i = row.s; i <= row.e; i++) {
        const d = Math.abs(cx[i] - x);
        if (d < bd) { bd = d; best = i; }
      }
      return best;
    }
    function moveVertical(i, dir, goalX) {
      const r = crow[Math.min(i, text.length)] + dir;
      if (r < 0) return 0;
      if (r >= rows.length) return text.length;
      return nearestInRow(r, goalX);
    }
    const caretX = (i) => cx[Math.min(i, text.length)];
    const inlineRoom = (ln) => Math.floor((W - pad * 0.5 - ((lineRight[ln] || pad) + cw * 2)) / cw) - 2;
    const lineOfIndex = (i) => rows[crow[Math.min(i, text.length)]].line;

    /* ---------- frame ---------- */
    function render(time, dt) {
      // animate the space under each statement towards its block's height
      const k = Math.min(1, dt * 14);
      for (const [ln, o] of outputs) {
        const g = gaps.get(ln) || 0, T = o.h || 0;
        const ng = Math.abs(T - g) < 0.5 ? T : g + (T - g) * k;
        if (ng > 0) gaps.set(ln, ng); else gaps.delete(ln);
      }
      for (const [ln, g] of gaps) {
        if (outputs.has(ln) && outputs.get(ln).h) continue;
        const ng = g * (1 - k);
        if (ng < 0.5) gaps.delete(ln); else gaps.set(ln, ng);
      }
      let y = pad;
      for (let r = 0; r < rows.length; r++) {
        rowY[r] = y;
        y += lh;
        const ln = rows[r].line;
        if (lastRow[ln] === r && gaps.has(ln)) y += gaps.get(ln);
      }
      contentH = y + pad;

      if (follow) {
        const cr = crow[Math.min(caret, text.length)], cy = rowY[cr], ln = rows[cr].line;
        let bottom = cy + lh + pad;
        const o = outputs.get(ln);
        if (o && o.h && lastRow[ln] === cr && o.h + lh * 2 < H - pad * 2) bottom += Math.max(o.h, gaps.get(ln) || 0);
        if (bottom > scrollTarget + H) scrollTarget = bottom - H;
        if (cy - pad < scrollTarget) scrollTarget = Math.max(0, cy - pad);
      }
      scrollTarget = CI.clamp(scrollTarget, 0, Math.max(0, contentH - H));
      scroll += (scrollTarget - scroll) * Math.min(1, dt * 10);
      if (Math.abs(scroll - scrollTarget) < 0.3) scroll = scrollTarget;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, W, H);
      const yo = (lh - fs) / 2 - scroll;
      const vis = (r) => rowY[r] - scroll > -lh && rowY[r] - scroll < H;

      // current line, selection, matching brackets
      const cr = crow[Math.min(caret, text.length)];
      if (selS === selE) {
        ctx.globalAlpha = theme.dark ? 0.05 : 0.045;
        ctx.fillStyle = theme.text;
        ctx.fillRect(0, rowY[cr] - scroll, W, lh);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = theme.sel;
        for (let r = crow[selS]; r <= crow[Math.min(selE, text.length)]; r++) {
          if (!vis(r)) continue;
          const a = Math.max(selS, rows[r].s), b = Math.min(selE, rows[r].e);
          const x1 = b < selE && rows[r].e < text.length && text.charCodeAt(rows[r].e) === 10 ? cx[b] + cw * 0.5 : cx[b];
          ctx.fillRect(cx[a], rowY[r] - scroll + 1, Math.max(2, x1 - cx[a]), lh - 2);
        }
      }
      if (match) {
        ctx.fillStyle = match[1] < 0 ? 'rgba(220,50,47,0.25)' : theme.match;
        for (const i of match) if (i >= 0) ctx.fillRect(cx[i] - 1, rowY[crow[i]] - scroll + 3, cw + 2, lh - 6);
      }

      // keystroke rings
      for (let q = ripples.length - 1; q >= 0; q--) {
        const p = ripples[q], age = time - p.t;
        if (age > 0.6 || p.i > text.length) { ripples.splice(q, 1); continue; }
        ctx.beginPath();
        ctx.arc(cx[p.i] + cw / 2, rowY[crow[p.i]] - scroll + lh / 2, 5 + age * 46, 0, TAU);
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = (1 - age / 0.6) * 0.28;
        ctx.strokeStyle = theme.text;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // code
      ctx.textBaseline = 'top';
      ctx.font = font;
      for (const r of runs) {
        if (!vis(r.row)) continue;
        if (r.c === 'com') ctx.font = fontI;
        ctx.fillStyle = theme[r.c] || (r.c === 'punc' ? theme.op : r.c === 'bad' ? theme.err : theme.text);
        ctx.fillText(r.s, r.x, rowY[r.row] + yo);
        if (r.c === 'com') ctx.font = font;
      }
      if (!text.length) {
        ctx.globalAlpha = 0.75;
        ctx.font = fontI; ctx.fillStyle = theme.com;
        ctx.fillText('// escreva javascript:  sqrt(2) · [1, 2] · plot(sin, -pi, pi)', pad + cw * 1.5, rowY[0] + yo);
        ctx.font = font; ctx.globalAlpha = 1;
      }

      // freshly typed glyphs flash in colour
      for (const q of recent) {
        const age = time - q.t;
        if (age > 0.55 || q.i >= text.length) continue;
        const ch = text[q.i];
        if (ch === '\n' || ch === ' ') continue;
        ctx.globalAlpha = 1 - age / 0.55;
        ctx.fillStyle = q.c;
        ctx.fillText(ch, cx[q.i], rowY[crow[q.i]] + yo);
      }
      ctx.globalAlpha = 1;

      drawOutputs(time, yo);

      // caret
      const since = time - lastTypeTime;
      const blink = since < 0.6 ? 1 : 0.5 + 0.5 * Math.cos((since - 0.6) * 4.4);
      ctx.globalAlpha = 0.25 + 0.75 * blink;
      ctx.fillStyle = theme.caret;
      ctx.fillRect(cx[Math.min(caret, text.length)], rowY[cr] - scroll + lh * 0.14, Math.max(2, cw * 0.13), lh * 0.72);
      ctx.globalAlpha = 1;
    }

    function drawOutputs(time, yo) {
      const m = metrics();
      for (const [ln, o] of outputs) {
        const r = lastRow[ln];
        if (r === undefined) continue;
        const rowTop = rowY[r] - scroll;
        // inline: result to the right of the statement
        const inl = o.err ? { t: 'err', s: o.err } : o.inline;
        if (inl && rowTop > -lh && rowTop < H) {
          const prefix = inl.t === 'err' ? '✗ ' : inl.t === 'print' ? '› ' : inl.c === 'muted' ? '' : '= ';
          const str = inl.s;
          let x = Math.max(lineRight[ln] + cw * 2.5, pad + cw * Math.min(26, Math.round(cols * 0.5)));
          const need = (prefix.length + str.length) * cw;
          if (x + need > W - pad * 0.5) x = Math.max(lineRight[ln] + cw * 2, W - pad * 0.5 - need);
          ctx.globalAlpha = (inl.t === 'err' ? (o.errDim ? 0.45 : 1) : o.dim ? 0.38 : 1) * fadeIn(o, time);
          ctx.fillStyle = theme.muted;
          ctx.fillText(prefix, x, rowTop + (lh - fs) / 2);
          ctx.fillStyle = inl.t === 'err' ? theme.err : CI.out.col(theme, inl.t === 'print' ? inl.c || 'print' : inl.c);
          const room = Math.floor((W - pad * 0.3 - x) / cw) - prefix.length;
          ctx.fillText(str.length > room ? str.slice(0, Math.max(1, room - 1)) + '…' : str, x + prefix.length * cw, rowTop + (lh - fs) / 2);
          ctx.globalAlpha = 1;
        }
        // block: below the statement
        const g = gaps.get(ln) || 0;
        if (!o.block || !o.block.length || g < 1) continue;
        const top = rowTop + lh;
        if (top > H || top + g < 0) continue;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, top, W, g); ctx.clip();
        ctx.globalAlpha = (o.dim ? 0.38 : 1) * fadeIn(o, time);
        ctx.fillStyle = theme.rule;
        ctx.fillRect(o.x - cw * 0.85, top + 2, 2, Math.max(0, o.h - lh * 0.45 - 2));
        for (const it of o.block) {
          const iy = top + lh * 0.12 + it._y;
          if (iy > H || iy + it._hh < 0) continue;
          CI.out.draw(ctx, it, o.x, iy + (lh - fs) / 2, theme, m, dpr);
        }
        ctx.restore();
      }
    }
    function fadeIn(o, time) {
      if (o.born === undefined) o.born = time;
      return Math.min(1, (time - o.born) / 0.18);
    }

    return {
      resize, setText, setOutputs, setCaret, setTheme, render, noteTyped, indexAt, moveVertical,
      caretX, lineOfIndex, scrollBy, inlineRoom,
      get lineHeight() { return lh; }, get charWidth() { return cw; },
    };
  };
})(window);
