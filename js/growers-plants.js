/* code·it — growers, part 1: plants and fungi.
   Every grower is a generator: it draws a little, then yields, so the image
   grows over time. Each step must set the canvas state it relies on.        */
(function (G) {
  'use strict';
  const CI = G.CI, GR = CI.growers, D = CI.draw, TAU = CI.TAU, PI = Math.PI;
  const { cos, sin, max, min, sqrt, round } = Math;
  const INK = 'rgba(0,0,0,0.4)';

  /* recursive tree, grown level by level */
  GR.tree = function* (ctx, e) {
    const R = e.R, S = e.S;
    const depth = e.n ? CI.clamp(round(e.n), 2, 12) : R.int(7, 10);
    const spread = R.range(0.22, 0.62), shrink = R.range(0.7, 0.8), bend = R.range(-0.12, 0.12);
    const hue = R(), leafy = R() < 0.8, off = (e.seed % 997) * 0.37;
    let level = [{ x: e.x, y: e.y, a: -PI / 2 + R.range(-0.08, 0.08), len: S * R.range(0.24, 0.32), w: max(1.4, S * 0.045) }];
    for (let d = 0; d < depth; d++) {
      const next = [];
      for (const b of level) {
        let x = b.x, y = b.y, a = b.a;
        const segs = 5, sl = b.len / segs;
        ctx.globalCompositeOperation = 'source-over';
        for (let s = 0; s < segs; s++) {
          const nx = x + cos(a) * sl, ny = y + sin(a) * sl;
          D.inkSeg(ctx, x, y, nx, ny, b.w * (1 - s * 0.05), e.col(hue + (d / depth) * 0.7 + s * 0.01, 0.95), 0.4);
          x = nx; y = ny;
          a += e.W.noise(x * 0.008 + off, y * 0.008) * 0.12 + bend * 0.15;
        }
        if (d < depth - 1) {
          const kids = d < 1 ? 2 : R() < 0.18 ? 3 : R() < 0.93 ? 2 : 1;
          for (let k = 0; k < kids; k++) {
            const o = kids === 1 ? R.range(-0.25, 0.25) : (k / (kids - 1) - 0.5) * 2 * spread + R.range(-0.12, 0.12);
            let na = a + o;
            na += (-PI / 2 - na) * 0.07; // reach for the light
            next.push({ x, y, a: na, len: b.len * shrink * R.range(0.85, 1.1), w: max(0.5, b.w * 0.68) });
          }
        }
        if (leafy && d >= depth - 3) {
          const nl = R.int(1, 3);
          for (let k = 0; k < nl; k++) {
            D.leaf(ctx, x, y, a + R.range(-1.3, 1.3), S * R.range(0.025, 0.05), S * 0.011,
              e.col(hue + 0.38 + R() * 0.3, 0.75), INK);
          }
        }
        if (d === depth - 1 && R() < 0.45) {
          ctx.globalCompositeOperation = 'lighter';
          D.disc(ctx, x, y, S * R.range(0.006, 0.014), e.col(hue + 0.55, 0.65, 1.2));
          ctx.globalCompositeOperation = 'source-over';
        }
        yield;
      }
      if (next.length > 380) {
        for (let i = next.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; const t = next[i]; next[i] = next[j]; next[j] = t; }
        next.length = 380;
      }
      level = next;
    }
  };

  /* fern: a frond made of fronds made of fronds, curling at the tip */
  GR.fern = function* (ctx, e) {
    const R = e.R, S = e.S * R.range(0.85, 1.25), hue = R();
    const curl = R.range(0.6, 1.6) * R.sign();
    function* frond(x, y, a, len, depth, side) {
      const n = depth === 0 ? 34 : depth === 1 ? 15 : 7;
      const sl = len / n;
      let ang = a;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const nx = x + cos(ang) * sl, ny = y + sin(ang) * sl;
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineCap = 'round';
        ctx.lineWidth = max(0.5, (1 - t) * (depth === 0 ? S * 0.012 : depth === 1 ? 1.4 : 0.8));
        ctx.strokeStyle = e.col(hue + depth * 0.17 + t * 0.25, depth === 0 ? 0.95 : 0.82);
        D.seg(ctx, x, y, nx, ny);
        if (depth < 2 && i > 1) {
          const prof = (1 - t) * min(1, t * 5 + 0.25);
          const subLen = len * (depth === 0 ? 0.38 : 0.45) * prof;
          if (subLen > 2) {
            const sa = depth === 0 ? 1.05 : 0.95;
            yield* frond(nx, ny, ang - sa, subLen, depth + 1, -1);
            yield* frond(nx, ny, ang + sa, subLen, depth + 1, 1);
          }
        }
        x = nx; y = ny;
        ang += (curl * sl * (0.4 + t * t * 3)) / max(30, len) * side;
        if (depth === 0) yield;
      }
    }
    yield* frond(e.x, e.y, -PI / 2 + R.range(-0.45, 0.45), S * 0.55, 0, 1);
  };

  /* flower: stem (if on the ground), nested psychedelic petals, phyllotaxis heart */
  GR.flower = function* (ctx, e) {
    const R = e.R, S = e.S * R.range(0.55, 0.9), hue = R();
    const petals = e.n ? CI.clamp(round(e.n), 3, 40) : R.int(5, 13);
    const layers = R.int(2, 4);
    let cx = e.x, cy = e.y;
    if (e.ground) {
      const h = S * R.range(1.2, 2.6), lean = R.range(-0.35, 0.35) * h;
      const c1x = e.x + R.range(-0.3, 0.3) * h, c1y = e.y - h * 0.5;
      const tx = e.x + lean, ty = e.y - h;
      let px = e.x, py = e.y;
      for (let i = 1; i <= 12; i++) {
        const t = i / 12, u = 1 - t;
        const x = u * u * e.x + 2 * u * t * c1x + t * t * tx;
        const y = u * u * e.y + 2 * u * t * c1y + t * t * ty;
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineCap = 'round';
        D.inkSeg(ctx, px, py, x, y, max(1, S * 0.03 * (1 - t * 0.5)), e.col(hue + 0.35 + t * 0.1, 0.95), 0.4);
        if (i === 4 || i === 8) {
          const a = Math.atan2(y - py, x - px);
          D.leaf(ctx, x, y, a + (i === 4 ? -1 : 1) * 0.9, S * 0.45, S * 0.12, e.col(hue + 0.4, 0.85), INK);
        }
        px = x; py = y;
        yield;
      }
      cx = tx; cy = ty;
    }
    const rot = R() * TAU;
    for (let L = layers - 1; L >= 0; L--) {
      const r = S * 0.5 * (0.4 + (0.6 * (L + 1)) / layers);
      const w = r * CI.clamp(R.range(0.9, 1.6) / sqrt(petals), 0.12, 0.6);
      const off = rot + ((L % 2) * PI) / petals;
      for (let i = 0; i < petals; i++) {
        const a = off + (i * TAU) / petals;
        ctx.globalCompositeOperation = 'source-over';
        for (let k = 0; k < 3; k++) {
          const sc = 1 - k * 0.3;
          D.petal(ctx, cx, cy, a, 0, r * sc, w * sc, e.col(hue + L * 0.15 + k * 0.12 + i * 0.008, 0.88),
            k === 0 ? 'rgba(0,0,0,0.45)' : null, 1.2);
        }
        yield;
      }
    }
    const N = R.int(60, 170), cr = S * 0.1;
    for (let i = 0; i < N; i++) {
      const a = i * 2.39996323, rr = cr * sqrt(i / N);
      ctx.globalCompositeOperation = 'source-over';
      D.disc(ctx, cx + cos(a) * rr, cy + sin(a) * rr, max(0.7, cr * 0.1 * (1 - (i / N) * 0.5)), e.col(hue + 0.5 + (i / N) * 0.3, 0.95));
      if (i % 10 === 0) yield;
    }
  };

  /* bloom: phyllotaxis disc (sunflower / seed head / galaxy) */
  GR.bloom = function* (ctx, e) {
    const R = e.R, S = e.S * R.range(0.45, 0.85), hue = R();
    const N = e.n ? CI.clamp(round(e.n * 12), 30, 1400) : R.int(220, 700);
    const ang = R() < 0.75 ? 2.39996323 : 2.39996323 + R.range(-0.012, 0.012);
    const spin = R.range(-0.6, 0.6);
    for (let i = 0; i < N; i++) {
      const t = i / N, a = i * ang + t * spin, r = S * 0.5 * sqrt(t);
      const x = e.x + cos(a) * r, y = e.y + sin(a) * r;
      const sz = 0.6 + S * 0.011 * (0.35 + t);
      ctx.globalCompositeOperation = 'source-over';
      D.disc(ctx, x, y, sz + 0.9, 'rgba(0,0,0,0.45)');
      D.disc(ctx, x, y, sz, e.col(hue + t * 0.6 + (i % 3) * 0.04, 0.95));
      if (i % 12 === 0) yield;
    }
  };

  /* vine: grows out of the word along a flow field, with leaves and tendrils */
  GR.vine = function* (ctx, e) {
    const R = e.R, S = e.S, hue = R();
    const fs = R.range(0.0025, 0.006), off = (e.seed % 1000) * 0.13;
    const heads = [{ x: e.x, y: e.y, a: R() * TAU, w: max(1, S * 0.014), life: R.int(140, 260), gen: 0, k: 0 }];
    let steps = 0, branches = 0;
    while (heads.length && steps < 700) {
      for (let h = heads.length - 1; h >= 0; h--) {
        const v = heads[h];
        const target = e.W.noise(v.x * fs + off, v.y * fs) * TAU * 1.2;
        v.a += CI.angleDiff(target, v.a) * 0.08 + R.range(-0.06, 0.06);
        const nx = v.x + cos(v.a) * 2.2, ny = v.y + sin(v.a) * 2.2;
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineCap = 'round';
        D.inkSeg(ctx, v.x, v.y, nx, ny, v.w, e.col(hue + v.gen * 0.12 + steps * 0.0008, 0.92), 0.35);
        v.x = nx; v.y = ny; v.w = max(0.6, v.w * 0.997); v.life--; v.k++;
        if (v.k % 11 === 0) {
          const side = (v.k / 11) % 2 ? 1 : -1;
          D.leaf(ctx, nx, ny, v.a + side * R.range(0.6, 1.2), S * R.range(0.03, 0.065), S * 0.015,
            e.col(hue + 0.3 + R() * 0.2, 0.8), INK);
        }
        if (R() < 0.012 && branches < 5) {
          heads.push({ x: v.x, y: v.y, a: v.a + R.sign() * R.range(0.6, 1.2), w: v.w * 0.7, life: (v.life * 0.6) | 0, gen: v.gen + 1, k: 0 });
          branches++;
        }
        if (R() < 0.01) { // a curling tendril
          let tx = v.x, ty = v.y, ta = v.a + R.sign() * 0.8, step = 2.2;
          const turn = R.sign() * 0.38;
          ctx.lineWidth = 0.8;
          ctx.strokeStyle = e.col(hue + 0.2, 0.8);
          ctx.beginPath(); ctx.moveTo(tx, ty);
          for (let i = 0; i < 34; i++) { ta += turn; step *= 0.95; tx += cos(ta) * step; ty += sin(ta) * step; ctx.lineTo(tx, ty); }
          ctx.stroke();
        }
        const out = v.x < -40 || v.y < -40 || v.x > e.W.w + 40 || v.y > e.W.h + 40;
        if (v.life <= 0 || out) {
          if (!out && R() < 0.6) {
            ctx.globalCompositeOperation = 'lighter';
            D.glow(ctx, v.x, v.y, S * 0.05, e.rgb(hue + 0.6), 0.7);
            ctx.globalCompositeOperation = 'source-over';
            D.disc(ctx, v.x, v.y, S * 0.012, e.col(hue + 0.6, 1, 1.2));
          }
          heads.splice(h, 1);
        }
      }
      steps++;
      yield;
    }
  };

  /* roots / mycelium: glowing branching random walkers */
  GR.root = function* (ctx, e) {
    const R = e.R, hue = R();
    const n0 = R.int(3, 7), down = e.down || R() < 0.4;
    const walkers = [];
    for (let k = 0; k < n0; k++) {
      const a = down ? PI / 2 + R.range(-0.9, 0.9) : (k / n0) * TAU + R.range(-0.3, 0.3);
      walkers.push({ x: e.x, y: e.y, a, w: 1.8, life: R.int(80, 180) });
    }
    let total = 0;
    while (walkers.length && total < 420) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = walkers.length - 1; i >= 0; i--) {
        const k = walkers[i];
        k.a += R.range(-0.35, 0.35) + e.W.noise(k.x * 0.01, k.y * 0.01) * 0.1;
        if (down) k.a += (PI / 2 - k.a) * 0.02;
        const nx = k.x + cos(k.a) * 2.1, ny = k.y + sin(k.a) * 2.1;
        ctx.lineWidth = k.w;
        ctx.strokeStyle = e.col(hue + k.w * 0.12 + total * 0.0012, 0.38);
        D.seg(ctx, k.x, k.y, nx, ny);
        k.x = nx; k.y = ny; k.life--; k.w = max(0.35, k.w * 0.993);
        if (R() < 0.035 && walkers.length < 70) {
          walkers.push({ x: k.x, y: k.y, a: k.a + R.sign() * R.range(0.4, 1.1), w: k.w * 0.8, life: (k.life * 0.8) | 0 });
        }
        if (k.life <= 0) {
          D.disc(ctx, k.x, k.y, 1.4, e.col(hue + 0.5, 0.7, 1.3));
          walkers.splice(i, 1);
        }
      }
      total++;
      yield;
    }
  };

  /* moss: tiny leaves and spores sprouting on the glyphs of a magic word */
  GR.moss = function* (ctx, e) {
    const R = e.R, lh = e.lh, w = max(e.wlen, 8);
    const n = round(w / 3.5);
    for (let i = 0; i < n; i++) {
      const x = e.ax + R() * w, top = R() < 0.5;
      const y = e.ay + (top ? 0.12 : 0.92) * lh + R.range(-2, 2);
      const a = (top ? -PI / 2 : PI / 2) + R.range(-1, 1);
      if (R() < 0.7) {
        ctx.globalCompositeOperation = 'source-over';
        D.leaf(ctx, x, y, a, lh * R.range(0.18, 0.42), lh * 0.07, e.col(R(), 0.85), null);
      } else {
        ctx.globalCompositeOperation = 'lighter';
        D.disc(ctx, x, y, R.range(0.8, 1.8), e.col(R(), 0.9, 1.2));
      }
      if (i % 2) yield;
    }
  };

  /* mushrooms: banded caps, gills and glowing spots */
  GR.mushroom = function* (ctx, e) {
    const R = e.R, hue = R();
    const count = e.n ? CI.clamp(round(e.n), 1, 9) : R.int(1, 4);
    for (let m = 0; m < count; m++) {
      const S = e.S * R.range(0.28, 0.55) * (m === 0 ? 1 : 0.7);
      const x = e.x + (m === 0 ? 0 : R.range(-1, 1) * e.S * 0.45), y = e.y + R.range(-4, 6);
      const h = S * R.range(0.8, 1.6), lean = R.range(-0.25, 0.25) * h;
      const capW = S * R.range(0.55, 0.9), capH = capW * R.range(0.45, 0.8);
      const tx = x + lean, ty = y - h, sw = S * 0.075;

      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath();
      ctx.moveTo(x - sw, y);
      ctx.quadraticCurveTo(x + lean * 0.3 - sw * 1.4, y - h * 0.5, tx - sw * 0.8, ty);
      ctx.lineTo(tx + sw * 0.8, ty);
      ctx.quadraticCurveTo(x + lean * 0.3 + sw * 1.4, y - h * 0.5, x + sw, y);
      ctx.closePath();
      ctx.fillStyle = e.col(hue + 0.1, 0.95, 1.1); ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
      yield;

      ctx.lineWidth = 0.7;
      for (let g = 0; g <= 24; g++) {
        const a = PI * (g / 24);
        ctx.strokeStyle = e.col(hue + 0.25 + g * 0.01, 0.6);
        D.seg(ctx, tx, ty + capH * 0.08, tx + cos(a) * capW * 0.95, ty + sin(a) * capH * 0.22);
      }
      yield;

      const bands = R.int(3, 6);
      for (let b = 0; b < bands; b++) {
        const k = 1 - b / bands;
        ctx.globalCompositeOperation = 'source-over';
        ctx.beginPath();
        ctx.ellipse(tx, ty, capW * k, capH * k, 0, PI, TAU);
        ctx.closePath();
        ctx.fillStyle = e.col(hue + b * 0.13, 0.95);
        ctx.fill();
        if (b === 0) { ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); }
        yield;
      }
      const spots = R.int(4, 12);
      for (let s = 0; s < spots; s++) {
        const a = PI + R.range(0.15, 0.85) * PI, k = R.range(0.2, 0.85);
        const sx = tx + cos(a) * capW * k, sy = ty + sin(a) * capH * k, sr = capW * R.range(0.04, 0.09);
        ctx.globalCompositeOperation = 'lighter';
        D.glow(ctx, sx, sy, sr * 3, e.rgb(hue + 0.5), 0.5);
        ctx.globalCompositeOperation = 'source-over';
        D.disc(ctx, sx, sy, sr, e.col(hue + 0.5, 0.95, 1.25));
      }
      yield;
    }
  };
})(window);
