/* code·it — core: hashing, seeded randomness, noise, palette, ink drawing helpers */
(function (G) {
  'use strict';
  const CI = (G.CI = G.CI || {});
  const TAU = Math.PI * 2;
  const { max } = Math;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- hashing ---------- */
  function mix32(h) {
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
  }
  const FNV0 = 0x811c9dc5;
  const fnvStep = (h, code) => Math.imul(h ^ code, 0x01000193) >>> 0;
  function hash32(str, seed) {
    let h = seed === undefined ? FNV0 : seed >>> 0;
    for (let i = 0; i < str.length; i++) h = fnvStep(h, str.charCodeAt(i));
    return mix32(h);
  }

  /* ---------- seeded PRNG (mulberry32) ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    const R = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    R.range = (lo, hi) => lo + (hi - lo) * R();
    R.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * R());
    R.pick = (arr) => arr[Math.floor(R() * arr.length)];
    R.sign = () => (R() < 0.5 ? -1 : 1);
    return R;
  }

  /* ---------- 2D simplex noise ---------- */
  function makeNoise(seed) {
    const R = rng(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(R() * (i + 1));
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    const perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    const gx = [1, -1, 1, -1, 1, -1, 0, 0];
    const gy = [1, 1, -1, -1, 0, 0, 1, -1];
    const F2 = 0.5 * (Math.sqrt(3) - 1);
    const G2 = (3 - Math.sqrt(3)) / 6;
    return function noise2(xin, yin) {
      const s = (xin + yin) * F2;
      const i = Math.floor(xin + s), j = Math.floor(yin + s);
      const t = (i + j) * G2;
      const x0 = xin - (i - t), y0 = yin - (j - t);
      const i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
      const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
      const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
      const ii = i & 255, jj = j & 255;
      let n = 0, g;
      let t0 = 0.5 - x0 * x0 - y0 * y0;
      if (t0 > 0) { g = perm[ii + perm[jj]] & 7; t0 *= t0; n += t0 * t0 * (gx[g] * x0 + gy[g] * y0); }
      let t1 = 0.5 - x1 * x1 - y1 * y1;
      if (t1 > 0) { g = perm[ii + i1 + perm[jj + j1]] & 7; t1 *= t1; n += t1 * t1 * (gx[g] * x1 + gy[g] * y1); }
      let t2 = 0.5 - x2 * x2 - y2 * y2;
      if (t2 > 0) { g = perm[ii + 1 + perm[jj + 1]] & 7; t2 *= t2; n += t2 * t2 * (gx[g] * x2 + gy[g] * y2); }
      return 70 * n;
    };
  }

  const angleDiff = (target, a) => {
    let d = (target - a) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  };

  /* ---------- palette: flat, bold colours on paper, black ink ---------- */
  const PAPER = '#f7f3ea';
  const COLORS = {
    red: '#e8412c', vermilion: '#ff6b35', orange: '#ff9f1c', yellow: '#ffcf21',
    green: '#14995b', leaf: '#74c044', teal: '#00a6a0', blue: '#2350d8', sky: '#4fb6ff',
    violet: '#7b4ddb', pink: '#ff6fae', brown: '#a0623a', white: '#fffdf7', ink: '#161616',
  };
  const COLOR_NAMES = Object.keys(COLORS);
  // darker twins, legible as text on paper
  const TEXT_COLORS = Object.assign({}, COLORS, {
    yellow: '#c79500', orange: '#e07800', leaf: '#3f8f22', sky: '#1683dc', pink: '#e2408a',
    vermilion: '#e8501a', white: '#161616',
  });
  const INK = COLORS.ink;

  /* ---------- ink helpers: everything gets a strong black contour ---------- */
  const D = {
    ink(ctx, w) {
      ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    },
    finish(ctx, fill, w) {
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (w) { D.ink(ctx, w); ctx.stroke(); }
    },
    circle(ctx, x, y, r, fill, w) {
      ctx.beginPath(); ctx.arc(x, y, max(0.5, r), 0, TAU); D.finish(ctx, fill, w);
    },
    ellipse(ctx, x, y, rx, ry, rot, fill, w) {
      ctx.beginPath(); ctx.ellipse(x, y, max(0.5, rx), max(0.5, ry), rot || 0, 0, TAU); D.finish(ctx, fill, w);
    },
    poly(ctx, pts, fill, w, open) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      if (!open) ctx.closePath();
      D.finish(ctx, fill, w);
    },
    line(ctx, x1, y1, x2, y2, w) {
      D.ink(ctx, w);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    },
    // a coloured band with an ink contour (polyline)
    band(ctx, pts, color, bw, w) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.lineWidth = bw + 2 * w; ctx.strokeStyle = INK; ctx.stroke();
      ctx.lineWidth = bw; ctx.strokeStyle = color; ctx.stroke();
    },
    // union of circles with a single outer contour
    blob(ctx, circles, fill, w) {
      D.ink(ctx, w * 2);
      for (const c of circles) { ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, TAU); ctx.stroke(); }
      ctx.fillStyle = fill;
      for (const c of circles) { ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, TAU); ctx.fill(); }
    },
    leaf(ctx, x, y, a, len, wid, fill, w) {
      ctx.save();
      ctx.translate(x, y); ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.5, -wid, len, 0);
      ctx.quadraticCurveTo(len * 0.5, wid, 0, 0);
      D.finish(ctx, fill, w);
      D.ink(ctx, w * 0.6);
      ctx.beginPath(); ctx.moveTo(len * 0.12, 0); ctx.lineTo(len * 0.72, 0); ctx.stroke();
      ctx.restore();
    },
    // drop pointing up, centred on (x, y)
    drop(ctx, x, y, r, fill, w) {
      ctx.beginPath();
      ctx.moveTo(x, y - r * 1.25);
      ctx.bezierCurveTo(x + r * 0.35, y - r * 0.6, x + r, y - r * 0.1, x + r, y + r * 0.3);
      ctx.arc(x, y + r * 0.3, r, 0, Math.PI);
      ctx.bezierCurveTo(x - r, y - r * 0.1, x - r * 0.35, y - r * 0.6, x, y - r * 1.25);
      ctx.closePath();
      D.finish(ctx, fill, w);
    },
  };

  Object.assign(CI, {
    TAU, clamp, lerp, mix32, fnvStep, FNV0, hash32, rng, makeNoise, angleDiff,
    PAPER, INK, COLORS, COLOR_NAMES, TEXT_COLORS, D,
    motifs: CI.motifs || {},
  });
})(window);
