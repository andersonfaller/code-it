/* code·it — composer: places the nodes as one connected chain.
   The first node sprouts from a root on the ground; each word grows from the previous one,
   each new line of text branches off a node of the line above. Placement looks for free
   space, avoids the text and the canvas edges, and only depends on earlier nodes, so typing
   never moves what is already drawn.                                                    */
(function (G) {
  'use strict';
  const CI = G.CI;
  const { cos, sin, sqrt, abs, max, min, floor, PI } = Math;

  CI.createComposer = function () {
    let viewKey = '', keys = [], placed = [], discs = [];
    let grid = new Map(), cs = 48;

    const cellKey = (cx, cy) => (cx + 512) * 4096 + (cy + 512);
    function gridAdd(idx) {
      const d = discs[idx];
      for (let cx = floor((d.x - d.r) / cs); cx <= floor((d.x + d.r) / cs); cx++) {
        for (let cy = floor((d.y - d.r) / cs); cy <= floor((d.y + d.r) / cs); cy++) {
          const k = cellKey(cx, cy);
          let a = grid.get(k);
          if (!a) grid.set(k, (a = []));
          a.push(idx);
        }
      }
    }
    function addDisc(x, y, r, o) { discs.push({ x, y, r, o }); gridAdd(discs.length - 1); }
    function rebuildGrid() { grid = new Map(); for (let i = 0; i < discs.length; i++) gridAdd(i); }
    function query(x, y, rad, fn) {
      for (let cx = floor((x - rad) / cs); cx <= floor((x + rad) / cs); cx++) {
        for (let cy = floor((y - rad) / cs); cy <= floor((y + rad) / cs); cy++) {
          const a = grid.get(cellKey(cx, cy));
          if (a) for (let i = 0; i < a.length; i++) fn(discs[a[i]]);
        }
      }
    }

    function bezier(c, t) {
      const u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t;
      return [a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0], a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1]];
    }

    // best spot for a node of radius r grown from parent P
    function search(P, nd, r, R, view, gap) {
      const u = view.u, near = 80 * u, cap = near, wide = 230 * u, maxR = 80 * u;
      const dmin = P.r + r + gap, dvar = (nd.accent ? 16 : 52) * u;
      const tb = view.textBox(nd.end);
      let best = null;
      const tries = 18;
      for (let k = 0; k < tries; k++) {
        const off = ((k + R()) / tries - 0.5) * 4.0;
        const a = P.dir + off;
        const L = dmin + R() * dvar;
        const x = P.x + cos(a) * L, y = P.y + sin(a) * L;
        const m = r + 8 * u;
        if (x < m || x > view.w - m || y < m || y > view.h - m) continue;
        let clr = min(cap, x - r, view.w - x - r, y - r, view.h - y - r);
        query(x, y, r + cap + maxR, (d) => {
          const c = sqrt((d.x - x) ** 2 + (d.y - y) ** 2) - d.r - r;
          if (c < clr) clr = c;
        });
        let cross = 0;
        for (let t = 0.3; t < 0.8; t += 0.2) {
          const px = P.x + (x - P.x) * t, py = P.y + (y - P.y) * t;
          let hit = false;
          query(px, py, maxR, (d) => {
            if (!hit && d.o !== P.idx && (d.x - px) ** 2 + (d.y - py) ** 2 < (d.r + view.lw * 1.5) ** 2) hit = true;
          });
          if (hit) cross++;
        }
        // crowding: how much is already drawn within a wide radius (the chain seeks open paper)
        let crowd = 0;
        query(x, y, wide, (d) => {
          if (d.r < view.lw * 2) return;
          const dd = sqrt((d.x - x) ** 2 + (d.y - y) ** 2);
          if (dd < wide) crowd += (1 - dd / wide) * (d.r / (35 * u));
        });
        let s = min(clr, near) - crowd * 14 * u - abs(off) * 14 * u - cross * 60 * u - sin(a) * 8 * u + (x / view.w - 0.5) * 24 * u;
        if (clr < 0) s -= 400 * u;
        if (x - r < tb.x + 20 * u && y - r < tb.y + 20 * u) s -= 400 * u;
        const kx = max(0, 1 - x / (view.w * 0.5)), ky = max(0, 1 - y / (view.h * 0.5));
        s -= kx * ky * 180 * u;
        if (!best || s > best.s) best = { x, y, a, s, clr, P };
      }
      return best;
    }

    function place(nodes, i, view) {
      const nd = nodes[i], u = view.u;
      const R = CI.rng(nd.seed ^ 0xa136aaad);
      const r = nd.baseR * nd.scale * u * 1.35 * R.range(0.9, 1.1);
      const gap = (nd.accent ? 12 : 28) * u;
      const discsBefore = discs.length;
      let best = null, root = null;

      if (i === 0) {
        root = { x: view.w * R.range(0.46, 0.64), y: view.h * 0.9, r: 0, dir: -PI / 2, idx: -1 };
        best = search(root, nd, r, R, view, gap);
      } else {
        const prev = nodes[i - 1];
        let parents = [i - 1], bonus = [0];
        if (nd.line !== prev.line && !nd.accent) {
          // a new line of text is a new branch: it may sprout from any earlier node,
          // preferably from the line just above (but not from its tip)
          parents = []; bonus = [];
          const step = Math.max(1, Math.ceil(i / 14));
          for (let j = i - 2; j >= 0; j--) {
            const above = nodes[j].line === prev.line;
            if (above || j % step === 0) { parents.push(j); bonus.push(above ? 24 * u : 0); }
          }
          if (!parents.length) { parents.push(i - 1); bonus.push(0); }
        }
        for (let q = 0; q < parents.length; q++) {
          const c = search(placed[parents[q]], nd, r, R, view, gap);
          if (c) c.s += bonus[q];
          if (c && (!best || c.s > best.s)) best = c;
        }
        if (!best || best.clr < gap * 0.5) {
          for (let j = i - 1, tried = 0; j >= 0 && tried < 30; j--, tried++) {
            if (parents.indexOf(j) >= 0) continue;
            const c = search(placed[j], nd, r, R, view, gap);
            if (c) c.s -= 30 * u;
            if (c && (!best || c.s > best.s)) best = c;
            if (best && best.clr >= gap) break;
          }
        }
      }
      if (!best) {
        const P = i === 0 ? root : placed[i - 1];
        const x = CI.clamp(P.x + R.range(-1, 1) * 80 * u, r, view.w - r);
        const y = CI.clamp(P.y - R.range(0.3, 1) * 80 * u, r, view.h - r);
        best = { x, y, a: Math.atan2(y - P.y, x - P.x), P };
      }

      const P = best.P;
      const dir0 = P.dir + CI.angleDiff(best.a, P.dir) * 0.5;
      const a2 = best.a + R.range(-0.4, 0.4);
      const p0 = P.r > 0 ? [P.x + cos(dir0) * P.r * 0.92, P.y + sin(dir0) * P.r * 0.92] : [P.x, P.y];
      const reach = nd.orient === 'up' ? 0.8 : 0.92;
      const p3 = [best.x - cos(a2) * r * reach, best.y - sin(a2) * r * reach];
      const len = sqrt((p3[0] - p0[0]) ** 2 + (p3[1] - p0[1]) ** 2);
      const curve = [
        p0,
        [p0[0] + cos(dir0) * len * 0.38, p0[1] + sin(dir0) * len * 0.38],
        [p3[0] - cos(a2) * len * 0.38, p3[1] - sin(a2) * len * 0.38],
        p3,
      ];

      addDisc(best.x, best.y, r, i);
      const samples = max(2, Math.round(len / (12 * u)));
      for (let s = 1; s < samples; s++) {
        const pt = bezier(curve, s / samples);
        addDisc(pt[0], pt[1], view.lw * 1.2, i);
      }
      return {
        idx: i, x: best.x, y: best.y, r, dir: a2, parent: P.idx, curve, root, discsBefore, len,
        rot: nd.orient === 'grow' ? a2 + PI / 2
          : nd.orient === 'lean' ? CI.clamp(CI.angleDiff(a2 + PI / 2, 0), -0.8, 0.8)
          : R.range(-0.18, 0.18),
      };
    }

    function compose(nodes, view) {
      const vk = view.w + 'x' + view.h;
      if (vk !== viewKey) {
        viewKey = vk; keys = []; placed = []; discs = []; cs = 48 * view.u;
        rebuildGrid();
      }
      let k = 0;
      while (k < keys.length && k < nodes.length && keys[k] === nodes[k].key) k++;
      if (k < placed.length) {
        discs.length = placed[k].discsBefore;
        placed.length = k; keys.length = k;
        rebuildGrid();
      }
      for (let i = k; i < nodes.length; i++) { placed.push(place(nodes, i, view)); keys.push(nodes[i].key); }
      return placed;
    }

    return { compose, bezier };
  };
})(window);
