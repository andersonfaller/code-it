/* code·it — motifs, part 2: symbols, geometric primitives, and the links of the chain */
(function (G) {
  'use strict';
  const CI = G.CI, MO = CI.motifs, D = CI.D, C = CI.COLORS, TAU = CI.TAU, PI = Math.PI;
  const { cos, sin, round, min, max, sqrt, atan2 } = Math;
  const at = (ctx, e) => { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot); };

  MO.spiral = function* (ctx, e) {
    const { r, w, R } = e;
    const turns = 2.25, dir = R.sign(), b = (r * 0.78) / (turns * TAU);
    at(ctx, e); D.circle(ctx, 0, 0, r, e.f1, w); ctx.restore();
    yield;
    const N = 60;
    for (let c = 0; c < N; c += 12) {
      at(ctx, e);
      D.ink(ctx, w);
      ctx.beginPath();
      for (let i = c; i <= min(N, c + 12); i++) {
        const th = (i / N) * turns * TAU, x = cos(th * dir) * b * th, y = sin(th * dir) * b * th;
        i === c ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
      yield;
    }
  };

  MO.eye = function* (ctx, e) {
    const { r, w } = e;
    const almond = () => {
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.quadraticCurveTo(0, -r * 1.05, r, 0);
      ctx.quadraticCurveTo(0, r * 1.05, -r, 0);
      ctx.closePath();
    };
    at(ctx, e); almond(); D.finish(ctx, C.white, w); ctx.restore();
    yield;
    at(ctx, e);
    D.circle(ctx, 0, 0, r * 0.4, e.f1, w);
    D.circle(ctx, 0, 0, r * 0.17, C.ink, 0);
    D.circle(ctx, -r * 0.12, -r * 0.13, r * 0.06, C.white, 0);
    almond(); D.ink(ctx, w); ctx.stroke();
    for (let i = 1; i < 6; i++) {
      const t = i / 6, x = -r + 2 * r * t, y = -r * 1.05 * 2 * t * (1 - t);
      D.line(ctx, x, y, x * 1.15, y - r * 0.22, w * 0.8);
    }
    ctx.restore();
  };

  MO.mandala = function* (ctx, e) {
    const { r, w } = e;
    const n = e.n ? CI.clamp(round(e.n), 3, 24) : 8;
    at(ctx, e); D.circle(ctx, 0, 0, r, e.f1, w); ctx.restore();
    yield;
    const dr = r * min(0.17, 2.4 / n);
    for (let i = 0; i < n; i += 4) {
      at(ctx, e);
      for (let k = i; k < min(n, i + 4); k++) {
        const a = (k / n) * TAU;
        D.circle(ctx, cos(a) * r * 0.72, sin(a) * r * 0.72, dr, e.f2, w * 0.75);
      }
      ctx.restore();
      yield;
    }
    at(ctx, e);
    D.circle(ctx, 0, 0, r * 0.42, C.white, w);
    D.circle(ctx, 0, 0, r * 0.12, C.ink, 0);
    ctx.restore();
  };

  MO.crystal = function* (ctx, e) {
    const { r, w } = e;
    const n = e.n ? CI.clamp(round(e.n), 3, 12) : 6, bw = max(2, w * 1.1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU - PI / 2, ca = cos(a), sa = sin(a);
      const P = (d, o) => [ca * d - sa * o, sa * d + ca * o];
      at(ctx, e);
      D.band(ctx, [P(0, 0), P(r, 0)], e.f1, bw, w * 0.8);
      D.band(ctx, [P(r * 0.82, -r * 0.22), P(r * 0.6, 0), P(r * 0.82, r * 0.22)], e.f1, bw, w * 0.8);
      ctx.restore();
      yield;
    }
    const hex = [];
    for (let i = 0; i < 6; i++) hex.push([cos((i / 6) * TAU) * r * 0.2, sin((i / 6) * TAU) * r * 0.2]);
    at(ctx, e); D.poly(ctx, hex, e.f1, w); ctx.restore();
  };

  /* ---------- geometric primitives (every word outside the vocabulary) ---------- */
  MO.circle = function* (ctx, e) {
    const { r, w, R } = e;
    at(ctx, e);
    D.circle(ctx, 0, 0, r * 0.82, e.f1, w);
    if (R() < 0.35) D.circle(ctx, 0, 0, r * 0.32, e.f2, w);
    ctx.restore();
  };

  MO.ring = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, TAU);
    ctx.lineWidth = r * 0.36 + 2 * w; ctx.strokeStyle = C.ink; ctx.stroke();
    ctx.lineWidth = r * 0.36; ctx.strokeStyle = e.f1; ctx.stroke();
    ctx.restore();
  };

  MO.triangle = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e); D.poly(ctx, [[0, -r], [r * 0.87, r * 0.5], [-r * 0.87, r * 0.5]], e.f1, w); ctx.restore();
  };

  MO.square = function* (ctx, e) {
    const { r, w, R } = e;
    const s = r * 0.72, q = r * 0.18;
    at(ctx, e);
    ctx.rotate(R() < 0.5 ? 0 : PI / 4);
    ctx.beginPath();
    ctx.moveTo(-s + q, -s); ctx.arcTo(s, -s, s, s, q); ctx.arcTo(s, s, -s, s, q);
    ctx.arcTo(-s, s, -s, -s, q); ctx.arcTo(-s, -s, s, -s, q); ctx.closePath();
    D.finish(ctx, e.f1, w);
    ctx.restore();
  };

  MO.half = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e);
    ctx.beginPath(); ctx.arc(0, r * 0.3, r * 0.85, PI, TAU); ctx.closePath();
    D.finish(ctx, e.f1, w);
    ctx.restore();
  };

  MO.arch = function* (ctx, e) {
    const { r, w } = e;
    const fills = [e.f1, e.f2, C.white];
    for (let k = 0; k < 3; k++) {
      at(ctx, e);
      ctx.beginPath(); ctx.arc(0, r * 0.4, r * (0.95 - k * 0.3), PI, TAU); ctx.closePath();
      D.finish(ctx, fills[k], w);
      ctx.restore();
      yield;
    }
  };

  MO.dots = function* (ctx, e) {
    const { r, w, R } = e;
    const n = R.int(2, 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + PI / 2;
      at(ctx, e);
      D.circle(ctx, cos(a) * r * 0.45, sin(a) * r * 0.45, r * (n === 2 ? 0.42 : 0.34), i === 0 ? e.f2 : e.f1, w);
      ctx.restore();
      yield;
    }
  };

  MO.lens = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e);
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.95, 0, 0, r); ctx.quadraticCurveTo(-r * 0.95, 0, 0, -r);
    D.finish(ctx, e.f1, w);
    D.line(ctx, 0, -r * 0.6, 0, r * 0.6, w * 0.7);
    ctx.restore();
  };

  MO.quarter = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e);
    ctx.beginPath(); ctx.moveTo(-r * 0.6, r * 0.6); ctx.arc(-r * 0.6, r * 0.6, r * 1.2, -PI / 2, 0); ctx.closePath();
    D.finish(ctx, e.f1, w);
    ctx.restore();
  };

  MO.capsule = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e);
    D.band(ctx, [[-r * 0.55, 0], [r * 0.55, 0]], e.f1, r * 0.7, w);
    D.circle(ctx, r * 0.55, 0, r * 0.16, e.f2, w * 0.7);
    ctx.restore();
  };

  MO.cross = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e);
    D.band(ctx, [[0, -r * 0.8], [0, r * 0.8]], e.f1, r * 0.36, w);
    D.band(ctx, [[-r * 0.8, 0], [r * 0.8, 0]], e.f1, r * 0.36, w);
    ctx.restore();
  };

  MO.beads = function* (ctx, e) {
    const { r, w } = e;
    const n = e.n || 3;
    for (let i = 0; i < n; i++) {
      let x, y, br;
      if (n <= 3) { x = (i - (n - 1) / 2) * r * 0.7; y = 0; br = r * 0.3; }
      else { const a = (i / n) * TAU - PI / 2; x = cos(a) * r * 0.75; y = sin(a) * r * 0.75; br = r * min(0.28, 1.9 / n); }
      at(ctx, e); D.circle(ctx, x, y, br, i % 2 ? e.f2 : e.f1, w * 0.8); ctx.restore();
      yield;
    }
  };

  MO.dot = function* (ctx, e) {
    D.circle(ctx, e.x, e.y, e.r * 0.7, C.ink, 0);
  };

  /* ---------- the chain: ground, and the link from parent to child ---------- */
  CI.ground = function* (ctx, root, u, lw) {
    D.line(ctx, root.x - 46 * u, root.y, root.x + 46 * u, root.y, lw);
    yield;
    for (const dx of [-30, -22, 24, 33]) {
      D.line(ctx, root.x + dx * u, root.y, root.x + (dx + 4) * u, root.y - 8 * u, lw * 0.7);
    }
  };

  CI.link = function* (ctx, e, curve, bezier, u) {
    const lw = e.lw, style = e.conn, R = CI.rng(e.seed ^ 0x3c6ef372);
    const p0 = curve[0], p3 = curve[3];
    const len = sqrt((p3[0] - p0[0]) ** 2 + (p3[1] - p0[1]) ** 2) * 1.15;
    const N = max(8, round(len / ((style === 'zigzag' ? 8 : 5) * u)));
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = bezier(curve, t), q = bezier(curve, min(1, t + 0.01)), o = bezier(curve, max(0, t - 0.01));
      const ang = atan2(q[1] - o[1], q[0] - o[0]), nx = -sin(ang), ny = cos(ang);
      let off = 0;
      const env = sin(PI * t);
      if (style === 'wave') off = sin(t * len / (24 * u) * TAU) * 5.5 * u * env;
      else if (style === 'zigzag') off = (i % 2 ? 1 : -1) * 5 * u * env;
      else if (style === 'vine') off = sin(t * len / (40 * u) * TAU) * 7 * u * env;
      pts.push({ x: p[0] + nx * off, y: p[1] + ny * off, ang, t });
    }

    let s = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const seg = sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
      if (style === 'dot') {
        if (Math.floor((s + seg) / (9 * u)) > Math.floor(s / (9 * u))) D.circle(ctx, b.x, b.y, lw * 0.6, C.ink, 0);
      } else if (style !== 'dash' || Math.floor(s / (8 * u)) % 2 === 0) {
        D.line(ctx, a.x, a.y, b.x, b.y, lw * 0.9);
      }
      s += seg;
      if (i % 3 === 0) yield;
    }

    const leafAt = (t, side, L) => {
      const p = pts[round(t * (pts.length - 1))];
      D.leaf(ctx, p.x, p.y, p.ang + side * 1.0, L, L * 0.34, C.leaf, lw * 0.8);
    };
    if (style === 'stem' && len > 50 * u) {
      leafAt(0.42, R.sign(), 20 * u);
      yield;
      if (len > 100 * u) leafAt(0.72, R.sign(), 16 * u);
    } else if (style === 'vine') {
      const k = max(2, round(len / (24 * u)));
      for (let i = 1; i < k; i++) { leafAt(i / k, i % 2 ? 1 : -1, 15 * u); if (i % 2) yield; }
    } else if (style === 'root') {
      for (let i = 1; i < 4; i++) {
        const p = pts[round((i / 4) * (pts.length - 1))], a = p.ang + (i % 2 ? 0.8 : -0.8);
        D.line(ctx, p.x, p.y, p.x + cos(a) * 11 * u, p.y + sin(a) * 11 * u, lw * 0.6);
      }
    }
  };
})(window);
