/* code·it — runtime part 3: plots. Each call adds a figure below the line that made it; the
   figure is chainable: plot(sin, -pi, pi).plot(cos).scatter(xs, ys).title('trig')          */
(function (G) {
  (G.CI.rt = G.CI.rt || []).push(function plotPart(L) {
    'use strict';
    const H = L.__h, M = Math;
    const { isNum, isArr, isVec, isMat, err } = H;
    const N = 600;
    const isOpts = (x) => x && typeof x === 'object' && !isArr(x) && !(x instanceof Fig);
    const fnLabel = (f) => {
      if (f.__label) return f.__label;
      const src = Function.prototype.toString.call(f).replace(/\s+/g, ' ').trim();
      const m = src.match(/^(?:async\s*)?\(?([\w$,\s]*)\)?\s*=>\s*(.*)$/);
      let s = f.name || 'ƒ';
      if (m && m[2][0] !== '{') s = f.name ? f.name + '(' + m[1].trim() + ') = ' + m[2] : m[2];
      return s.length > 40 ? s.slice(0, 39) + '…' : s;
    };
    const num = (v) => (typeof v === 'number' ? v : v != null && typeof v.valueOf() === 'number' ? v.valueOf() : NaN);
    function sample(f, a, b, n) {
      const xs = new Array(n), ys = new Array(n);
      for (let i = 0; i < n; i++) {
        const x = a + ((b - a) * i) / (n - 1);
        let y;
        try { y = num(f(x)); } catch (e) { y = NaN; }
        xs[i] = x; ys[i] = isFinite(y) ? y : NaN;
      }
      return [xs, ys];
    }

    class Fig {
      constructor() { this.__data = { t: 'plot', series: [], o: {} }; this.__fig = true; H.emit(this.__data); }
      add(s, o, own) {
        if (this.__data.series.length >= 24) err('plot: séries demais numa figura');
        this.__data.series.push(s);
        if (o) {
          if (own !== false && o.label !== undefined) s.label = String(o.label);
          if (own !== false && o.color !== undefined) s.color = o.color;
          for (const k of ['title', 'xlabel', 'ylabel', 'equal', 'xmin', 'xmax', 'ymin', 'ymax', 'height']) {
            if (o[k] !== undefined) this.__data.o[k] = o[k];
          }
        }
        return this;
      }
      lastRange() {
        const o = this.__data.o;
        return o.fx || [-10, 10];
      }
      plot(...args) {
        const opts = isOpts(args[args.length - 1]) ? args.pop() : null;
        const fns = [];
        while (args.length && (typeof args[0] === 'function' || (isArr(args[0]) && args[0].length && args[0].every((f) => typeof f === 'function')))) {
          const f = args.shift();
          isArr(f) ? fns.push(...f) : fns.push(f);
        }
        if (fns.length) {
          let [a, b] = this.lastRange();
          if (isNum(args[0])) { a = args[0]; b = isNum(args[1]) ? args[1] : -args[0]; if (b < a) [a, b] = [b, a]; }
          this.__data.o.fx = [a, b];
          fns.forEach((f, k) => {
            const [x, y] = sample(f, a, b, N);
            this.add({ k: 'line', x, y, label: fnLabel(f), fn: true }, opts, fns.length === 1);
          });
          return this;
        }
        const [x, y] = xy(args, 'plot');
        return this.add({ k: 'line', x, y }, opts);
      }
      scatter(...args) {
        const opts = isOpts(args[args.length - 1]) ? args.pop() : null;
        const [x, y] = xy(args, 'scatter');
        return this.add({ k: 'scatter', x, y }, opts);
      }
      bar(values, labels, opts) {
        if (isOpts(labels)) { opts = labels; labels = null; }
        if (isOpts(values)) { labels = Object.keys(values); values = Object.values(values); }
        if (!isVec(values)) err('bar: espera uma lista de números');
        return this.add({ k: 'bar', x: values.map((_, i) => i), y: values, labels: labels ? labels.map(String) : null }, opts);
      }
      hist(data, bins, opts) {
        if (isOpts(bins)) { opts = bins; bins = undefined; }
        const v = H.flat([data]).filter((d) => isFinite(d));
        if (!v.length) err('hist: sem dados');
        bins = bins || M.min(30, M.max(5, M.ceil(M.sqrt(v.length))));
        let lo = M.min(...v), hi = M.max(...v);
        if (lo === hi) { lo -= 0.5; hi += 0.5; }
        const w = (hi - lo) / bins, counts = new Array(bins).fill(0);
        for (const d of v) counts[M.min(bins - 1, M.floor((d - lo) / w))]++;
        return this.add({ k: 'hist', x: counts.map((_, i) => lo + i * w), y: counts, w }, opts);
      }
      vectors(...vs) {
        const opts = isOpts(vs[vs.length - 1]) ? vs.pop() : null;
        if (vs.length === 1 && isMat(vs[0])) vs = vs[0];
        const x = [], y = [];
        for (const v of vs) {
          if (!isVec(v) || v.length < 2) err('vectors: cada vetor precisa de 2 componentes');
          x.push(v[0]); y.push(v[1]);
        }
        this.__data.o.equal = true;
        return this.add({ k: 'arrow', x, y }, opts);
      }
      parametric(fx, fy, t0, t1, opts) {
        if (isOpts(t0)) { opts = t0; t0 = undefined; }
        t0 = t0 === undefined ? 0 : t0; t1 = t1 === undefined ? 2 * M.PI : t1;
        const x = [], y = [];
        for (let i = 0; i < N; i++) {
          const t = t0 + ((t1 - t0) * i) / (N - 1);
          let a, b;
          try { a = num(fx(t)); b = num(fy(t)); } catch (e) { a = b = NaN; }
          x.push(isFinite(a) ? a : NaN); y.push(isFinite(b) ? b : NaN);
        }
        return this.add({ k: 'line', x, y, label: fnLabel(fx) + ', ' + fnLabel(fy) }, opts);
      }
      polar(r, t0, t1, opts) {
        if (isOpts(t0)) { opts = t0; t0 = undefined; }
        this.__data.o.equal = true;
        return this.parametric((t) => num(r(t)) * M.cos(t), (t) => num(r(t)) * M.sin(t), t0, t1, Object.assign({ label: fnLabel(r) }, opts));
      }
      title(s) { this.__data.o.title = String(s); return this; }
      xlabel(s) { this.__data.o.xlabel = String(s); return this; }
      ylabel(s) { this.__data.o.ylabel = String(s); return this; }
      equal(on) { this.__data.o.equal = on !== false; return this; }
      xlim(a, b) { this.__data.o.xmin = a; this.__data.o.xmax = b; return this; }
      ylim(a, b) { this.__data.o.ymin = a; this.__data.o.ymax = b; return this; }
      __show() { return 'figura'; }
    }
    H.Fig = Fig;

    /* data arguments: (ys) · (xs, ys) · ([[x, y], …]) · (xs, f) */
    function xy(args, name) {
      const [a, b] = args;
      if (isMat(a) && a[0].length === 2 && b === undefined) return [a.map((p) => p[0]), a.map((p) => p[1])];
      if (isVec(a) && typeof b === 'function') return [a.slice(), a.map((v) => { try { return num(b(v)); } catch (e) { return NaN; } })];
      if (isVec(a) && isVec(b)) {
        if (a.length !== b.length) err(name + ': x tem ' + a.length + ' valores e y tem ' + b.length);
        return [a.slice(), b.slice()];
      }
      if (isVec(a) && b === undefined) return [a.map((_, i) => i), a.slice()];
      if (a && isArr(a.t) && isArr(a.y)) return [a.t.slice(), a.y.map((v) => (isArr(v) ? v[0] : v))];
      return err(name + ': não entendi os dados; use ' + name + '(xs, ys), ' + name + '(ys) ou ' + name + '(f, a, b)');
    }

    L.figure = () => new Fig();
    L.plot = (...a) => new Fig().plot(...a);
    L.scatter = (...a) => new Fig().scatter(...a);
    L.bar = (...a) => new Fig().bar(...a);
    L.hist = (...a) => new Fig().hist(...a);
    L.vectors = (...a) => new Fig().vectors(...a);
    L.parametric = (...a) => new Fig().parametric(...a);
    L.polar = (...a) => new Fig().polar(...a);
  });
})(window);
