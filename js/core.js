/* code·it — core: hashing, seeded randomness, noise, palettes, drawing helpers */
(function (G) {
  'use strict';
  const CI = (G.CI = G.CI || {});
  const TAU = Math.PI * 2;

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

  /* ---------- cosine palettes (Inigo Quilez) ----------
     pal = [a.r a.g a.b, b.r b.g b.b, c.r c.g c.b, d.r d.g d.b]
     color(t) = a + b * cos(2π (c t + d))                      */
  function palRGB(pal, t) {
    return [
      clamp(pal[0] + pal[3] * Math.cos(TAU * (pal[6] * t + pal[9])), 0, 1),
      clamp(pal[1] + pal[4] * Math.cos(TAU * (pal[7] * t + pal[10])), 0, 1),
      clamp(pal[2] + pal[5] * Math.cos(TAU * (pal[8] * t + pal[11])), 0, 1),
    ];
  }
  function palRGBs(pal, t, L) {
    const c = palRGB(pal, t), k = 255 * (L === undefined ? 1 : L);
    return Math.min(255, (c[0] * k) | 0) + ',' + Math.min(255, (c[1] * k) | 0) + ',' + Math.min(255, (c[2] * k) | 0);
  }
  function palCSS(pal, t, alpha, L) {
    return 'rgba(' + palRGBs(pal, t, L) + ',' + (alpha === undefined ? 1 : alpha) + ')';
  }

  /* ---------- drawing helpers (all take a 2D context) ---------- */
  const draw = {
    seg(ctx, x1, y1, x2, y2) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    },
    // dark "ink" under a coloured stroke: gives the poster-like outline
    inkSeg(ctx, x1, y1, x2, y2, w, color, inkA) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      if (inkA) {
        ctx.lineWidth = w + 2.2;
        ctx.strokeStyle = 'rgba(0,0,0,' + inkA + ')';
        ctx.stroke();
      }
      ctx.lineWidth = w;
      ctx.strokeStyle = color;
      ctx.stroke();
    },
    disc(ctx, x, y, r, fill) {
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.2, r), 0, TAU);
      ctx.fillStyle = fill; ctx.fill();
    },
    circle(ctx, x, y, r, stroke, w) {
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.2, r), 0, TAU);
      ctx.lineWidth = w; ctx.strokeStyle = stroke; ctx.stroke();
    },
    glow(ctx, x, y, r, rgb, a) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
      g.addColorStop(0.35, 'rgba(' + rgb + ',' + a * 0.35 + ')');
      g.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    },
    // pointed leaf from (x,y) along angle a
    leaf(ctx, x, y, a, len, wid, fill, stroke) {
      ctx.save();
      ctx.translate(x, y); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
      ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
      ctx.fillStyle = fill; ctx.fill();
      if (stroke) {
        ctx.lineWidth = 0.8; ctx.strokeStyle = stroke; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.8, 0); ctx.stroke();
      }
      ctx.restore();
    },
    // rounded petal, from distance r0 outwards along angle a
    petal(ctx, x, y, a, r0, len, wid, fill, stroke, sw) {
      ctx.save();
      ctx.translate(x, y); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(r0, 0);
      ctx.bezierCurveTo(r0 + len * 0.25, -wid, r0 + len * 1.02, -wid * 0.9, r0 + len, 0);
      ctx.bezierCurveTo(r0 + len * 1.02, wid * 0.9, r0 + len * 0.25, wid, r0, 0);
      ctx.fillStyle = fill; ctx.fill();
      if (stroke) { ctx.lineWidth = sw || 1; ctx.strokeStyle = stroke; ctx.stroke(); }
      ctx.restore();
    },
  };

  const angleDiff = (target, a) => {
    let d = (target - a) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  };

  Object.assign(CI, {
    TAU, clamp, lerp, mix32, fnvStep, FNV0, hash32, rng, makeNoise,
    palRGB, palRGBs, palCSS, draw, angleDiff,
    growers: CI.growers || {},
  });
})(window);
