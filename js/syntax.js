/* code·it — syntax: a small JavaScript tokenizer for highlighting, and a splitter that cuts the
   source into top-level statements ("chunks"), each of which gets its own result.
   A newline at bracket depth 0 ends a statement unless the code clearly continues (open operator,
   next line starting with . ) ? : && …, else/catch/finally, or a more indented next line).
   This is friendlier than JavaScript's own semicolon rules for a calculator: a line starting
   with ( or [ is a new statement.                                                        */
(function (G) {
  'use strict';
  const CI = G.CI;

  const KW = new Set(('break case catch class const continue debugger default delete do else export extends ' +
    'finally for function if import in instanceof let new of return super switch this throw try typeof var void ' +
    'while with yield async await static').split(' '));
  const LIT = new Set(['true', 'false', 'null', 'undefined', 'NaN', 'Infinity']);
  const STMT = new Set(['if', 'for', 'while', 'do', 'switch', 'try', 'throw', 'return', 'break', 'continue',
    'import', 'export', 'with', 'debugger']);
  const CONT_NEXT = new Set(['.', '?.', ')', ']', '}', '?', ':', '=>', '&&', '||', '??', '*', '/', '%', '**', '=',
    '==', '===', '!=', '!==', '<', '>', '<=', '>=', '|', '&', '^', '<<', '>>', '>>>', 'instanceof',
    'else', 'catch', 'finally', '+=', '-=', '*=', '/=']);

  const RE_ID = /[\p{L}_$][\p{L}\p{N}_$]*/uy;
  const RE_NUM = /(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)n?/y;
  const RE_OP = />>>=|\.\.\.|===|!==|\*\*=|<<=|>>=|>>>|&&=|\|\|=|\?\?=|=>|==|!=|<=|>=|&&|\|\||\?\?|\?\.(?!\d)|\+\+|--|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|\*\*|<<|>>|[+\-*/%=<>!&|^~?:.@#]/y;
  const OPEN = { '(': ')', '[': ']', '{': '}' }, CLOSE = { ')': '(', ']': '[', '}': '{' };

  const sticky = (re, src, i) => { re.lastIndex = i; const m = re.exec(src); return m ? m[0].length : 0; };
  const isSig = (t) => t.t !== 'ws' && t.t !== 'nl' && t.t !== 'com';

  function regexAllowed(prev, src) {
    if (!prev) return true;
    const w = src.slice(prev.s, prev.e);
    if (prev.t === 'num' || prev.t === 'str') return false;
    if (prev.t === 'id') return KW.has(w) && w !== 'this' && w !== 'super';
    return !(w === ')' || w === ']' || w === '}');
  }

  function tokenize(src) {
    const toks = [], n = src.length;
    let i = 0, prev = null;
    const push = (t, s, e) => { const tk = { t, s, e, c: t }; toks.push(tk); if (isSig(tk)) prev = tk; };
    while (i < n) {
      const c = src[i];
      if (c === '\n') { push('nl', i, ++i); continue; }
      if (c === ' ' || c === '\t' || c === '\r') {
        let j = i + 1;
        while (j < n && (src[j] === ' ' || src[j] === '\t' || src[j] === '\r')) j++;
        push('ws', i, j); i = j; continue;
      }
      if (c === '/' && src[i + 1] === '/') { let j = src.indexOf('\n', i); if (j < 0) j = n; push('com', i, j); i = j; continue; }
      if (c === '/' && src[i + 1] === '*') { let j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; push('com', i, j); i = j; continue; }
      if (c === '"' || c === "'") {
        let j = i + 1;
        while (j < n && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
        j = Math.min(n, j < n && src[j] === c ? j + 1 : j);
        push('str', i, j); i = j; continue;
      }
      if (c === '`') {
        let j = i + 1, depth = 0;
        while (j < n) {
          const d = src[j];
          if (d === '\\') { j += 2; continue; }
          if (depth === 0 && d === '`') { j++; break; }
          if (d === '$' && src[j + 1] === '{') { depth++; j += 2; continue; }
          if (depth > 0 && d === '{') depth++;
          else if (depth > 0 && d === '}') depth--;
          j++;
        }
        j = Math.min(n, j); push('str', i, j); i = j; continue;
      }
      let len = 0;
      if ((c >= '0' && c <= '9') || (c === '.' && src[i + 1] >= '0' && src[i + 1] <= '9')) len = sticky(RE_NUM, src, i);
      if (len) { push('num', i, i + len); i += len; continue; }
      len = sticky(RE_ID, src, i);
      if (len) { push('id', i, i + len); i += len; continue; }
      if (c === '/' && regexAllowed(prev, src)) {
        let j = i + 1, cls = false;
        while (j < n && src[j] !== '\n') {
          if (src[j] === '\\') { j += 2; continue; }
          if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false;
          else if (src[j] === '/' && !cls) break;
          j++;
        }
        if (j < n && src[j] === '/') {
          j++;
          while (j < n && /[a-z]/.test(src[j])) j++;
          push('str', i, j); i = j; continue;
        }
      }
      if (OPEN[c] || CLOSE[c] || c === ',' || c === ';') { push('punc', i, i + 1); i++; continue; }
      len = sticky(RE_OP, src, i);
      if (len) { push('op', i, i + len); i += len; continue; }
      push('bad', i, i + 1); i++;
    }
    return toks;
  }

  /* colour classes: kw lit num str com fn lib def prop op punc id bad */
  function classify(src, toks, lib) {
    let prev = null, prev2 = null;
    for (let k = 0; k < toks.length; k++) {
      const tk = toks[k];
      if (!isSig(tk)) continue;
      if (tk.t === 'id') {
        const w = src.slice(tk.s, tk.e);
        let next = null;
        for (let m = k + 1; m < toks.length; m++) if (isSig(toks[m])) { next = toks[m]; break; }
        const nw = next ? src.slice(next.s, next.e) : '';
        const pw = prev ? src.slice(prev.s, prev.e) : '';
        if (KW.has(w) && pw !== '.') tk.c = 'kw';
        else if (LIT.has(w)) tk.c = 'lit';
        else if (pw === 'let' || pw === 'const' || pw === 'var' || pw === 'function' || pw === 'class') tk.c = 'def';
        else if (pw === '.' || pw === '?.') tk.c = nw === '(' ? 'fn' : 'prop';
        else if (lib && lib.has(w)) tk.c = 'lib';
        else if (nw === '(') tk.c = 'fn';
        else if (nw === '=>' || (nw === ',' && prev2 === null)) tk.c = 'id';
        else tk.c = 'id';
      }
      prev2 = prev; prev = tk;
    }
    return toks;
  }

  const lineStart = (src, i) => src.lastIndexOf('\n', i - 1) + 1;
  function indentAt(src, i) {
    const s = lineStart(src, i);
    let j = s;
    while (src[j] === ' ' || src[j] === '\t') j++;
    return j - s;
  }

  /* index of the ')' closing the first '(' of a statement (the header of if/for/while) */
  function headerEnd(src, toks, start) {
    let depth = 0;
    for (let k = start + 1; k < toks.length; k++) {
      if (toks[k].t !== 'punc') continue;
      const c = src[toks[k].s];
      if (c === '(') depth++;
      else if (c === ')' && --depth === 0) return k;
    }
    return -1;
  }

  function continues(src, toks, start, last, N) {
    if (!N) return false;
    const L = toks[last], lw = src.slice(L.s, L.e), nw = src.slice(N.s, N.e);
    const fw = src.slice(toks[start].s, toks[start].e);
    if (L.t === 'op' && lw !== '++' && lw !== '--') return true;
    if (lw === ',') return true;
    if (CONT_NEXT.has(nw)) return true;
    if (nw === 'while' && fw === 'do') return true;
    if (lw === 'else' || lw === 'do') return true;
    if (lw === ')' && (fw === 'if' || fw === 'for' || fw === 'while' || fw === 'with' || fw === 'else') && headerEnd(src, toks, start) === last) return true;
    return indentAt(src, N.s) > indentAt(src, toks[start].s);
  }

  /* what kind of statement a chunk is, and which names a declaration binds */
  function describe(src, toks, a, b) {
    const word = (k) => src.slice(toks[k].s, toks[k].e);
    const sig = [];
    for (let k = a; k <= b; k++) if (isSig(toks[k])) sig.push(k);
    const w = word(sig[0]);
    const ch = { s: toks[a].s, e: toks[b].e, kind: 'expr', names: [], kwS: -1, kwE: -1, kw: '' };
    if (w === 'let' || w === 'const' || w === 'var') {
      ch.kind = 'decl'; ch.kw = w; ch.kwS = toks[sig[0]].s; ch.kwE = toks[sig[0]].e;
      let depth = 0, expect = true;
      for (let q = 1; q < sig.length; q++) {
        const tk = toks[sig[q]], tw = word(sig[q]), nx = q + 1 < sig.length ? word(sig[q + 1]) : '';
        if (OPEN[tw]) { depth++; continue; }
        if (CLOSE[tw]) { depth--; continue; }
        if (depth === 0 && tw === ',') { expect = true; continue; }
        if (tk.t !== 'id' || KW.has(tw)) { if (depth === 0) expect = false; continue; }
        if (depth === 0 && expect && (nx === '=' || nx === ',' || nx === ';' || nx === '')) ch.names.push(tw);
        else if (depth > 0 && expect && (nx === ',' || nx === '}' || nx === ']' || nx === '=')) ch.names.push(tw);
        if (depth === 0) expect = false;
      }
      if (sig.length > 1 && OPEN[word(sig[1])]) ch.destructure = true;
    } else if (w === 'function' || w === 'class' || (w === 'async' && sig[1] !== undefined && word(sig[1]) === 'function')) {
      ch.kind = 'func';
    } else if (STMT.has(w) || w === '{' || w === ';') {
      ch.kind = 'stmt';
    }
    return ch;
  }

  function split(src, toks) {
    const chunks = [];
    let depth = 0, start = -1, last = -1;
    const end = (k) => { chunks.push(describe(src, toks, start, k)); start = -1; last = -1; depth = 0; };
    for (let k = 0; k < toks.length; k++) {
      const tk = toks[k];
      if (tk.t === 'ws' || tk.t === 'com') continue;
      if (tk.t === 'nl') {
        if (start < 0 || depth > 0) continue;
        let m = k + 1;
        while (m < toks.length && !isSig(toks[m])) m++;
        if (continues(src, toks, start, last, m < toks.length ? toks[m] : null)) continue;
        end(last);
        continue;
      }
      if (start < 0) start = k;
      const w = src.slice(tk.s, tk.e);
      if (tk.t === 'punc') {
        if (OPEN[w]) depth++;
        else if (CLOSE[w]) depth = Math.max(0, depth - 1);
      }
      last = k;
      if (w === ';' && depth === 0) end(k);
    }
    if (start >= 0) end(last);
    return chunks;
  }

  /* the bracket matching the one just before/after the caret */
  function matchBracket(src, toks, caret) {
    for (const at of [caret - 1, caret]) {
      const tk = toks.find((t) => t.t === 'punc' && t.s === at);
      if (!tk) continue;
      const w = src[tk.s];
      if (!OPEN[w] && !CLOSE[w]) continue;
      const dir = OPEN[w] ? 1 : -1, want = OPEN[w] || CLOSE[w];
      let depth = 0, k = toks.indexOf(tk);
      for (; k >= 0 && k < toks.length; k += dir) {
        if (toks[k].t !== 'punc') continue;
        const c = src[toks[k].s];
        if (c === w) depth++;
        else if (c === want && --depth === 0) return [tk.s, toks[k].s];
      }
      return [tk.s, -1];
    }
    return null;
  }

  CI.syntax = { tokenize, classify, split, matchBracket, indentAt, lineStart, KW };
})(window);
