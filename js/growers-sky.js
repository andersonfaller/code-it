/* code·it — growers, part 2: sky and weather */
(function (G) {
  'use strict';
  const CI = G.CI, GR = CI.growers, D = CI.draw, TAU = CI.TAU, PI = Math.PI;
  const { cos, sin, max, round, abs } = Math;

  /* sun: corona, wavy rays, concentric discs */
  GR.sun = function* (ctx, e) {
    const R = e.R, S = e.S * R.range(0.5, 0.8), hue = R();
    const rays = e.n ? CI.clamp(round(e.n), 3, 180) : R.int(36, 120);
    const wig = R.range(2, 7), wamp = R.range(0.01, 0.05);
    ctx.globalCompositeOperation = 'lighter';
    D.glow(ctx, e.x, e.y, S * 1.7, e.rgb(hue + 0.05), 0.32);
    yield;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU + R.range(-0.01, 0.01);
      const L = S * (0.55 + (i % 2 ? 0.35 : 0.85) * R.range(0.7, 1.1));
      const r0 = S * 0.4;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = i % 2 ? 1 : 1.8;
      ctx.strokeStyle = e.col(hue + (i / rays) * 0.4, 0.55);
      ctx.beginPath();
      for (let s = 0; s <= 24; s++) {
        const t = s / 24, r = r0 + L * t;
        const aa = a + sin(t * wig * PI) * wamp * (1 - t * 0.3);
        const x = e.x + cos(aa) * r, y = e.y + sin(aa) * r;
        s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      if (i % 3 === 0) yield;
    }
    for (let k = 9; k > 0; k--) {
      ctx.globalCompositeOperation = 'source-over';
      D.disc(ctx, e.x, e.y, (S * 0.38 * k) / 9, e.col(hue + k * 0.07, 1, 1.05));
      yield;
    }
  };

  /* moon: halo rings, banded disc, shadow, craters */
  GR.moon = function* (ctx, e) {
    const R = e.R, S = e.S * R.range(0.3, 0.5), hue = R();
    const dir = R.sign(), phase = R.range(0.35, 1.25);
    for (let k = 1; k <= 7; k++) {
      ctx.globalCompositeOperation = 'lighter';
      D.circle(ctx, e.x, e.y, S * (1 + k * 0.32), e.col(hue + 0.6 + k * 0.05, 0.22 / k + 0.04), 1);
      yield;
    }
    ctx.globalCompositeOperation = 'lighter';
    D.glow(ctx, e.x, e.y, S * 2.6, e.rgb(hue + 0.6), 0.25);
    yield;
    for (let b = 0; b < 6; b++) {
      ctx.save();
      ctx.beginPath(); ctx.arc(e.x, e.y, S, 0, TAU); ctx.clip();
      ctx.globalCompositeOperation = 'source-over';
      D.disc(ctx, e.x, e.y, S * (1 - b * 0.15), e.col(hue + 0.6 + b * 0.05, 0.95, 1.25));
      if (b === 5) {
        for (let c = 0; c < R.int(5, 11); c++) {
          const a = R() * TAU, r = S * R() * 0.8;
          D.circle(ctx, e.x + cos(a) * r, e.y + sin(a) * r, S * R.range(0.04, 0.14), 'rgba(0,0,0,0.18)', 1.2);
        }
        D.disc(ctx, e.x + dir * S * phase, e.y - S * 0.15, S * 0.98, 'rgba(4,4,14,0.9)');
      }
      ctx.restore();
      yield;
    }
  };

  /* stars: twinkling points, sparkles and a few constellations */
  GR.stars = function* (ctx, e) {
    const R = e.R, hue = R();
    const N = e.n ? CI.clamp(round(e.n), 3, 400) : R.int(40, 140);
    const sky = e.place === 'sky';
    const pts = [];
    for (let i = 0; i < N; i++) {
      let x, y;
      if (sky) { x = R() * e.W.w; y = R() * e.W.h * 0.65; }
      else { const a = R() * TAU, r = e.S * Math.sqrt(R()); x = e.x + cos(a) * r; y = e.y + sin(a) * r; }
      const mag = R() ** 3;
      ctx.globalCompositeOperation = 'lighter';
      D.disc(ctx, x, y, 0.5 + mag * 1.8, e.col(hue + R() * 0.3, 0.6 + 0.4 * mag, 1.4));
      if (mag > 0.45) {
        const L = 4 + mag * e.S * 0.07;
        ctx.lineWidth = 0.7;
        ctx.strokeStyle = e.col(hue + 0.15, 0.55, 1.3);
        D.seg(ctx, x - L, y, x + L, y);
        D.seg(ctx, x, y - L, x, y + L);
        D.glow(ctx, x, y, L * 1.2, e.rgb(hue + 0.1, 1.2), 0.35);
      }
      pts.push([x, y]);
      if (i % 4 === 0) yield;
    }
    const groups = R.int(1, 3);
    for (let g = 0; g < groups && pts.length > 6; g++) {
      let cur = pts[R.int(0, pts.length - 1)];
      const used = new Set([cur]);
      for (let k = 0; k < R.int(3, 7); k++) {
        let best = null, bd = Infinity;
        for (const p of pts) {
          if (used.has(p)) continue;
          const d = (p[0] - cur[0]) ** 2 + (p[1] - cur[1]) ** 2;
          if (d < bd) { bd = d; best = p; }
        }
        if (!best) break;
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineWidth = 0.6;
        ctx.strokeStyle = e.col(hue + 0.3, 0.3, 1.2);
        D.seg(ctx, cur[0], cur[1], best[0], best[1]);
        used.add(best); cur = best;
        yield;
      }
    }
  };

  /* aurora: curtains of light hanging from a noisy line */
  GR.aurora = function* (ctx, e) {
    const R = e.R, hue = R(), off = (e.seed % 1000) * 0.11;
    const span = e.S * R.range(1.2, 2.4);
    const x0 = e.x - span, x1 = e.x + span, amp = e.S * 0.35, len = e.S * R.range(0.6, 1.3);
    let i = 0;
    for (let x = x0; x <= x1; x += 2.5, i++) {
      const t = (x - x0) / (x1 - x0);
      const n = e.W.noise(x * 0.003 + off, 0.5), n2 = e.W.noise(x * 0.011 + off, 3.7);
      const y = e.y + n * amp + n2 * amp * 0.3;
      const env = Math.sqrt(sin(PI * t));
      const L = len * (0.4 + 0.6 * (e.W.noise(x * 0.02 + off, 9.1) + 1) * 0.5) * env;
      if (L > 2) {
        const g = ctx.createLinearGradient(x, y, x, y + L);
        const c1 = e.rgb(hue + t * 0.3 + n * 0.2), c2 = e.rgb(hue + 0.25 + t * 0.3);
        g.addColorStop(0, 'rgba(' + c1 + ',0)');
        g.addColorStop(0.12, 'rgba(' + c1 + ',' + 0.32 * env + ')');
        g.addColorStop(1, 'rgba(' + c2 + ',0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = g;
        D.seg(ctx, x, y, x, y + L);
      }
      if (i % 4 === 0) yield;
    }
  };

  /* rain: a soft cloud, slanted streaks and splashes */
  GR.rain = function* (ctx, e) {
    const R = e.R, hue = R(), S = e.S;
    const N = e.n ? CI.clamp(round(e.n * 10), 20, 600) : R.int(120, 260);
    const slant = R.range(-0.3, 0.3);
    const x0 = e.x - S * 1.1, x1 = e.x + S * 1.1, y0 = e.y - S * 0.6;
    const y1 = Math.min(e.W.h * R.range(0.85, 0.98), y0 + S * 3.5);
    for (let c = 0; c < R.int(6, 12); c++) {
      ctx.globalCompositeOperation = 'lighter';
      D.glow(ctx, R.range(x0, x1), y0 + R.range(-S * 0.25, S * 0.15), S * R.range(0.25, 0.6), e.rgb(hue + 0.55, 0.8), 0.14);
    }
    yield;
    for (let i = 0; i < N; i++) {
      const x = R.range(x0, x1), y = R.range(y0, y1), L = R.range(6, 22) * (S / 150 + 0.4);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 1;
      ctx.strokeStyle = e.col(hue + R() * 0.2, R.range(0.25, 0.6), 1.2);
      D.seg(ctx, x, y, x + slant * L, y + L);
      if (R() < 0.12) {
        ctx.beginPath();
        const rx = R.range(5, 14);
        ctx.ellipse(x, y1 + R.range(-12, 8), rx, rx * 0.3, 0, 0, TAU);
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = e.col(hue + 0.3, 0.3);
        ctx.stroke();
      }
      if (i % 8 === 0) yield;
    }
  };

  /* lightning: midpoint-displaced bolts with glowing branches */
  function bolt(R, x1, y1, x2, y2, disp, out) {
    if (disp < 2.5) { out.push([x2, y2]); return; }
    const mx = (x1 + x2) / 2 + R.range(-1, 1) * disp, my = (y1 + y2) / 2 + R.range(-0.3, 0.3) * disp;
    bolt(R, x1, y1, mx, my, disp / 2, out);
    bolt(R, mx, my, x2, y2, disp / 2, out);
  }
  function strokeBolt(ctx, pts, rgb, w) {
    const passes = [[w * 6, 0.07], [w * 2.4, 0.3], [w, 0.95]];
    for (const [lw, a] of passes) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = 'rgba(' + rgb + ',' + a + ')';
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
  }
  GR.lightning = function* (ctx, e) {
    const R = e.R, hue = R(), S = e.S;
    const sx = e.x + R.range(-0.3, 0.3) * S, sy = e.y - S * 0.9;
    const ex = e.x + R.range(-0.6, 0.6) * S, ey = e.y + S * R.range(0.8, 1.6);
    const main = [[sx, sy]];
    bolt(R, sx, sy, ex, ey, S * 0.35, main);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    strokeBolt(ctx, main, e.rgb(hue, 1.4), 1.6);
    yield;
    const nb = e.n ? CI.clamp(round(e.n), 0, 20) : R.int(3, 7);
    for (let b = 0; b < nb; b++) {
      const p = main[R.int(2, main.length - 3)] || main[0];
      const a = PI / 2 + R.range(-1.1, 1.1), L = S * R.range(0.25, 0.7);
      const br = [[p[0], p[1]]];
      bolt(R, p[0], p[1], p[0] + cos(a) * L, p[1] + abs(sin(a)) * L, L * 0.3, br);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      strokeBolt(ctx, br, e.rgb(hue + 0.1 * b, 1.3), 0.8);
      yield;
    }
  };
})(window);
