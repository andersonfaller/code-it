/* code·it — runtime part 2: matrices, linear algebra and numeric calculus. */
(function (G) {
  (G.CI.rt = G.CI.rt || []).push(function linalgPart(L) {
    'use strict';
    const H = L.__h, M = Math;
    const { isNum, isVec, isMat, err, shapeStr, map1, map2 } = H;
    const copy = (A) => A.map((r) => r.slice());
    const needMat = (A, name) => { if (!isMat(A)) err(name + ': espera uma matriz, recebeu ' + shapeStr(A)); };
    const needSquare = (A, name) => { needMat(A, name); if (A.length !== A[0].length) err(name + ': a matriz precisa ser quadrada, é ' + shapeStr(A)); };
    const EPS = 1e-12;

    /* construction */
    const grid = (r, c, f) => Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => f(i, j)));
    L.zeros = (r, c) => (c === undefined ? new Array(r).fill(0) : grid(r, c, () => 0));
    L.ones = (r, c) => (c === undefined ? new Array(r).fill(1) : grid(r, c, () => 1));
    L.eye = L.identity = (n) => grid(n, n, (i, j) => (i === j ? 1 : 0));
    L.diag = (x) => (isMat(x) ? x.map((r, i) => r[i]).slice(0, M.min(x.length, x[0].length)) : grid(x.length, x.length, (i, j) => (i === j ? x[i] : 0)));
    L.transpose = L.T = (A) => {
      if (isVec(A)) return A.map((v) => [v]);
      needMat(A, 'transpose');
      return A[0].map((_, j) => A.map((r) => r[j]));
    };
    L.reshape = (x, r, c) => {
      const v = H.flat([x]);
      if (r * c !== v.length) err('reshape: ' + v.length + ' elementos não formam ' + r + '×' + c);
      return grid(r, c, (i, j) => v[i * c + j]);
    };
    L.trace = (A) => { needSquare(A, 'trace'); return A.reduce((s, r, i) => s + r[i], 0); };
    L.row = (A, i) => A[i].slice();
    L.col = (A, j) => A.map((r) => r[j]);

    /* algebraic product: number·x, matrix·matrix, matrix·vector, vector·vector (= dot) */
    function mul2(a, b) {
      if (isNum(a) || isNum(b)) return map2((x, y) => x * y, a, b, 'mul');
      const am = isMat(a), bm = isMat(b);
      const bad = () => err('mul: dimensões incompatíveis, ' + shapeStr(a) + ' · ' + shapeStr(b));
      if (am && bm) {
        if (a[0].length !== b.length) bad();
        return a.map((r) => b[0].map((_, j) => { let s = 0; for (let k = 0; k < r.length; k++) s += r[k] * b[k][j]; return s; }));
      }
      if (am && isVec(b)) { if (a[0].length !== b.length) bad(); return a.map((r) => L.dot(r, b)); }
      if (isVec(a) && bm) { if (a.length !== b.length) bad(); return b[0].map((_, j) => a.reduce((s, v, k) => s + v * b[k][j], 0)); }
      if (isVec(a) && isVec(b)) return L.dot(a, b);
      return bad();
    }
    L.mul = (...xs) => xs.reduce(mul2);
    L.outer = (a, b) => a.map((x) => b.map((y) => x * y));

    /* LU with partial pivoting: P·A = L·U */
    function luDecomp(A) {
      const n = A.length, U = copy(A), Lm = L.eye(n), perm = A.map((_, i) => i);
      let sign = 1;
      for (let k = 0; k < n; k++) {
        let p = k;
        for (let i = k + 1; i < n; i++) if (M.abs(U[i][k]) > M.abs(U[p][k])) p = i;
        if (p !== k) {
          [U[k], U[p]] = [U[p], U[k]]; [perm[k], perm[p]] = [perm[p], perm[k]]; sign = -sign;
          for (let j = 0; j < k; j++) [Lm[k][j], Lm[p][j]] = [Lm[p][j], Lm[k][j]];
        }
        if (M.abs(U[k][k]) < EPS) continue;
        for (let i = k + 1; i < n; i++) {
          const f = U[i][k] / U[k][k];
          Lm[i][k] = f;
          for (let j = k; j < n; j++) U[i][j] -= f * U[k][j];
        }
      }
      return { L: Lm, U, perm, sign };
    }
    L.lu = (A) => { needSquare(A, 'lu'); const d = luDecomp(A); return { L: d.L, U: d.U, P: d.perm.map((p) => L.eye(A.length)[p]) }; };
    L.det = (A) => {
      needSquare(A, 'det');
      const d = luDecomp(A);
      return d.U.reduce((s, r, i) => s * r[i], d.sign);
    };

    /* Gauss–Jordan elimination on [A | B] */
    function gaussJordan(A, B, name) {
      const n = A.length, m = B[0].length, X = A.map((r, i) => r.concat(B[i]));
      for (let k = 0; k < n; k++) {
        let p = k;
        for (let i = k + 1; i < n; i++) if (M.abs(X[i][k]) > M.abs(X[p][k])) p = i;
        if (M.abs(X[p][k]) < 1e-11) err(name + ': a matriz é singular (det = 0)');
        [X[k], X[p]] = [X[p], X[k]];
        const piv = X[k][k];
        for (let j = 0; j < n + m; j++) X[k][j] /= piv;
        for (let i = 0; i < n; i++) {
          if (i === k || !X[i][k]) continue;
          const f = X[i][k];
          for (let j = 0; j < n + m; j++) X[i][j] -= f * X[k][j];
        }
      }
      return X.map((r) => r.slice(n));
    }
    L.inv = (A) => { needSquare(A, 'inv'); return gaussJordan(A, L.eye(A.length), 'inv'); };
    L.solve = (A, b) => {
      needSquare(A, 'solve');
      const vec = isVec(b);
      if ((vec ? b.length : b.length) !== A.length) err('solve: ' + shapeStr(A) + ' com ' + shapeStr(b));
      const X = gaussJordan(A, vec ? b.map((v) => [v]) : b, 'solve');
      return vec ? X.map((r) => r[0]) : X;
    };
    L.mpow = (A, k) => {
      needSquare(A, 'mpow');
      if (k < 0) { A = L.inv(A); k = -k; }
      let R = L.eye(A.length), B = A;
      for (; k > 0; k >>= 1) { if (k & 1) R = mul2(R, B); B = mul2(B, B); }
      return R;
    };
    L.rank = (A) => {
      needMat(A, 'rank');
      const X = copy(A), rows = X.length, cols = X[0].length;
      let r = 0;
      for (let c = 0; c < cols && r < rows; c++) {
        let p = r;
        for (let i = r + 1; i < rows; i++) if (M.abs(X[i][c]) > M.abs(X[p][c])) p = i;
        if (M.abs(X[p][c]) < 1e-10) continue;
        [X[r], X[p]] = [X[p], X[r]];
        for (let i = r + 1; i < rows; i++) {
          const f = X[i][c] / X[r][c];
          for (let j = c; j < cols; j++) X[i][j] -= f * X[r][j];
        }
        r++;
      }
      return r;
    };
    L.rref = (A) => {
      needMat(A, 'rref');
      const X = copy(A), rows = X.length, cols = X[0].length;
      let r = 0;
      for (let c = 0; c < cols && r < rows; c++) {
        let p = r;
        for (let i = r + 1; i < rows; i++) if (M.abs(X[i][c]) > M.abs(X[p][c])) p = i;
        if (M.abs(X[p][c]) < 1e-10) continue;
        [X[r], X[p]] = [X[p], X[r]];
        const piv = X[r][c];
        for (let j = 0; j < cols; j++) X[r][j] /= piv;
        for (let i = 0; i < rows; i++) {
          if (i === r) continue;
          const f = X[i][c];
          for (let j = 0; j < cols; j++) X[i][j] -= f * X[r][j];
        }
        r++;
      }
      return X.map((row) => row.map((v) => (M.abs(v) < 1e-12 ? 0 : v)));
    };

    /* QR by modified Gram–Schmidt */
    function qrDecomp(A) {
      const m = A.length, n = A[0].length, Q = L.zeros(m, n), R = L.zeros(n, n), V = copy(A);
      for (let j = 0; j < n; j++) {
        let nr = 0;
        for (let i = 0; i < m; i++) nr += V[i][j] ** 2;
        nr = M.sqrt(nr);
        R[j][j] = nr;
        for (let i = 0; i < m; i++) Q[i][j] = nr > EPS ? V[i][j] / nr : 0;
        for (let k = j + 1; k < n; k++) {
          let s = 0;
          for (let i = 0; i < m; i++) s += Q[i][j] * V[i][k];
          R[j][k] = s;
          for (let i = 0; i < m; i++) V[i][k] -= s * Q[i][j];
        }
      }
      return { Q, R };
    }
    L.qr = (A) => { needMat(A, 'qr'); return qrDecomp(A); };

    /* complex numbers appear only as eigenvalues or polynomial roots */
    class Cx {
      constructor(re, im) { this.re = re; this.im = im; }
      __show(f) { return f(this.re) + (this.im < 0 ? ' − ' : ' + ') + f(M.abs(this.im)) + 'i'; }
      toString() { return this.re + (this.im < 0 ? '-' : '+') + M.abs(this.im) + 'i'; }
    }
    H.Cx = Cx;
    function eig2(a, b, c, d) {
      const tr = a + d, dt = a * d - b * c, disc = (tr * tr) / 4 - dt;
      if (disc >= 0) { const s = M.sqrt(disc); return [tr / 2 + s, tr / 2 - s]; }
      const s = M.sqrt(-disc);
      return [new Cx(tr / 2, s), new Cx(tr / 2, -s)];
    }
    function eigvals(A) {
      let a = copy(A), n = a.length, iter = 0, total = 0;
      const out = [];
      const shrink = (k) => { a = a.slice(0, k).map((r) => r.slice(0, k)); n = k; iter = 0; };
      while (n > 0 && total < 5000) {
        if (n === 1) { out.push(a[0][0]); break; }
        const s1 = M.abs(a[n - 1][n - 1]) + M.abs(a[n - 2][n - 2]) || 1;
        if (M.abs(a[n - 1][n - 2]) < 1e-13 * s1) { out.push(a[n - 1][n - 1]); shrink(n - 1); continue; }
        if (n === 2 || M.abs(a[n - 2][n - 3]) < 1e-13 * (M.abs(a[n - 2][n - 2]) + M.abs(a[n - 3][n - 3]) || 1)) {
          const ev = eig2(a[n - 2][n - 2], a[n - 2][n - 1], a[n - 1][n - 2], a[n - 1][n - 1]);
          if (!isNum(ev[0]) || iter > 60) { out.push(...ev); shrink(n - 2); continue; }
        }
        const ev = eig2(a[n - 2][n - 2], a[n - 2][n - 1], a[n - 1][n - 2], a[n - 1][n - 1]);
        let mu = isNum(ev[0]) ? (M.abs(ev[0] - a[n - 1][n - 1]) < M.abs(ev[1] - a[n - 1][n - 1]) ? ev[0] : ev[1]) : ev[0].re;
        if (iter && iter % 11 === 0) mu += 0.37 * M.abs(a[n - 1][n - 2]);
        for (let i = 0; i < n; i++) a[i][i] -= mu;
        const { Q, R } = qrDecomp(a);
        a = mul2(R, Q);
        for (let i = 0; i < n; i++) a[i][i] += mu;
        iter++; total++;
      }
      const key = (v) => (isNum(v) ? v : v.re);
      return out.sort((x, y) => key(y) - key(x));
    }
    function nullVector(A, lam) {
      const n = A.length;
      const B = A.map((r, i) => r.map((v, j) => v - (i === j ? lam + 1e-10 * (1 + M.abs(lam)) : 0)));
      let x = A.map((_, i) => 1 / M.sqrt(n) + i * 1e-3);
      for (let k = 0; k < 3; k++) {
        try { x = L.solve(B, x); } catch (e) { break; }
        const nr = L.norm(x);
        if (!nr || !isFinite(nr)) break;
        x = x.map((v) => v / nr);
      }
      const big = x.reduce((m, v) => (M.abs(v) > M.abs(m) ? v : m), 0);
      return big < 0 ? x.map((v) => -v) : x;
    }
    L.eigvals = (A) => { needSquare(A, 'eigvals'); return eigvals(A); };
    L.eig = (A) => {
      needSquare(A, 'eig');
      const values = eigvals(A);
      return { values, vectors: values.map((v) => (isNum(v) ? nullVector(A, v) : null)) };
    };

    /* polynomials: coefficients from the highest power, [1, 0, -2] = x² − 2 */
    L.polyval = (c, x) => map1((v) => c.reduce((s, k) => s * v + k, 0), x);
    L.roots = (c) => {
      c = c.slice();
      while (c.length && !c[0]) c.shift();
      const n = c.length - 1;
      if (n < 1) return [];
      const C = L.zeros(n, n);
      for (let j = 0; j < n; j++) C[0][j] = -c[j + 1] / c[0];
      for (let i = 1; i < n; i++) C[i][i - 1] = 1;
      return eigvals(C).map((v) => (isNum(v) ? +v.toPrecision(13) : v));
    };
    L.polyfit = (x, y, deg) => {
      deg = deg === undefined ? 1 : deg;
      const V = x.map((v) => Array.from({ length: deg + 1 }, (_, j) => v ** (deg - j)));
      const Vt = L.transpose(V);
      return L.solve(mul2(Vt, V), mul2(Vt, y));
    };

    /* calculus */
    L.deriv = (f, x) => {
      if (x === undefined) { const g = (t) => L.deriv(f, t); g.__label = (f.__label || f.name || 'f') + "'"; return g; }
      return map1((v) => {
        const h = 1e-3 * M.max(1, M.abs(v));
        return (-f(v + 2 * h) + 8 * f(v + h) - 8 * f(v - h) + f(v - 2 * h)) / (12 * h);
      }, x);
    };
    function simpson(f, a, b, eps, whole, fa, fm, fb, depth) {
      const m = (a + b) / 2, lm = (a + m) / 2, rm = (m + b) / 2;
      const flm = f(lm), frm = f(rm);
      const left = ((m - a) / 6) * (fa + 4 * flm + fm), right = ((b - m) / 6) * (fm + 4 * frm + fb);
      if (depth <= 0 || M.abs(left + right - whole) <= 15 * eps) return left + right + (left + right - whole) / 15;
      return simpson(f, a, m, eps / 2, left, fa, flm, fm, depth - 1) + simpson(f, m, b, eps / 2, right, fm, frm, fb, depth - 1);
    }
    L.integrate = (f, a, b) => {
      if (!isFinite(a) || !isFinite(b)) {
        const g = (t) => { const c = M.cos(t); return f(M.tan(t)) / (c * c); };
        const lim = M.PI / 2 - 1e-9;
        return L.integrate(g, isFinite(a) ? M.atan(a) : -lim * M.sign(-a), isFinite(b) ? M.atan(b) : lim * M.sign(b));
      }
      const fa = f(a), fb = f(b), fm = f((a + b) / 2);
      return simpson(f, a, b, 1e-10, ((b - a) / 6) * (fa + 4 * fm + fb), fa, fm, fb, 40);
    };
    L.root = (f, a, b) => {
      if (b === undefined) {
        let x = a;
        for (let i = 0; i < 100; i++) {
          const d = L.deriv(f, x);
          if (!d) break;
          const nx = x - f(x) / d;
          if (M.abs(nx - x) < 1e-13 * M.max(1, M.abs(x))) return nx;
          x = nx;
        }
        if (M.abs(f(x)) < 1e-9) return x;
        err('root: não convergiu perto de ' + a + '; tente root(f, a, b) com f(a) e f(b) de sinais opostos');
      }
      let fa = f(a), fb = f(b);
      if (fa === 0) return a;
      if (fb === 0) return b;
      if (fa * fb > 0) err('root: f(' + a + ') e f(' + b + ') têm o mesmo sinal');
      for (let i = 0; i < 200; i++) {
        const m = (a + b) / 2, fm = f(m);
        if (fm === 0 || (b - a) / 2 < 1e-15 * M.max(1, M.abs(m))) return m;
        if (fa * fm < 0) { b = m; fb = fm; } else { a = m; fa = fm; }
      }
      return (a + b) / 2;
    };
    /* ode((t, y) => -y, 1, 0, 5) → { t: [...], y: [...] }  (Runge–Kutta 4; y can be a vector) */
    L.ode = (f, y0, t0, t1, n) => {
      n = n || 200;
      const h = (t1 - t0) / n, ts = [t0], ys = [y0];
      const ax = (a, k, b) => map2((p, q) => p + k * q, a, b, 'ode');
      let y = y0, t = t0;
      for (let i = 0; i < n; i++) {
        const k1 = f(t, y), k2 = f(t + h / 2, ax(y, h / 2, k1)), k3 = f(t + h / 2, ax(y, h / 2, k2)), k4 = f(t + h, ax(y, h, k3));
        const s = map2((p, q) => p + q, map2((p, q) => p + 2 * q, k1, k2, 'ode'), map2((p, q) => 2 * p + q, k3, k4, 'ode'), 'ode');
        y = ax(y, h / 6, s);
        t = t0 + (i + 1) * h;
        ts.push(t); ys.push(y);
      }
      return { t: ts, y: ys };
    };
  });
})(window);
