/* code·it — runtime part 4: runs the code and formats the results.
   All the statements run together in one function (so they share variables); each one is
   instrumented to report its value. Execution stops at the first error, like JavaScript.     */
(function (G) {
  G.CI.rtExec = function execPart(L, post, useGlobals) {
    'use strict';
    const H = L.__h, M = Math;
    const { isNum, isArr, isMat } = H;
    const LIMIT = 300;
    // library functions are labelled by their own name (sin, sqrt…) in plots and results
    for (const k in L) {
      if (k.startsWith('__') || typeof L[k] !== 'function' || L[k].__label) continue;
      try { Object.defineProperty(L[k], 'name', { value: k }); } catch (e) { /* ignore */ }
      L[k].__label = k;
    }

    /* ---------- formatting ---------- */
    const SUP = { '-': '⁻', '+': '', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
    function fnum(x, digits) {
      if (typeof x !== 'number') return String(x);
      if (Number.isNaN(x)) return 'NaN';
      if (!isFinite(x)) return x > 0 ? '∞' : '-∞';
      if (Number.isInteger(x) && M.abs(x) < 1e16) return Object.is(x, -0) ? '0' : String(x);
      const a = M.abs(x), p = digits || 10;
      if (a >= 1e16 || a < 1e-6) {
        const [m, e] = x.toExponential(M.min(p, 15) - 1).split('e');
        return String(+m) + '×10' + e.replace(/[-+\d]/g, (c) => SUP[c]);
      }
      return String(+x.toPrecision(p));
    }
    const fshort = (x) => fnum(x, 6);
    function fnSig(f) {
      const src = Function.prototype.toString.call(f);
      let m = src.match(/^\s*(?:async\s*)?(?:function\s*\*?\s*[\w$]*\s*)?\(([^)]*)\)/) || src.match(/^\s*(?:async\s*)?([\w$]+)\s*=>/);
      const params = m ? m[1].replace(/\s+/g, ' ').trim() : '…';
      const name = f.name && !/^(anonymous)$/.test(f.name) ? f.name : '';
      return 'ƒ ' + name + '(' + params + ')';
    }
    function fmt(v, depth, top) {
      depth = depth || 0;
      if (v === null) return 'null';
      if (v === undefined) return 'undefined';
      const t = typeof v;
      if (t === 'number') return fnum(v);
      if (t === 'string') return top ? v : JSON.stringify(v);
      if (t === 'boolean') return String(v);
      if (t === 'bigint') return v + 'n';
      if (t === 'symbol') return v.toString();
      if (t === 'function') return fnSig(v);
      if (typeof v.__show === 'function') return v.__show(fnum);
      if (depth > 4) return '…';
      if (isArr(v) || ArrayBuffer.isView(v)) {
        const n = v.length, show = n > 60 ? [...Array.prototype.slice.call(v, 0, 25), '…', ...Array.prototype.slice.call(v, n - 5)] : Array.from(v);
        const s = '[' + show.map((x) => (x === '…' ? '…' : fmt(x, depth + 1))).join(', ') + ']';
        return n > 60 ? s + '  (' + n + ' itens)' : s;
      }
      if (v instanceof Map) return 'Map {' + [...v].slice(0, 30).map(([k, x]) => fmt(k, depth + 1) + ' → ' + fmt(x, depth + 1)).join(', ') + '}';
      if (v instanceof Set) return 'Set {' + [...v].slice(0, 50).map((x) => fmt(x, depth + 1)).join(', ') + '}';
      if (v instanceof Date) return v.toISOString();
      if (v instanceof Error) return v.name + ': ' + v.message;
      const keys = Object.keys(v);
      const body = keys.slice(0, 40).map((k) => (/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(k) ? k : JSON.stringify(k)) + ': ' + fmt(v[k], depth + 1));
      if (keys.length > 40) body.push('…');
      const name = v.constructor && v.constructor !== Object && v.constructor.name ? v.constructor.name + ' ' : '';
      return name + '{ ' + body.join(', ') + ' }';
    }
    const plain = (v) => v && typeof v === 'object' && !isArr(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
    const cls = (v) => (typeof v === 'string' ? 'str' : typeof v === 'function' || v === undefined ? 'muted' : v === null || typeof v === 'boolean' ? 'lit' : 'res');

    /* a value → display items (matrices get their own layout, small objects are unfolded) */
    function display(v, label, nested) {
      if (isMat(v) && v.length <= 60 && v[0].length <= 24) {
        return [{ t: 'mat', m: v.map((r) => r.map(fshort)), label }];
      }
      if (isArr(v) && v.length && v.length <= 60 && v.every((r) => isArr(r) && r.length && r.length <= 24 && r.every((x) => isNum(x) || x instanceof H.Cx))) {
        if (v.every((r) => r.length === v[0].length)) return [{ t: 'mat', m: v.map((r) => r.map((x) => (isNum(x) ? fshort(x) : x.__show(fshort)))), label }];
      }
      if (!nested && plain(v) && Object.keys(v).length && Object.keys(v).length <= 12) {
        const out = [];
        for (const k of Object.keys(v)) out.push(...display(v[k], k + ':', true));
        if (label) out.unshift({ t: 'val', s: '', c: 'muted', label });
        return out;
      }
      return [{ t: 'val', s: fmt(v), c: cls(v), label }];
    }

    /* ---------- running ---------- */
    let outs = null, cur = -1, running = false, t0 = 0, runId = 0;
    const results = [];
    H.emit = (item) => {
      if (!running || !outs) return;
      if (outs.length < LIMIT) outs.push(item);
      else if (outs.length === LIMIT) outs.push({ t: 'print', s: '… (mais saídas omitidas)', c: 'muted' });
    };
    function print(...args) {
      if (args.length === 1 && (isMat(args[0]) || plain(args[0]))) { display(args[0]).forEach((it) => H.emit(it)); return; }
      H.emit({ t: 'print', s: args.map((a) => fmt(a, 0, true)).join(' ') });
    }
    L.print = print;
    const fakeConsole = { log: print, info: print, debug: print, warn: (...a) => H.emit({ t: 'print', s: a.map((x) => fmt(x, 0, true)).join(' '), c: 'warn' }),
      error: (...a) => H.emit({ t: 'print', s: a.map((x) => fmt(x, 0, true)).join(' '), c: 'err' }), table: print, clear() {} };

    const S = (i) => {
      cur = i; outs = []; results.push({ i, items: outs });
      post({ type: 'at', id: runId, i });
    };
    const V = (i, v) => {
      if (v === undefined || (v && v.__fig)) return;
      display(v).forEach((it) => outs.push(it));
      // [1, 2] + [3, 4] gives the text "1,23,4" in JavaScript: point to add()
      if (typeof v === 'string' && /,/.test(v) && /^[-\d.,e\s]+$/.test(v)) {
        outs.push({ t: 'print', s: 'dica: + junta listas como texto; para somar vetores use add(a, b)', c: 'warn' });
      }
    };
    const D = (i, names, vals) => {
      if (names.length === 1) {
        const v = vals[0];
        if (v === undefined || (v && v.__fig)) return;
        display(v, names[0] + ' =').forEach((it) => outs.push(it));
        return;
      }
      outs.push({ t: 'val', s: names.map((n, k) => n + ' = ' + fmt(vals[k])).join(', '), c: 'res', multi: true });
    };

    const TR = [
      [/^(.+) is not defined$/, '$1 não está definido'],
      [/^(.+) is not a function$/, '$1 não é uma função'],
      [/^(.+) is not a constructor$/, '$1 não é um construtor'],
      [/^Cannot read properties of (undefined|null) \(reading '(.+)'\)$/, "não dá para ler '$2' de $1"],
      [/^Cannot set properties of (undefined|null) \(setting '(.+)'\)$/, "não dá para definir '$2' em $1"],
      [/^Unexpected end of input$/, 'expressão incompleta'],
      [/^Unexpected token '(.+)'$/, "símbolo inesperado '$1'"],
      [/^Unexpected identifier '?([^']+)'?$/, "nome inesperado '$1'"],
      [/^Unexpected number$/, 'número inesperado'],
      [/^Unexpected string$/, 'texto inesperado'],
      [/^Invalid or unexpected token$/, 'caractere inválido'],
      [/^missing \) after argument list$/, "falta fechar ')'"],
      [/^Unterminated template literal$/, 'falta fechar a crase `'],
      [/^Unterminated string constant$/, 'falta fechar as aspas'],
      [/^Maximum call stack size exceeded$/, 'recursão infinita (a pilha estourou)'],
      [/^Invalid array length$/, 'tamanho de lista inválido'],
      [/^(.+) is not iterable.*$/, '$1 não é iterável'],
      [/^Illegal return statement$/, 'return fora de uma função'],
      [/^Illegal break statement$/, 'break fora de um laço'],
      [/^Assignment to constant variable\.$/, 'não dá para mudar uma const'],
      [/^Identifier '(.+)' has already been declared$/, "'$1' já foi declarado"],
      [/^Cannot access '(.+)' before initialization$/, "'$1' foi usado antes de ser definido"],
      [/^Invalid left-hand side in assignment$/, 'lado esquerdo inválido na atribuição'],
    ];
    const tr = (e) => {
      if (!(e instanceof Error)) return 'erro: ' + fmt(e);
      const m = String(e.message);
      for (const [re, s] of TR) if (re.test(m)) return m.replace(re, s);
      return m;
    };

    const compiles = (src) => { try { new Function(src); return null; } catch (e) { return e; } };

    let baseline = null;
    function cleanup() {
      if (!useGlobals) return;
      for (const k of Object.getOwnPropertyNames(self)) if (!baseline.has(k)) { try { delete self[k]; } catch (e) { /* ignore */ } }
      for (const k in L) if (!k.startsWith('__') && self[k] !== L[k]) self[k] = L[k];
    }
    if (useGlobals) {
      for (const k in L) if (!k.startsWith('__')) self[k] = L[k];
      self.console = fakeConsole;
      baseline = new Set(Object.getOwnPropertyNames(self));
    }

    /* msg: { id, chunks: [{ i, code, expr, kind, names }] } */
    return function run(msg) {
      runId = msg.id; t0 = Date.now();
      results.length = 0;
      let body = '', syntax = null, count = 0;
      for (const ch of msg.chunks) {
        const e = compiles(ch.code);
        if (e) { syntax = { i: ch.i, msg: tr(e) }; break; }
        body += ';__S(' + ch.i + ');\n';
        if (ch.kind === 'expr' && !compiles('return (\n' + ch.expr + '\n)')) body += '__V(' + ch.i + ', (\n' + ch.expr + '\n));\n';
        else if (ch.kind === 'decl' && ch.names.length) body += ch.code + '\n;__D(' + ch.i + ', ' + JSON.stringify(ch.names) + ', [' + ch.names.join(', ') + ']);\n';
        else body += ch.code + '\n;\n';
        count++;
      }
      let error = null;
      const before = useGlobals ? null : new Set(Object.getOwnPropertyNames(globalThis));
      H.seedValue = 1; H.reseed();
      running = true;
      try {
        const fn = useGlobals ? new Function('__S', '__V', '__D', body) : new Function('__L', '__S', '__V', '__D', 'with (__L) {\n' + body + '\n}');
        if (useGlobals) fn(S, V, D); else fn(L, S, V, D);
      } catch (e) {
        const last = results[results.length - 1];
        if (last) last.err = tr(e);
        else syntax = syntax || { i: msg.chunks.length ? msg.chunks[0].i : 0, msg: tr(e) };
        error = cur;
      }
      running = false; outs = null;
      cleanup();
      if (before) for (const k of Object.getOwnPropertyNames(globalThis)) if (!before.has(k)) { try { delete globalThis[k]; } catch (e) { /* ignore */ } }
      let payload = results.slice();
      try {
        post({ type: 'done', id: runId, results: payload, syntax, error, ran: count, ms: Date.now() - t0 });
      } catch (e) {
        payload = payload.map((r) => ({ i: r.i, err: r.err, items: r.items.map((it) => (it.t === 'plot' ? it : { t: it.t, s: String(it.s || ''), m: it.m, label: it.label, c: it.c })) }));
        post({ type: 'done', id: runId, results: payload, syntax, error, ran: count, ms: Date.now() - t0 });
      }
    };
  };
})(window);
