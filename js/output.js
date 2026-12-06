/* code·it — output: measures and paints results (values, matrices, printed text, plots). */
(function (G) {
  'use strict';
  const CI = G.CI;
  const PLOT_H = 250, PLOT_MAX_W = 620;

  /* split a long line into pieces that fit `cols` characters */
  function wrap(s, cols) {
    const out = [];
    for (const line of String(s).split('\n')) {
      if (line.length <= cols) { out.push(line); continue; }
      for (let i = 0; i < line.length; i += cols) out.push(line.slice(i, i + cols));
    }
    return out;
  }

  /* how tall each item is; caches the wrapped lines on the item */
  function measure(items, m, maxW) {
    const cols = Math.max(10, Math.floor(maxW / m.cw));
    let h = 0;
    for (const it of items) {
      const lab = it.label ? it.label.length + 1 : 0;
      if (it.t === 'plot') {
        it._w = Math.min(maxW, PLOT_MAX_W);
        it._h = CI.clamp(+it.o.height || PLOT_H, 120, 600);
        it._hh = it._h + m.lh * 0.5;
      } else if (it.t === 'mat') {
        const widths = [];
        for (const r of it.m) r.forEach((s, j) => (widths[j] = Math.max(widths[j] || 0, s.length)));
        it._widths = widths;
        it._hh = Math.max(1, it.m.length) * m.lh + (it.m.length > 1 ? m.lh * 0.3 : 0);
      } else {
        it._lines = wrap(it.s, Math.max(8, cols - lab));
        it._hh = it._lines.length * m.lh;
      }
      it._y = h;
      h += it._hh;
    }
    return h;
  }

  const col = (theme, c) => (c === 'str' ? theme.str : c === 'lit' ? theme.lit : c === 'muted' ? theme.muted
    : c === 'err' ? theme.err : c === 'warn' ? theme.warn : c === 'print' || !c ? theme.text : theme.res);

  function drawMatrix(ctx, it, x, y, theme, m) {
    const rows = it.m.length, cw = m.cw, lh = m.lh;
    let lx = x;
    if (it.label) {
      ctx.fillStyle = theme.muted;
      ctx.fillText(it.label, x, y + ((rows - 1) * lh) / 2 + (rows > 1 ? lh * 0.15 : 0));
      lx += (it.label.length + 1) * cw;
    }
    const inner = it._widths.reduce((s, w) => s + w, 0) + 2 * (it._widths.length - 1);
    const top = y + (lh - m.fs) / 2 - 3, bot = y + rows * lh + (rows > 1 ? lh * 0.3 : 0) - (lh - m.fs) / 2 + 1;
    const bx0 = lx + cw * 0.3, bx1 = lx + cw * (inner + 1.7), tick = cw * 0.45;
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bx0 + tick, top); ctx.lineTo(bx0, top); ctx.lineTo(bx0, bot); ctx.lineTo(bx0 + tick, bot);
    ctx.moveTo(bx1 - tick, top); ctx.lineTo(bx1, top); ctx.lineTo(bx1, bot); ctx.lineTo(bx1 - tick, bot);
    ctx.stroke();
    ctx.fillStyle = theme.res;
    const y0 = y + (rows > 1 ? lh * 0.15 : 0);
    it.m.forEach((r, i) => {
      let cx = lx + cw;
      r.forEach((s, j) => {
        ctx.fillText(s, cx + (it._widths[j] - s.length) * cw, y0 + i * lh);
        cx += (it._widths[j] + 2) * cw;
      });
    });
  }

  /* paints one item with its top-left corner at x, y */
  function draw(ctx, it, x, y, theme, m, dpr) {
    if (it.t === 'plot') {
      const cv = plotCanvas(it, it._w, it._h, theme, dpr, m);
      ctx.drawImage(cv, x, y + m.lh * 0.15, it._w, it._h);
      return;
    }
    if (it.t === 'mat') { drawMatrix(ctx, it, x, y, theme, m); return; }
    let lx = x;
    if (it.label) {
      ctx.fillStyle = theme.muted;
      ctx.fillText(it.label, x, y);
      lx += (it.label.length + 1) * m.cw;
    }
    ctx.fillStyle = col(theme, it.t === 'print' ? it.c || 'print' : it.t === 'err' ? 'err' : it.c);
    it._lines.forEach((line, k) => ctx.fillText(line, lx, y + k * m.lh));
  }

  /* ---------- plots ---------- */
  const cache = new WeakMap();
  function niceStep(span, n) {
    const raw = span / Math.max(1, n), p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
    return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
  }
  const tickLabel = (v) => {
    if (Math.abs(v) < 1e-12) return '0';
    const a = Math.abs(v);
    if (a >= 1e5 || a < 1e-3) return v.toExponential(1).replace('e+', 'e');
    return String(+v.toPrecision(6));
  };
  function quantile(sorted, q) { return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))]; }

  function ranges(item, pw, ph) {
    const o = item.o;
    let x0 = Infinity, x1 = -Infinity;
    const ys = [];
    let wantZero = false, fn = false, data = false;
    for (const s of item.series) {
      if (s.k === 'arrow') { wantZero = true; x0 = Math.min(x0, 0); x1 = Math.max(x1, 0); ys.push(0); }
      if (s.k === 'bar' || s.k === 'hist') wantZero = true;
      if (s.fn) fn = true; else data = true;
      for (let i = 0; !s.fn && i < s.x.length; i++) {
        const x = s.x[i], y = s.y[i];
        if (!isFinite(x) || !isFinite(y)) continue;
        const xe = s.k === 'hist' ? x + s.w : s.k === 'bar' ? x + 0.5 : x, xb = s.k === 'bar' ? x - 0.5 : x;
        if (xb < x0) x0 = xb;
        if (xe > x1) x1 = xe;
        ys.push(y);
      }
    }
    if (o.fx) { x0 = data ? Math.min(x0, o.fx[0]) : o.fx[0]; x1 = data ? Math.max(x1, o.fx[1]) : o.fx[1]; }
    // y values of sampled functions only count inside the visible x range
    for (const s of item.series) {
      if (!s.fn) continue;
      for (let i = 0; i < s.y.length; i++) if (isFinite(s.y[i])) ys.push(s.y[i]);
    }
    if (!isFinite(x0)) { x0 = -1; x1 = 1; }
    ys.sort((a, b) => a - b);
    let y0 = ys.length ? ys[0] : -1, y1 = ys.length ? ys[ys.length - 1] : 1;
    if (fn && ys.length > 20) {
      const q0 = quantile(ys, 0.03), q1 = quantile(ys, 0.97), span = q1 - q0 || 1;
      if (y1 - y0 > span * 4) { y0 = Math.max(y0, q0 - span * 0.6); y1 = Math.min(y1, q1 + span * 0.6); }
    }
    if (wantZero) { y0 = Math.min(y0, 0); y1 = Math.max(y1, 0); }
    if (y0 === y1) { y0 -= 1; y1 += 1; }
    if (x0 === x1) { x0 -= 1; x1 += 1; }
    const padY = (y1 - y0) * 0.07;
    y0 -= wantZero && y0 === 0 ? 0 : padY; y1 += padY;
    if (item.series.some((s) => s.k === 'arrow' || s.k === 'scatter')) { const px = (x1 - x0) * 0.05; x0 -= px; x1 += px; }
    if (o.equal) {
      const sx = (x1 - x0) / pw, sy = (y1 - y0) / ph;
      if (sx > sy) { const c = (y0 + y1) / 2, h = (sx * ph) / 2; y0 = c - h; y1 = c + h; }
      else { const c = (x0 + x1) / 2, h = (sy * pw) / 2; x0 = c - h; x1 = c + h; }
    }
    if (o.xmin !== undefined) x0 = o.xmin;
    if (o.xmax !== undefined) x1 = o.xmax;
    if (o.ymin !== undefined) y0 = o.ymin;
    if (o.ymax !== undefined) y1 = o.ymax;
    return [x0, x1, y0, y1];
  }

  function plotCanvas(item, w, h, theme, dpr, m) {
    const key = theme.label + '|' + w + '|' + h + '|' + dpr;
    const hit = cache.get(item);
    if (hit && hit.key === key) return hit.cv;
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const o = item.o, small = '11px ' + CI.FONT;
    const top = o.title ? 30 : 14, bottom = o.xlabel ? 40 : 26, left = 52, right = 16;
    const pw = Math.max(20, w - left - right), ph = Math.max(20, h - top - bottom);

    c.fillStyle = theme.panel;
    c.strokeStyle = theme.rule;
    c.lineWidth = 1;
    c.beginPath();
    c.roundRect ? c.roundRect(0.5, 0.5, w - 1, h - 1, 6) : c.rect(0.5, 0.5, w - 1, h - 1);
    c.fill(); c.stroke();

    const [x0, x1, y0, y1] = ranges(item, pw, ph);
    const X = (x) => left + ((x - x0) / (x1 - x0)) * pw, Y = (y) => top + ph - ((y - y0) / (y1 - y0)) * ph;

    // grid and ticks
    c.font = small;
    c.lineWidth = 1;
    const sx = niceStep(x1 - x0, pw / 70), sy = niceStep(y1 - y0, ph / 42);
    c.strokeStyle = theme.grid;
    c.fillStyle = theme.muted;
    c.textAlign = 'center'; c.textBaseline = 'top';
    const bars = item.series.find((s) => s.k === 'bar' && s.labels);
    for (let v = Math.ceil(x0 / sx) * sx; v <= x1 + sx * 1e-9; v += sx) {
      const px = Math.round(X(v)) + 0.5;
      c.beginPath(); c.moveTo(px, top); c.lineTo(px, top + ph); c.stroke();
      if (!bars) c.fillText(tickLabel(v), px, top + ph + 6);
    }
    c.textAlign = 'right'; c.textBaseline = 'middle';
    for (let v = Math.ceil(y0 / sy) * sy; v <= y1 + sy * 1e-9; v += sy) {
      const py = Math.round(Y(v)) + 0.5;
      c.beginPath(); c.moveTo(left, py); c.lineTo(left + pw, py); c.stroke();
      c.fillText(tickLabel(v), left - 6, py);
    }
    // axes through zero (or the frame edge)
    c.strokeStyle = theme.axis;
    c.lineWidth = 1.2;
    const ax = x0 <= 0 && x1 >= 0 ? Math.round(X(0)) + 0.5 : left + 0.5;
    const ay = y0 <= 0 && y1 >= 0 ? Math.round(Y(0)) + 0.5 : top + ph + 0.5;
    c.beginPath(); c.moveTo(left, ay); c.lineTo(left + pw, ay); c.moveTo(ax, top); c.lineTo(ax, top + ph); c.stroke();

    // series
    c.save();
    c.beginPath(); c.rect(left, top, pw, ph); c.clip();
    const pal = theme.palette;
    item.series.forEach((s, k) => {
      const color = typeof s.color === 'string' ? s.color : pal[(typeof s.color === 'number' ? s.color : k) % pal.length];
      c.strokeStyle = c.fillStyle = color;
      c.lineWidth = 2.2; c.lineJoin = 'round'; c.lineCap = 'round';
      if (s.k === 'line') {
        c.beginPath();
        let pen = false, py = 0;
        for (let i = 0; i < s.x.length; i++) {
          const x = s.x[i], y = s.y[i];
          if (!isFinite(x) || !isFinite(y)) { pen = false; continue; }
          const qx = X(x), qy = Y(y);
          if (pen && Math.abs(qy - py) > ph * 1.5 && (qy < top || qy > top + ph || py < top || py > top + ph)) pen = false;
          if (pen) c.lineTo(qx, qy); else c.moveTo(qx, qy);
          pen = true; py = qy;
        }
        c.stroke();
      } else if (s.k === 'scatter') {
        c.globalAlpha = 0.85;
        for (let i = 0; i < s.x.length; i++) {
          if (!isFinite(s.x[i]) || !isFinite(s.y[i])) continue;
          c.beginPath(); c.arc(X(s.x[i]), Y(s.y[i]), 3.4, 0, CI.TAU); c.fill();
        }
        c.globalAlpha = 1;
      } else if (s.k === 'bar' || s.k === 'hist') {
        const zero = Y(Math.max(y0, Math.min(y1, 0)));
        for (let i = 0; i < s.x.length; i++) {
          const a = s.k === 'bar' ? X(s.x[i] - 0.36) : X(s.x[i]) + 0.5, b = s.k === 'bar' ? X(s.x[i] + 0.36) : X(s.x[i] + s.w) - 0.5;
          const yy = Y(s.y[i]);
          c.globalAlpha = 0.82;
          c.fillRect(a, Math.min(yy, zero), b - a, Math.abs(zero - yy));
          c.globalAlpha = 1;
        }
      } else if (s.k === 'arrow') {
        for (let i = 0; i < s.x.length; i++) {
          const color2 = typeof s.color === 'string' ? s.color : pal[(k + i) % pal.length];
          c.strokeStyle = c.fillStyle = color2;
          const px0 = X(0), py0 = Y(0), px1 = X(s.x[i]), py1 = Y(s.y[i]);
          const a = Math.atan2(py1 - py0, px1 - px0), L = Math.hypot(px1 - px0, py1 - py0), hd = Math.min(11, L * 0.4);
          c.beginPath(); c.moveTo(px0, py0); c.lineTo(px1 - Math.cos(a) * hd * 0.8, py1 - Math.sin(a) * hd * 0.8); c.stroke();
          c.beginPath();
          c.moveTo(px1, py1);
          c.lineTo(px1 - Math.cos(a - 0.4) * hd, py1 - Math.sin(a - 0.4) * hd);
          c.lineTo(px1 - Math.cos(a + 0.4) * hd, py1 - Math.sin(a + 0.4) * hd);
          c.closePath(); c.fill();
          c.font = small; c.textAlign = 'left'; c.textBaseline = 'bottom';
          c.fillText('(' + tickLabel(s.x[i]) + ', ' + tickLabel(s.y[i]) + ')', px1 + 5, py1 - 3);
        }
      }
    });
    c.restore();

    // bar labels, titles, legend
    c.font = small; c.fillStyle = theme.muted;
    if (bars) {
      c.textAlign = 'center'; c.textBaseline = 'top';
      bars.labels.forEach((lab, i) => { const s = lab.length > 10 ? lab.slice(0, 9) + '…' : lab; c.fillText(s, X(i), top + ph + 6); });
    }
    if (o.xlabel) { c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(o.xlabel, left + pw / 2, h - 5); }
    if (o.ylabel) {
      c.save(); c.translate(12, top + ph / 2); c.rotate(-Math.PI / 2);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.ylabel, 0, 0); c.restore();
    }
    if (o.title) {
      c.font = '600 13px ' + CI.FONT; c.fillStyle = theme.text; c.textAlign = 'center'; c.textBaseline = 'top';
      c.fillText(o.title, left + pw / 2, 9);
    }
    const labeled = item.series.filter((s) => s.label && s.k !== 'arrow');
    if (labeled.length > 1 || (labeled.length === 1 && item.series.length > 1)) {
      c.font = small;
      const lw = Math.min(220, Math.max(...labeled.map((s) => c.measureText(s.label).width)) + 30);
      const lx = left + pw - lw - 6, ly = top + 6, lhh = 16;
      c.globalAlpha = 0.92; c.fillStyle = theme.panel; c.fillRect(lx, ly, lw, labeled.length * lhh + 6); c.globalAlpha = 1;
      c.strokeStyle = theme.rule; c.lineWidth = 1; c.strokeRect(lx + 0.5, ly + 0.5, lw, labeled.length * lhh + 6);
      c.textAlign = 'left'; c.textBaseline = 'middle';
      labeled.forEach((s, i) => {
        const k = item.series.indexOf(s);
        const color = typeof s.color === 'string' ? s.color : pal[(typeof s.color === 'number' ? s.color : k) % pal.length];
        c.fillStyle = color; c.fillRect(lx + 7, ly + 9 + i * lhh, 14, 3);
        c.fillStyle = theme.text; c.fillText(s.label, lx + 26, ly + 11 + i * lhh, lw - 30);
      });
    }
    cache.set(item, { key, cv });
    return cv;
  }

  CI.out = { measure, draw, wrap, col };
})(window);
