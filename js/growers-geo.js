/* code·it — growers, part 3: water, geometry, symmetry, flow */
(function (G) {
  'use strict';
  const CI = G.CI, GR = CI.growers, D = CI.draw, TAU = CI.TAU, PI = Math.PI;
  const { cos, sin, max, min, round, exp, sqrt, abs, pow } = Math;

  /* wave / river / ocean: parallel flowing lines */
  GR.wave = function* (ctx, e) {
    const R = e.R, hue = R();
    const lines = e.n ? CI.clamp(round(e.n), 2, 60) : R.int(10, 28);
    const full = e.place === 'full';
    const half = full ? e.W.w * 0.5 + 20 : e.S * R.range(0.8, 1.6);
    const x0 = full ? -20 : e.x - half, x1 = full ? e.W.w + 20 : e.x + half;
    const amp = e.S * R.range(0.06, 0.2), gap = e.S * R.range(0.015, 0.04);
    const f1 = R.range(0.004, 0.012), f2 = R.range(0.015, 0.03), ph = R() * TAU;
    const off = (e.seed % 1000) * 0.1, chunks = 8;
    for (let c = 0; c < chunks; c++) {
      const cx0 = x0 + ((x1 - x0) * c) / chunks, cx1 = x0 + ((x1 - x0) * (c + 1)) / chunks;
      for (let l = 0; l < lines; l++) {
        const yb = e.y + (l - lines / 2) * gap;
        ctx.globalCompositeOperation = l % 3 === 0 ? 'lighter' : 'source-over';
        ctx.beginPath();
        for (let x = cx0; x <= cx1 + 3; x += 3) {
          const tt = (x - x0) / (x1 - x0);
          const env = full ? 1 : sin(PI * CI.clamp(tt, 0, 1));
          const y = yb + (sin(x * f1 + ph + l * 0.15) * amp + sin(x * f2 + l * 0.4) * amp * 0.25 +
            e.W.noise(x * 0.004 + off, l * 0.08) * amp * 0.6) * env;
          x === cx0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.lineWidth = l % 3 === 0 ? 1.8 : 1;
        ctx.strokeStyle = e.col(hue + (l / lines) * 0.5, 0.5 + 0.4 * (l % 2));
        ctx.stroke();
      }
      yield;
    }
  };

  /* spiral: logarithmic shell with septa; several arms make a vortex */
  GR.spiral = function* (ctx, e) {
    const R = e.R, hue = R(), S = e.S * R.range(0.4, 0.8);
    const turns = e.n ? CI.clamp(e.n, 1, 12) : R.range(2.5, 5);
    const arms = R() < 0.6 ? 1 : R.int(2, 5);
    const b = R.range(0.12, 0.22), dir = R.sign(), rot = R() * TAU;
    const thMax = turns * TAU, a0 = (S * 0.5) / exp(b * thMax);
    const septa = R.range(0.3, 0.6);
    const prev = new Array(arms).fill(null);
    let nextSepta = 0, k = 0;
    for (let th = 0; th <= thMax; th += 0.04, k++) {
      const r = a0 * exp(b * th);
      for (let m = 0; m < arms; m++) {
        const ang = rot + dir * th + (m * TAU) / arms;
        const x = e.x + cos(ang) * r, y = e.y + sin(ang) * r;
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineCap = 'round';
        if (prev[m]) D.inkSeg(ctx, prev[m][0], prev[m][1], x, y, max(0.8, r * 0.05), e.col(hue + (th / thMax) * 0.6 + m * 0.1, 0.92), 0.35);
        if (th >= nextSepta && th > TAU * 0.5) {
          const r2 = a0 * exp(b * (th - TAU));
          ctx.lineWidth = 0.8;
          ctx.strokeStyle = e.col(hue + 0.4 + th * 0.02, 0.6);
          D.seg(ctx, x, y, e.x + cos(ang) * r2, e.y + sin(ang) * r2);
          ctx.globalCompositeOperation = 'lighter';
          D.disc(ctx, x, y, max(0.8, r * 0.03), e.col(hue + 0.6, 0.8, 1.2));
        }
        prev[m] = [x, y];
      }
      if (th >= nextSepta) nextSepta += septa;
      if (k % 6 === 0) yield;
    }
  };

  /* mandala: rings of k-fold symmetric motifs */
  GR.mandala = function* (ctx, e) {
    const R = e.R, hue = R();
    const k = e.n ? CI.clamp(round(e.n), 3, 48) : R.pick([6, 8, 10, 12, 16, 24]);
    const S = e.S * R.range(0.45, 0.8), rot = R() * TAU, rings = R.int(4, 8);
    for (let r = 0; r < rings; r++) {
      const r0 = S * (0.1 + (0.9 * r) / rings), r1 = S * (0.1 + (0.9 * (r + 1)) / rings), dr = r1 - r0;
      const type = R.int(0, 4);
      const c1 = e.col(hue + r * 0.11, 0.88), c2 = e.col(hue + r * 0.11 + 0.3, 0.75, 1.15);
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < k; i++) {
        const a = rot + (i * TAU) / k + ((r % 2) * PI) / k;
        const cx = e.x + cos(a) * (r0 + dr / 2), cy = e.y + sin(a) * (r0 + dr / 2);
        if (type === 0) {
          D.petal(ctx, e.x, e.y, a, r0, dr, min(dr * 0.45, (r0 * PI) / k), c1, 'rgba(0,0,0,0.45)', 1);
          D.petal(ctx, e.x, e.y, a, r0 + dr * 0.15, dr * 0.6, min(dr * 0.25, (r0 * PI) / k / 2), c2, null);
        } else if (type === 1) {
          D.disc(ctx, cx, cy, min(dr * 0.3, (r0 * PI) / k * 0.8) + 0.5, c1);
          D.disc(ctx, cx, cy, min(dr * 0.12, (r0 * PI) / k * 0.4) + 0.3, c2);
        } else if (type === 2) {
          ctx.beginPath();
          ctx.arc(e.x, e.y, r0 + dr * 0.5, a - (PI / k) * 0.8, a + (PI / k) * 0.8);
          ctx.lineWidth = max(1, dr * 0.3); ctx.strokeStyle = c1; ctx.stroke();
        } else if (type === 3) {
          D.leaf(ctx, e.x + cos(a) * r0, e.y + sin(a) * r0, a, dr, min(dr * 0.35, (r0 * PI) / k), c1, 'rgba(0,0,0,0.4)');
        } else {
          const b1 = a - PI / k, b2 = a + PI / k;
          ctx.beginPath();
          ctx.moveTo(e.x + cos(b1) * r0, e.y + sin(b1) * r0);
          ctx.lineTo(e.x + cos(a) * r1, e.y + sin(a) * r1);
          ctx.lineTo(e.x + cos(b2) * r0, e.y + sin(b2) * r0);
          ctx.lineWidth = 1.4; ctx.strokeStyle = c1; ctx.stroke();
          D.disc(ctx, e.x + cos(a) * r1, e.y + sin(a) * r1, 1.6, c2);
        }
      }
      ctx.globalCompositeOperation = 'lighter';
      D.circle(ctx, e.x, e.y, r1, e.col(hue + r * 0.11 + 0.5, 0.5), 0.8);
      yield;
    }
    ctx.globalCompositeOperation = 'lighter';
    D.glow(ctx, e.x, e.y, S * 0.22, e.rgb(hue + 0.7), 0.8);
  };

  /* eye: almond, iris fibres, pupil, lashes */
  GR.eye = function* (ctx, e) {
    const R = e.R, hue = R(), S = e.S * R.range(0.3, 0.55);
    const w = S * 1.6, h = S * R.range(0.6, 0.85), tilt = R.range(-0.2, 0.2);
    const almond = () => {
      ctx.beginPath();
      ctx.moveTo(-w, 0);
      ctx.quadraticCurveTo(0, -h * 1.3, w, 0);
      ctx.quadraticCurveTo(0, h * 1.3, -w, 0);
      ctx.closePath();
    };
    const enter = () => { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(tilt); };
    enter();
    ctx.globalCompositeOperation = 'source-over';
    almond(); ctx.fillStyle = e.col(hue + 0.5, 0.45, 0.6); ctx.fill();
    ctx.restore();
    yield;
    const ir = h * 0.85, rings = R.int(8, 16), fib = R.int(40, 90);
    for (let q = 0; q < rings; q++) {
      const ro = ir * (1 - q / rings), ri = ir * (1 - (q + 1) / rings);
      enter(); almond(); ctx.clip();
      ctx.globalCompositeOperation = 'source-over';
      D.disc(ctx, 0, 0, ro, e.col(hue + q * 0.07, 0.95));
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = e.col(hue + q * 0.07 + 0.35, 0.7, 1.2);
      for (let f = 0; f < fib; f++) {
        const a = (f / fib) * TAU + q * 0.1, wob = sin(f * 3.1 + q) * 0.05;
        D.seg(ctx, cos(a) * ri, sin(a) * ri, cos(a + wob) * ro, sin(a + wob) * ro);
      }
      ctx.restore();
      yield;
    }
    enter(); almond(); ctx.clip();
    ctx.globalCompositeOperation = 'source-over';
    D.disc(ctx, 0, 0, ir * R.range(0.25, 0.42), '#000');
    ctx.globalCompositeOperation = 'lighter';
    D.disc(ctx, -ir * 0.18, -ir * 0.2, ir * 0.08, 'rgba(255,255,255,0.85)');
    ctx.restore();
    yield;
    enter();
    ctx.globalCompositeOperation = 'source-over';
    almond(); ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke();
    ctx.lineWidth = 1.4; ctx.strokeStyle = e.col(hue + 0.8, 0.95, 1.2); ctx.stroke();
    const lashes = R.int(9, 17);
    for (let i = 1; i < lashes; i++) {
      const t = i / lashes, u = 1 - t;
      const x = u * u * -w + 2 * u * t * 0 + t * t * w, y = 2 * u * t * -h * 1.3;
      const nx = x * 0.15, ny = -h * 0.6;
      const L = h * 0.35 * sin(PI * t);
      const n = sqrt(nx * nx + ny * ny);
      ctx.lineWidth = 1;
      D.seg(ctx, x, y, x + (nx / n) * L, y + (ny / n) * L);
    }
    ctx.restore();
  };

  /* ripple: concentric wobbling circles */
  GR.ripple = function* (ctx, e) {
    const R = e.R, hue = R(), S = e.S * R.range(0.3, 0.7);
    const n = e.n ? CI.clamp(round(e.n), 1, 40) : R.int(6, 16);
    const sq = R() < 0.5 ? R.range(0.3, 0.6) : 1, off = (e.seed % 100) * 0.7;
    for (let i = 0; i < n; i++) {
      const r = (S * (i + 1)) / n;
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      for (let s = 0; s <= 72; s++) {
        const a = (s / 72) * TAU;
        const rr = r * (1 + 0.04 * e.W.noise(cos(a) * 1.5 + off + i * 0.3, sin(a) * 1.5));
        const x = e.x + cos(a) * rr, y = e.y + sin(a) * rr * sq;
        s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.lineWidth = (1 - i / n) * 2 + 0.5;
      ctx.strokeStyle = e.col(hue + (i / n) * 0.4, 0.75 * (1 - i / n) + 0.15);
      ctx.stroke();
      yield;
    }
  };

  /* crystal: n-fold mirrored fractal snowflake */
  GR.crystal = function* (ctx, e) {
    const R = e.R, hue = R();
    const arms = e.n ? CI.clamp(round(e.n), 3, 12) : 6;
    const S = e.S * R.range(0.3, 0.6), rot = R() * TAU;
    const segs = [];
    (function grow(x, y, a, len, d) {
      const x2 = x + cos(a) * len, y2 = y + sin(a) * len;
      segs.push([x, y, x2, y2, d]);
      if (d >= 3 || len < 3) return;
      const nb = R.int(2, 4);
      for (let i = 1; i <= nb; i++) {
        const t = i / (nb + 1), bx = x + (x2 - x) * t, by = y + (y2 - y) * t;
        const bl = len * (1 - t) * R.range(0.3, 0.65), ba = R.range(0.5, 1.1);
        grow(bx, by, a + ba, bl, d + 1);
        grow(bx, by, a - ba, bl, d + 1);
      }
    })(0, 0, 0, S, 0);
    segs.sort((p, q) => p[4] - q[4] || (p[0] * p[0] + p[1] * p[1]) - (q[0] * q[0] + q[1] * q[1]));
    for (let c = 0; c < segs.length; c += 12) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let j = 0; j < arms; j++) {
        const A = rot + (j * TAU) / arms, ca = cos(A), sa = sin(A);
        for (let s = c; s < min(c + 12, segs.length); s++) {
          const [x1, y1, x2, y2, d] = segs[s];
          const X1 = e.x + x1 * ca - y1 * sa, Y1 = e.y + x1 * sa + y1 * ca;
          const X2 = e.x + x2 * ca - y2 * sa, Y2 = e.y + x2 * sa + y2 * ca;
          ctx.lineWidth = 4 - d * 0.8;
          ctx.strokeStyle = e.col(hue + d * 0.15, 0.12);
          D.seg(ctx, X1, Y1, X2, Y2);
          ctx.lineWidth = max(0.5, 1.4 - d * 0.3);
          ctx.strokeStyle = e.col(hue + d * 0.15, 0.85, 1.3);
          D.seg(ctx, X1, Y1, X2, Y2);
        }
      }
      yield;
    }
    ctx.globalCompositeOperation = 'lighter';
    D.glow(ctx, e.x, e.y, S * 0.3, e.rgb(hue, 1.2), 0.6);
  };

  /* butterfly: Temple H. Fay's butterfly curve */
  GR.butterfly = function* (ctx, e) {
    const R = e.R, hue = R(), S = e.S * R.range(0.1, 0.2), rot = R.range(-0.5, 0.5);
    const tMax = 12 * PI, N = 1100, ca = cos(rot), sa = sin(rot);
    let px = null, py = null;
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * tMax;
      const r = exp(cos(t)) - 2 * cos(4 * t) - pow(sin(t / 12), 5);
      const lx = sin(t) * r * S, ly = -cos(t) * r * S;
      const x = e.x + lx * ca - ly * sa, y = e.y + lx * sa + ly * ca;
      if (px !== null) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = e.col(hue + (i / N) * 0.8, 0.7);
        D.seg(ctx, px, py, x, y);
      }
      px = x; py = y;
      if (i % 30 === 0) yield;
    }
  };

  /* flow: particles following a noise flow field (the generic organism) */
  GR.flow = function* (ctx, e) {
    const R = e.R, hue = R();
    const N = R.int(40, 110), L = R.int(60, 150);
    const fs = R.range(0.0015, 0.006), turns = R.range(1, 3.5), off = (e.seed % 1000) * 0.1;
    const rad = e.S * R.range(0.2, 0.6), up = !!e.up;
    const ps = [];
    for (let i = 0; i < N; i++) {
      const a = R() * TAU, r = rad * sqrt(R());
      ps.push({ x: e.x + cos(a) * r, y: e.y + sin(a) * r, t: i / N, w: R.range(0.5, 2.2) });
    }
    for (let s = 0; s < L; s++) {
      const life = 1 - s / L;
      ctx.globalCompositeOperation = up ? 'lighter' : 'source-over';
      ctx.lineCap = 'round';
      for (const p of ps) {
        let ang = e.W.noise(p.x * fs + off, p.y * fs) * TAU * turns;
        if (up) ang += CI.angleDiff(-PI / 2, ang) * 0.55;
        const nx = p.x + cos(ang) * 2, ny = p.y + sin(ang) * 2;
        ctx.lineWidth = p.w * (0.4 + 0.6 * life);
        ctx.strokeStyle = e.col(hue + p.t * 0.35 + (1 - life) * 0.25, 0.5 * life + 0.1);
        D.seg(ctx, p.x, p.y, nx, ny);
        p.x = nx; p.y = ny;
      }
      yield;
    }
  };

  GR.fire = function* (ctx, e) { e.up = true; yield* GR.flow(ctx, e); };

  /* spiro: hypotrochoid (spirograph) — numbers become geometry */
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  GR.spiro = function* (ctx, e) {
    const R = e.R, hue = R(), S = e.S * R.range(0.3, 0.6);
    const n = e.n ? CI.clamp(round(abs(e.n)), 2, 60) : R.int(3, 13);
    let m = R.int(1, max(1, n - 1));
    while (gcd(n, m) !== 1) m--;
    const r = m / n, d = r * R.range(0.5, 1.6), k = (1 - r) / r;
    const thMax = TAU * m, scale = S / (1 - r + d), rot = R() * TAU;
    let px = null, py = null, i = 0;
    for (let th = 0; th <= thMax + 0.01; th += 0.02, i++) {
      const lx = (1 - r) * cos(th) + d * cos(k * th), ly = (1 - r) * sin(th) - d * sin(k * th);
      const x = e.x + (lx * cos(rot) - ly * sin(rot)) * scale, y = e.y + (lx * sin(rot) + ly * cos(rot)) * scale;
      if (px !== null) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineWidth = 1;
        ctx.strokeStyle = e.col(hue + (th / thMax) * 0.7, 0.6);
        D.seg(ctx, px, py, x, y);
      }
      px = x; py = y;
      if (i % 40 === 0) yield;
    }
  };

  /* sparkle: a single small star */
  GR.sparkle = function* (ctx, e) {
    const R = e.R, hue = R(), S = e.S * R.range(0.6, 1.4);
    ctx.globalCompositeOperation = 'lighter';
    D.glow(ctx, e.x, e.y, S, e.rgb(hue, 1.2), 0.5);
    yield;
    const rays = R.pick([4, 4, 6, 8]), rot = R() * PI;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = e.col(hue + 0.1, 0.8, 1.4);
    for (let i = 0; i < rays; i++) {
      const a = rot + (i / rays) * TAU, L = S * (i % 2 ? 0.6 : 1.3);
      D.seg(ctx, e.x, e.y, e.x + cos(a) * L, e.y + sin(a) * L);
    }
  };

  /* tendril: luminous thread from the word to what it created */
  CI.tendril = function* (ctx, e) {
    const R = CI.rng(e.seed ^ 0x5bd1e995), hue = R();
    const x0 = e.ax, y0 = e.ay, x3 = e.x, y3 = e.y;
    const dx = x3 - x0, dy = y3 - y0, dist = sqrt(dx * dx + dy * dy);
    if (dist < 30) return;
    const nx = -dy / dist, ny = dx / dist;
    const b1 = R.range(-0.4, 0.4) * dist, b2 = R.range(-0.4, 0.4) * dist;
    const x1 = x0 + dx * 0.33 + nx * b1, y1 = y0 + dy * 0.33 + ny * b1;
    const x2 = x0 + dx * 0.66 + nx * b2, y2 = y0 + dy * 0.66 + ny * b2;
    const n = 28;
    let px = x0, py = y0;
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      const x = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
      const y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = e.col(hue + t * 0.5, 0.2 + 0.1 * sin(PI * t));
      D.seg(ctx, px, py, x, y);
      px = x; py = y;
      if (i % 3 === 0) yield;
    }
  };
})(window);
