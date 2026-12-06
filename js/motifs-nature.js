/* code·it — motifs, part 1: nature. Flat colour, thick black contour, few parts.
   Each motif is a generator drawn in local coordinates (origin at the node, rotated by
   e.rot; for "grow" motifs +y points back towards the stem). Every step restores state. */
(function (G) {
  'use strict';
  const CI = G.CI, MO = CI.motifs, D = CI.D, C = CI.COLORS, TAU = CI.TAU, PI = Math.PI;
  const { cos, sin, round, sqrt, min } = Math;
  const at = (ctx, e) => { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot); };

  MO.flower = function* (ctx, e) {
    const { r, w, R } = e;
    const n = e.n ? CI.clamp(round(e.n), 3, 16) : R.int(5, 8);
    const off = R() * TAU, ry = r * min(0.3, 1.6 / n);
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * TAU;
      at(ctx, e);
      D.ellipse(ctx, cos(a) * r * 0.52, sin(a) * r * 0.52, r * 0.48, ry, a, e.f1, w);
      ctx.restore();
      yield;
    }
    at(ctx, e); D.circle(ctx, 0, 0, r * 0.3, e.f2, w); ctx.restore();
  };

  MO.tree = function* (ctx, e) {
    const { r, w, R } = e;
    const kind = R.pick(['round', 'round', 'pine', 'lolly']);
    at(ctx, e);
    D.band(ctx, [[0, r * 0.98], [0, -r * 0.1]], C.brown, r * 0.16, w);
    ctx.restore();
    yield;
    at(ctx, e);
    if (kind === 'pine') {
      for (let k = 0; k < 3; k++) {
        const y = r * (0.45 - k * 0.42), hw = r * (0.72 - k * 0.16);
        D.poly(ctx, [[0, y - r * 0.62], [hw, y], [-hw, y]], e.f1, w);
      }
    } else if (kind === 'lolly') {
      D.circle(ctx, 0, -r * 0.3, r * 0.62, e.f1, w);
    } else {
      D.blob(ctx, [[0, -r * 0.45, r * 0.5], [-r * 0.4, -r * 0.08, r * 0.4], [r * 0.4, -r * 0.08, r * 0.4]], e.f1, w);
    }
    ctx.restore();
    yield;
    const fruits = e.n ? CI.clamp(round(e.n), 0, 9) : kind === 'pine' ? 0 : R.int(0, 3);
    at(ctx, e);
    for (let i = 0; i < fruits; i++) {
      const a = R() * TAU, d = R() * r * 0.35;
      D.circle(ctx, cos(a) * d, -r * 0.3 + sin(a) * d, r * 0.08, e.f2, w * 0.7);
    }
    ctx.restore();
  };

  MO.leaf = function* (ctx, e) {
    const { r, w, R } = e;
    const n = R.int(1, 3), spread = n === 1 ? 0 : n === 2 ? 0.45 : 0.7;
    for (let i = 0; i < n; i++) {
      const a = -PI / 2 + (n === 1 ? 0 : (i / (n - 1) - 0.5) * 2 * spread);
      at(ctx, e);
      D.leaf(ctx, 0, r * 0.9, a, r * (n === 1 ? 1.8 : 1.6), r * 0.42, e.f1, w);
      ctx.restore();
      yield;
    }
  };

  MO.fern = function* (ctx, e) {
    const { r, w, R } = e;
    const bend = R.range(-0.35, 0.35) * r, pairs = R.int(5, 7);
    const pt = (t) => { const u = 1 - t; return [2 * u * t * bend, u * u * r + t * t * -r]; };
    at(ctx, e);
    D.ink(ctx, w);
    ctx.beginPath(); ctx.moveTo(0, r); ctx.quadraticCurveTo(bend, 0, 0, -r); ctx.stroke();
    ctx.restore();
    yield;
    for (let k = 0; k < pairs; k++) {
      const t = 0.18 + (k / pairs) * 0.75, [x, y] = pt(t), L = r * 0.75 * (1 - t * 0.7);
      at(ctx, e);
      D.leaf(ctx, x, y, -PI / 2 - 1.0, L, L * 0.3, e.f1, w * 0.8);
      D.leaf(ctx, x, y, -PI / 2 + 1.0, L, L * 0.3, e.f1, w * 0.8);
      ctx.restore();
      yield;
    }
  };

  MO.cactus = function* (ctx, e) {
    const { r, w, R } = e;
    const yl = R.range(-0.1, 0.25) * r, yr = R.range(-0.35, 0.05) * r;
    at(ctx, e);
    D.band(ctx, [[0, yl], [-r * 0.52, yl], [-r * 0.52, yl - r * 0.45]], e.f1, r * 0.26, w);
    D.band(ctx, [[0, yr], [r * 0.5, yr], [r * 0.5, yr - r * 0.4]], e.f1, r * 0.26, w);
    ctx.restore();
    yield;
    at(ctx, e);
    D.band(ctx, [[0, r * 0.95], [0, -r * 0.72]], e.f1, r * 0.46, w);
    D.ink(ctx, w * 0.6);
    for (let i = 0; i < 5; i++) {
      const y = r * (0.6 - i * 0.3), s = i % 2 ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(s * r * 0.1, y); ctx.lineTo(s * r * 0.17, y - r * 0.06); ctx.stroke();
    }
    D.circle(ctx, 0, -r * 0.98, r * 0.14, e.f2, w * 0.8);
    ctx.restore();
  };

  MO.vine = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e);
    D.leaf(ctx, 0, r * 0.6, -PI / 2 - 0.6, r * 1.5, r * 0.45, e.f1, w);
    D.leaf(ctx, 0, r * 0.6, -PI / 2 + 0.6, r * 1.5, r * 0.45, e.f1, w);
    ctx.restore();
    yield;
    at(ctx, e);
    D.ink(ctx, w * 0.8);
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const a = i * 0.32, rr = r * 0.9 * (1 - i / 34);
      const x = cos(a - PI / 2) * rr * 0.5, y = -r * 0.4 + sin(a - PI / 2) * rr * 0.5 - r * 0.2 * (1 - i / 30);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  MO.sunflower = function* (ctx, e) {
    const { r, w, R } = e;
    const n = e.n ? CI.clamp(round(e.n), 6, 30) : R.int(13, 18);
    for (let i = 0; i < n; i += 3) {
      at(ctx, e);
      for (let k = i; k < min(n, i + 3); k++) {
        const a = (k / n) * TAU;
        D.leaf(ctx, cos(a) * r * 0.38, sin(a) * r * 0.38, a, r * 0.62, r * 0.17, e.f1, w * 0.85);
      }
      ctx.restore();
      yield;
    }
    at(ctx, e);
    D.circle(ctx, 0, 0, r * 0.44, e.f2, w);
    ctx.fillStyle = C.ink;
    for (let i = 1; i < 22; i++) {
      const a = i * 2.39996, d = r * 0.36 * sqrt(i / 22);
      ctx.beginPath(); ctx.arc(cos(a) * d, sin(a) * d, w * 0.38, 0, TAU); ctx.fill();
    }
    ctx.restore();
  };

  MO.mushroom = function* (ctx, e) {
    const { r, w, R } = e;
    at(ctx, e);
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, r * 0.95);
    ctx.quadraticCurveTo(-r * 0.26, r * 0.4, -r * 0.16, 0);
    ctx.lineTo(r * 0.16, 0);
    ctx.quadraticCurveTo(r * 0.26, r * 0.4, r * 0.2, r * 0.95);
    ctx.closePath();
    D.finish(ctx, C.white, w);
    ctx.restore();
    yield;
    at(ctx, e);
    ctx.beginPath(); ctx.ellipse(0, r * 0.05, r * 0.92, r * 0.78, 0, PI, TAU); ctx.closePath();
    D.finish(ctx, e.f1, w);
    const spots = R.int(3, 5);
    for (let i = 0; i < spots; i++) {
      const a = PI * (1.18 + (0.64 * (i + R() * 0.6)) / spots), d = R.range(0.35, 0.6);
      D.circle(ctx, cos(a) * r * 0.92 * d, r * 0.05 + sin(a) * r * 0.78 * d, r * R.range(0.08, 0.13), C.white, w * 0.6);
    }
    ctx.restore();
  };

  MO.root = function* (ctx, e) {
    const { r, w, R } = e;
    at(ctx, e);
    D.ink(ctx, w * 0.8);
    for (let k = 0; k < 4; k++) {
      let x = 0, y = -r * 0.1, a = -PI / 2 + (k - 1.5) * 0.55;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) { a += R.range(-0.4, 0.4); x += cos(a) * r * 0.17; y += sin(a) * r * 0.17; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
    yield;
    at(ctx, e); D.ellipse(ctx, 0, r * 0.25, r * 0.38, r * 0.5, 0, e.f1, w); ctx.restore();
  };

  MO.fire = function* (ctx, e) {
    const { r, w } = e;
    const flame = (s, dy, fill) => {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.85 * s + dy);
      ctx.bezierCurveTo(-r * 0.95 * s, r * 0.4 * s + dy, -r * 0.35 * s, -r * 0.3 * s + dy, 0, -r * s + dy);
      ctx.bezierCurveTo(r * 0.1 * s, -r * 0.55 * s + dy, r * 0.95 * s, -r * 0.1 * s + dy, 0, r * 0.85 * s + dy);
      ctx.closePath();
      D.finish(ctx, fill, w);
    };
    at(ctx, e); flame(1, 0, e.f1); ctx.restore();
    yield;
    at(ctx, e); flame(0.55, r * 0.35, e.f2); ctx.restore();
  };

  MO.sun = function* (ctx, e) {
    const { r, w, R } = e;
    const n = e.n ? CI.clamp(round(e.n), 3, 24) : R.int(8, 12), tri = R() < 0.4, off = R() * TAU;
    for (let i = 0; i < n; i += 2) {
      at(ctx, e);
      for (let k = i; k < min(n, i + 2); k++) {
        const a = off + (k / n) * TAU;
        if (tri) {
          const s = PI / n * 0.55;
          D.poly(ctx, [[cos(a - s) * r * 0.66, sin(a - s) * r * 0.66], [cos(a) * r * 1.12, sin(a) * r * 1.12],
            [cos(a + s) * r * 0.66, sin(a + s) * r * 0.66]], e.f2, w);
        } else {
          D.line(ctx, cos(a) * r * 0.78, sin(a) * r * 0.78, cos(a) * r * 1.12, sin(a) * r * 1.12, w * 1.1);
        }
      }
      ctx.restore();
      yield;
    }
    at(ctx, e); D.circle(ctx, 0, 0, r * 0.62, e.f1, w); ctx.restore();
  };

  MO.moon = function* (ctx, e) {
    const { r, w, R } = e;
    const R1 = r * 0.85, d = R1 * 0.5, R2 = R1 * 0.82;
    const x = (d * d + R1 * R1 - R2 * R2) / (2 * d), y = sqrt(Math.max(0, R1 * R1 - x * x));
    const tA = Math.atan2(y, x), tB = Math.atan2(y, x - d);
    at(ctx, e);
    ctx.rotate(R.range(-0.8, 0.8));
    ctx.beginPath();
    ctx.arc(0, 0, R1, tA, TAU - tA, false);
    ctx.arc(d, 0, R2, TAU - tB, tB, true);
    ctx.closePath();
    D.finish(ctx, e.f1, w);
    ctx.restore();
  };

  MO.star = function* (ctx, e) {
    const { r, w } = e;
    const n = e.n ? CI.clamp(round(e.n), 3, 12) : 5, pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = -PI / 2 + (i / (n * 2)) * TAU, d = i % 2 ? r * 0.45 : r;
      pts.push([cos(a) * d, sin(a) * d]);
    }
    at(ctx, e); D.poly(ctx, pts, e.f1, w); ctx.restore();
  };

  MO.planet = function* (ctx, e) {
    const { r, w } = e;
    const ring = (from, to) => {
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r * 0.3, 0, from, to);
      ctx.lineCap = 'round';
      ctx.lineWidth = r * 0.12 + 2 * w; ctx.strokeStyle = C.ink; ctx.stroke();
      ctx.lineWidth = r * 0.12; ctx.strokeStyle = e.f2; ctx.stroke();
    };
    at(ctx, e); ctx.rotate(-0.35); ring(PI, TAU); ctx.restore();
    yield;
    at(ctx, e); ctx.rotate(-0.35); D.circle(ctx, 0, 0, r * 0.58, e.f1, w); ring(0.05, PI - 0.05); ctx.restore();
  };

  MO.cloud = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e);
    D.blob(ctx, [[-r * 0.5, r * 0.12, r * 0.38], [0, -r * 0.15, r * 0.52], [r * 0.52, r * 0.1, r * 0.4], [0, r * 0.22, r * 0.36]],
      e.f1 === C.white ? C.white : e.f1, w);
    ctx.restore();
  };

  MO.rain = function* (ctx, e) {
    const { r, w, R } = e;
    at(ctx, e);
    D.blob(ctx, [[-r * 0.42, -r * 0.18, r * 0.32], [0, -r * 0.4, r * 0.42], [r * 0.44, -r * 0.2, r * 0.32], [0, -r * 0.1, r * 0.3]], C.white, w);
    ctx.restore();
    yield;
    const n = e.n ? CI.clamp(round(e.n), 1, 7) : R.int(2, 4);
    for (let i = 0; i < n; i++) {
      at(ctx, e);
      D.drop(ctx, (i - (n - 1) / 2) * r * 0.36, r * (0.5 + (i % 2) * 0.22), r * 0.12, e.f2, w * 0.8);
      ctx.restore();
      yield;
    }
  };

  MO.lightning = function* (ctx, e) {
    const { r, w } = e;
    const p = [[0.18, -1], [-0.48, 0.12], [-0.04, 0.12], [-0.24, 1], [0.48, -0.2], [0.06, -0.2], [0.34, -1]];
    at(ctx, e); D.poly(ctx, p.map(([x, y]) => [x * r, y * r]), e.f1, w); ctx.restore();
  };

  MO.wind = function* (ctx, e) {
    const { r, w, R } = e;
    for (let k = 0; k < 3; k++) {
      const y = (k - 1) * r * 0.42, L = r * R.range(0.8, 1.3), pts = [];
      for (let x = -r; x <= -r + L; x += r * 0.1) pts.push([x, y]);
      let a = -PI / 2, rr = r * 0.22, cx = -r + L, cy = y - rr;
      for (let i = 0; i < 14; i++) { a += 0.42; rr *= 0.93; pts.push([cx + cos(a) * rr, cy + sin(a) * rr]); }
      at(ctx, e); D.band(ctx, pts, e.f1, w * 1.1, w * 0.9); ctx.restore();
      yield;
    }
  };

  MO.wave = function* (ctx, e) {
    const { r, w, R } = e;
    const ph = R() * TAU;
    at(ctx, e);
    ctx.beginPath();
    ctx.moveTo(-r, r * 0.55);
    for (let i = 0; i <= 24; i++) {
      const x = -r + (i / 24) * 2 * r;
      ctx.lineTo(x, -r * 0.05 + sin(ph + (i / 24) * 2.2 * PI) * r * 0.22);
    }
    ctx.lineTo(r, r * 0.55);
    ctx.closePath();
    D.finish(ctx, e.f1, w);
    ctx.restore();
    yield;
    at(ctx, e);
    D.ink(ctx, w);
    for (const [y0, k] of [[-r * 0.6, 0.7], [r * 0.3, 0.8]]) {
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const x = -r * k + (i / 16) * 2 * r * k;
        const y = y0 + sin(ph + 1 + (i / 16) * 2 * PI) * r * 0.1;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  MO.drop = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e);
    D.drop(ctx, 0, 0, r * 0.72, e.f1, w);
    D.ellipse(ctx, -r * 0.22, r * 0.22, r * 0.1, r * 0.18, 0.3, C.white, 0);
    ctx.restore();
  };

  MO.fish = function* (ctx, e) {
    const { r, w, R } = e;
    const flip = R() < 0.5 ? -1 : 1;
    at(ctx, e);
    ctx.scale(flip, 1);
    D.poly(ctx, [[r * 0.6, 0], [r * 1.05, -r * 0.42], [r * 1.05, r * 0.42]], e.f1, w);
    D.ellipse(ctx, 0, 0, r * 0.75, r * 0.45, 0, e.f1, w);
    ctx.restore();
    yield;
    at(ctx, e);
    ctx.scale(flip, 1);
    D.ink(ctx, w * 0.8);
    ctx.beginPath(); ctx.arc(-r * 0.15, 0, r * 0.32, -0.9, 0.9); ctx.stroke();
    D.circle(ctx, -r * 0.45, -r * 0.1, r * 0.1, C.white, w * 0.6);
    D.circle(ctx, -r * 0.45, -r * 0.1, r * 0.04, C.ink, 0);
    D.band(ctx, [[r * 0.2, -r * 0.36], [r * 0.25, 0], [r * 0.2, r * 0.36]], e.f2, r * 0.08, w * 0.6);
    ctx.restore();
  };

  MO.bird = function* (ctx, e) {
    const { r, w, R } = e;
    const flip = R() < 0.5 ? -1 : 1;
    at(ctx, e);
    ctx.scale(flip, 1);
    D.poly(ctx, [[-r * 0.4, 0], [-r * 1.0, -r * 0.3], [-r * 0.92, r * 0.18]], e.f1, w);
    D.line(ctx, -r * 0.1, r * 0.55, -r * 0.15, r * 0.85, w * 0.8);
    D.line(ctx, r * 0.12, r * 0.55, r * 0.1, r * 0.85, w * 0.8);
    D.blob(ctx, [[0, r * 0.12, r * 0.52], [r * 0.42, -r * 0.32, r * 0.32]], e.f1, w);
    ctx.restore();
    yield;
    at(ctx, e);
    ctx.scale(flip, 1);
    D.poly(ctx, [[r * 0.7, -r * 0.4], [r * 1.0, -r * 0.3], [r * 0.7, -r * 0.2]], e.f2, w * 0.8);
    D.circle(ctx, r * 0.5, -r * 0.38, r * 0.06, C.ink, 0);
    D.ink(ctx, w * 0.8);
    ctx.beginPath(); ctx.arc(-r * 0.05, r * 0.05, r * 0.3, 0.2, PI - 0.4); ctx.stroke();
    ctx.restore();
  };

  MO.butterfly = function* (ctx, e) {
    const { r, w } = e;
    for (const s of [-1, 1]) {
      at(ctx, e);
      D.ellipse(ctx, s * r * 0.42, -r * 0.25, r * 0.48, r * 0.38, s * 0.5, e.f1, w);
      D.ellipse(ctx, s * r * 0.32, r * 0.32, r * 0.32, r * 0.25, -s * 0.4, e.f2, w);
      D.circle(ctx, s * r * 0.5, -r * 0.3, r * 0.1, C.white, w * 0.6);
      ctx.restore();
      yield;
    }
    at(ctx, e);
    D.line(ctx, 0, -r * 0.45, 0, r * 0.5, w * 2.2);
    D.ink(ctx, w * 0.7);
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, -r * 0.45); ctx.quadraticCurveTo(s * r * 0.1, -r * 0.8, s * r * 0.32, -r * 0.92); ctx.stroke();
      D.circle(ctx, s * r * 0.32, -r * 0.92, w * 0.8, C.ink, 0);
    }
    ctx.restore();
  };

  MO.mountain = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e);
    D.poly(ctx, [[r * 0.05, r * 0.7], [r * 0.5, -r * 0.45], [r * 1.0, r * 0.7]], e.f1, w);
    ctx.restore();
    yield;
    at(ctx, e);
    D.poly(ctx, [[-r, r * 0.7], [-r * 0.15, -r * 0.9], [r * 0.7, r * 0.7]], e.f1, w);
    D.poly(ctx, [[-r * 0.47, -r * 0.29], [-r * 0.15, -r * 0.9], [r * 0.18, -r * 0.27], [r * 0.02, -r * 0.38],
      [-r * 0.13, -r * 0.22], [-r * 0.3, -r * 0.4]], e.f2, w);
    ctx.restore();
  };

  MO.heart = function* (ctx, e) {
    const { r, w } = e;
    at(ctx, e);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.85);
    ctx.bezierCurveTo(-r * 1.25, -r * 0.05, -r * 0.55, -r * 0.95, 0, -r * 0.35);
    ctx.bezierCurveTo(r * 0.55, -r * 0.95, r * 1.25, -r * 0.05, 0, r * 0.85);
    ctx.closePath();
    D.finish(ctx, e.f1, w);
    ctx.restore();
  };
})(window);
