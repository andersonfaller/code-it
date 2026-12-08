/* code·it — runtime part 1: numbers, element-wise functions, arrays, statistics, vectors.
   Runtime parts are self-contained functions: they are serialized into a Web Worker, so they must
   not use anything from the surrounding file. Each one adds its functions to the library L.
   Vectors are plain arrays [1, 2, 3]; matrices are arrays of rows [[1, 2], [3, 4]].          */
(function (G) {
  (G.CI.rt = G.CI.rt || []).push(function mathPart(L) {
    'use strict';
    const H = (L.__h = L.__h || {});
    const M = Math;
    const isNum = (x) => typeof x === 'number';
    const isArr = Array.isArray;
    const isVec = (x) => isArr(x) && x.every(isNum);
    const isMat = (x) => isArr(x) && x.length > 0 && isArr(x[0]) && x[0].length > 0 &&
      x.every((r) => isArr(r) && r.length === x[0].length && r.every(isNum));
    const err = (msg) => { throw new Error(msg); };
    const shapeStr = (x) => (isMat(x) ? x.length + '×' + x[0].length : isArr(x) ? 'vetor(' + x.length + ')' : 'número');
    const map1 = (f, x) => (isArr(x) ? x.map((v) => map1(f, v)) : f(x));
    function map2(f, a, b, name) {
      const A = isArr(a), B = isArr(b);
      if (!A && !B) return f(a, b);
      if (A && B) {
        if (a.length !== b.length) err(name + ': tamanhos diferentes, ' + shapeStr(a) + ' e ' + shapeStr(b));
        return a.map((v, i) => map2(f, v, b[i], name));
      }
      return A ? a.map((v) => map2(f, v, b, name)) : b.map((v) => map2(f, a, v, name));
    }
    const flat = (xs) => { const out = []; const go = (v) => (isArr(v) ? v.forEach(go) : out.push(v)); go(xs); return out; };
    const nums = (args, name) => {
      const v = flat(args);
      if (!v.length) err(name + ': lista vazia');
      return v;
    };
    Object.assign(H, { isNum, isArr, isVec, isMat, err, shapeStr, map1, map2, flat });

    /* constants */
    Object.assign(L, { pi: M.PI, PI: M.PI, 'π': M.PI, e: M.E, E: M.E, tau: 2 * M.PI, 'τ': 2 * M.PI,
      phi: (1 + M.sqrt(5)) / 2, 'φ': (1 + M.sqrt(5)) / 2, inf: Infinity });

    /* element-wise: sin([0, pi/2]) → [0, 1] */
    const unary = {
      abs: M.abs, sqrt: M.sqrt, cbrt: M.cbrt, exp: M.exp, ln: M.log, log10: M.log10, log2: M.log2,
      sin: M.sin, cos: M.cos, tan: M.tan, asin: M.asin, acos: M.acos, atan: M.atan,
      sinh: M.sinh, cosh: M.cosh, tanh: M.tanh, asinh: M.asinh, acosh: M.acosh, atanh: M.atanh,
      sec: (x) => 1 / M.cos(x), csc: (x) => 1 / M.sin(x), cot: (x) => 1 / M.tan(x),
      floor: M.floor, ceil: M.ceil, trunc: M.trunc, sign: M.sign,
      deg: (x) => (x * 180) / M.PI, rad: (x) => (x * M.PI) / 180,
    };
    for (const k in unary) { const f = unary[k]; L[k] = (x) => map1(f, x); }
    L.log = (x, base) => (base === undefined ? map1(M.log, x) : map1((v) => M.log(v) / M.log(base), x));
    L.round = (x, d) => map1((v) => { const p = 10 ** (d || 0); return M.round(v * p) / p; }, x);
    L.pow = (a, b) => map2(M.pow, a, b, 'pow');
    L.atan2 = (y, x) => map2(M.atan2, y, x, 'atan2');
    L.mod = (a, b) => map2((x, y) => ((x % y) + y) % y, a, b, 'mod');
    L.hypot = (...a) => M.hypot(...flat(a));
    L.clamp = (x, lo, hi) => map1((v) => M.min(hi, M.max(lo, v)), x);
    L.min = (...a) => M.min(...nums(a, 'min'));
    L.max = (...a) => M.max(...nums(a, 'max'));

    /* integers */
    function gamma(x) {
      if (x < 0.5) return M.PI / (M.sin(M.PI * x) * gamma(1 - x));
      const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
        -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
      x -= 1;
      let a = c[0];
      const t = x + g + 0.5;
      for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
      return M.sqrt(2 * M.PI) * t ** (x + 0.5) * M.exp(-t) * a;
    }
    L.gamma = (x) => map1(gamma, x);
    L.fact = L.factorial = (n) => map1((v) => {
      if (Number.isInteger(v) && v >= 0) { let r = 1; for (let i = 2; i <= v; i++) r *= i; return r; }
      return gamma(v + 1);
    }, n);
    L.binom = L.nCr = (n, k) => {
      if (k < 0 || k > n) return 0;
      k = M.min(k, n - k);
      let r = 1;
      for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
      return M.round(r);
    };
    L.nPr = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r *= n - i; return r; };
    const gcd2 = (a, b) => { a = M.abs(a); b = M.abs(b); while (b) [a, b] = [b, a % b]; return a; };
    L.gcd = (...a) => flat(a).reduce(gcd2);
    L.lcm = (...a) => flat(a).reduce((x, y) => M.abs(x * y) / gcd2(x, y));
    L.isPrime = (n) => {
      if (!Number.isInteger(n) || n < 2) return false;
      for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
      return true;
    };
    L.primes = (n) => {
      const s = new Uint8Array(n + 1), out = [];
      for (let i = 2; i <= n; i++) {
        if (s[i]) continue;
        out.push(i);
        for (let j = i * i; j <= n; j += i) s[j] = 1;
      }
      return out;
    };
    L.factor = (n) => {
      const out = [];
      for (let d = 2; d * d <= n; d++) while (n % d === 0) { out.push(d); n /= d; }
      if (n > 1) out.push(n);
      return out;
    };

    /* fractions: frac(0.75) → 3/4 (still works as a number) */
    class Frac {
      constructor(n, d) { this.n = n; this.d = d; }
      valueOf() { return this.n / this.d; }
      toString() { return this.d === 1 ? String(this.n) : this.n + '/' + this.d; }
      __show() { return this.toString(); }
    }
    L.frac = (x, maxDen) => map1((v) => {
      maxDen = maxDen || 1e6;
      let h0 = 1, h1 = 0, k0 = 0, k1 = 1, b = v;
      for (let i = 0; i < 64; i++) {
        const a = M.floor(b), h2 = a * h0 + h1, k2 = a * k0 + k1;
        if (k2 > maxDen) break;
        h1 = h0; h0 = h2; k1 = k0; k0 = k2;
        if (M.abs(v - h0 / k0) < 1e-12 * M.max(1, M.abs(v))) break;
        b = 1 / (b - a);
      }
      return new Frac(h0, k0);
    }, x);

    /* ranges and lists */
    L.range = (a, b, step) => {
      if (b === undefined) { const out = []; for (let i = 0; i < a; i++) out.push(i); return out; }
      step = step || (b >= a ? 1 : -1);
      if ((b - a) / step < 0) return [];
      const n = M.floor((b - a) / step + 1e-9), out = [];
      if (n > 1e7) err('range: lista grande demais');
      for (let i = 0; i <= n; i++) out.push(+(a + i * step).toPrecision(15));
      return out;
    };
    L.linspace = (a, b, n) => {
      n = n === undefined ? 50 : n;
      if (n < 2) return [a];
      return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
    };
    L.len = (x) => (x == null ? 0 : x.length);
    L.size = L.shape = (x) => (isMat(x) ? [x.length, x[0].length] : isArr(x) ? [x.length] : []);
    L.sort = (x) => x.slice().sort((a, b) => a - b);
    L.unique = (x) => [...new Set(x)];
    L.cumsum = (x) => { let s = 0; return x.map((v) => (s += v)); };
    L.diff = (x) => x.slice(1).map((v, i) => v - x[i]);
    L.flatten = (x) => flat(x);

    /* sum(lista) · sum(k => 1/k**2, 1, 100) */
    L.sum = (x, a, b) => {
      if (typeof x === 'function') { let s = 0; for (let k = a; k <= b; k++) s += x(k); return s; }
      return flat([x]).reduce((s, v) => s + v, 0);
    };
    L.prod = (x, a, b) => {
      if (typeof x === 'function') { let s = 1; for (let k = a; k <= b; k++) s *= x(k); return s; }
      return flat([x]).reduce((s, v) => s * v, 1);
    };

    /* statistics */
    L.mean = (...a) => { const v = nums(a, 'mean'); return v.reduce((s, x) => s + x, 0) / v.length; };
    L.median = (...a) => {
      const v = nums(a, 'median').sort((x, y) => x - y), m = v.length >> 1;
      return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
    };
    L.mode = (...a) => {
      const c = new Map();
      let best = null, bc = 0;
      for (const v of nums(a, 'mode')) { const k = (c.get(v) || 0) + 1; c.set(v, k); if (k > bc) { bc = k; best = v; } }
      return best;
    };
    L.variance = (...a) => {
      const v = nums(a, 'variance');
      if (v.length < 2) return 0;
      const m = v.reduce((s, x) => s + x, 0) / v.length;
      return v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1);
    };
    L.std = (...a) => M.sqrt(L.variance(...a));
    L.corr = (x, y) => {
      const mx = L.mean(x), my = L.mean(y);
      let sxy = 0, sxx = 0, syy = 0;
      for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
      return sxy / M.sqrt(sxx * syy);
    };

    /* vectors */
    L.vec = (...a) => flat(a);
    L.add = (...xs) => xs.reduce((a, b) => map2((x, y) => x + y, a, b, 'add'));
    L.sub = (a, b) => map2((x, y) => x - y, a, b, 'sub');
    L.emul = (a, b) => map2((x, y) => x * y, a, b, 'emul');
    L.div = (a, b) => map2((x, y) => x / y, a, b, 'div');
    L.dot = (a, b) => {
      if (!isVec(a) || !isVec(b)) err('dot: espera dois vetores');
      if (a.length !== b.length) err('dot: tamanhos diferentes, ' + a.length + ' e ' + b.length);
      let s = 0;
      for (let i = 0; i < a.length; i++) s += a[i] * b[i];
      return s;
    };
    L.cross = (a, b) => {
      if (a.length === 2 && b.length === 2) return a[0] * b[1] - a[1] * b[0];
      if (a.length !== 3 || b.length !== 3) err('cross: espera vetores de 3 (ou 2) componentes');
      return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    };
    L.norm = (v, p) => {
      const x = flat([v]);
      if (p === Infinity) return M.max(...x.map(M.abs));
      p = p || 2;
      return x.reduce((s, c) => s + M.abs(c) ** p, 0) ** (1 / p);
    };
    L.unit = L.normalize = (v) => { const n = L.norm(v); if (!n) err('unit: vetor nulo'); return v.map((c) => c / n); };
    L.angle = (a, b) => M.acos(M.max(-1, M.min(1, L.dot(a, b) / (L.norm(a) * L.norm(b)))));
    L.proj = (a, b) => { const k = L.dot(a, b) / L.dot(b, b); return b.map((c) => c * k); };
    L.dist = (a, b) => L.norm(L.sub(a, b));

    /* seeded random numbers: the same code gives the same numbers (seed(n) changes them) */
    H.seedValue = 1;
    let state = 1;
    H.reseed = () => { state = (H.seedValue * 2654435761) >>> 0 || 1; };
    const rnd = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const gauss = () => { let u = 0; while (!u) u = rnd(); return M.sqrt(-2 * M.log(u)) * M.cos(2 * M.PI * rnd()); };
    const fill = (f, r, c) => (r === undefined ? f() : c === undefined
      ? Array.from({ length: r }, f) : Array.from({ length: r }, () => Array.from({ length: c }, f)));
    L.seed = (s) => { H.seedValue = s; H.reseed(); };
    L.rand = (r, c) => fill(rnd, r, c);
    L.randn = (r, c) => fill(gauss, r, c);
    L.randint = (a, b, n) => fill(() => a + M.floor(rnd() * (b - a + 1)), n);
    L.shuffle = (x) => { const a = x.slice(); for (let i = a.length - 1; i > 0; i--) { const j = M.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  });
})(window);
