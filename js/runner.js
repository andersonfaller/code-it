/* code·it — runner: prepares the statements and runs them in a Web Worker (built from a Blob,
   so it also works from file://). A run that takes too long is stopped by killing the worker.
   The newest run always wins: a busy worker is replaced instead of queueing.               */
(function (G) {
  'use strict';
  const CI = G.CI;

  /* library names, for highlighting and the help */
  const probe = Object.create(null);
  CI.rt.forEach((part) => part(probe));
  CI.LIB = new Set(Object.keys(probe).filter((k) => !k.startsWith('__')).concat(['print', 'console']));

  /* chunk → what the worker runs. Redeclaring a name (let x = 1 … let x = 2) becomes a plain
     assignment, and const becomes let, so a calculator-style page never trips over them.   */
  CI.prepare = function (src, chunks) {
    const declared = new Set();
    return chunks.map((ch, i) => {
      let code = src.slice(ch.s, ch.e), names = ch.names;
      if (ch.kind === 'decl') {
        const kl = ch.kwE - ch.kwS, rest = code.slice(kl);
        if (names.some((n) => declared.has(n))) {
          const r = rest.replace(/;\s*$/, '');
          code = ch.destructure && r.trim()[0] === '{' ? '(' + r + ')' : ' '.repeat(kl) + rest;
        } else if (ch.kw === 'const') code = 'let  ' + rest;
        names.forEach((n) => declared.add(n));
      }
      const expr = ch.kind === 'expr' ? code.replace(/;\s*(\/\/[^\n]*)?\s*$/, '') : '';
      return { i, code, expr, kind: ch.kind, names };
    });
  };

  CI.createRunner = function (onMessage) {
    const parts = CI.rt.map((f) => '(' + f.toString() + ')(L);').join('\n');
    const src = '"use strict";\nconst L = Object.create(null);\n' + parts +
      '\nconst run = (' + CI.rtExec.toString() + ')(L, (m) => postMessage(m), true);\n' +
      'onmessage = (e) => run(e.data);\npostMessage({ type: "ready" });\n';
    let url = null, worker = null, busy = null, timer = 0, fallback = null, seq = 0, everReady = false, pending = null;

    /* no worker (blocked by the browser or the page's host): run on the page itself */
    function useFallback() {
      if (fallback) return;
      if (worker) worker.terminate();
      worker = null; busy = null;
      clearTimeout(timer);
      const L = Object.create(null);
      CI.rt.forEach((part) => part(L));
      fallback = CI.rtExec(L, (m) => onMessage(m), false);
      if (pending) { const p = pending; setTimeout(() => fallback(p), 0); }
    }
    function spawn() {
      try {
        if (!url) url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        worker = new Worker(url);
        worker.onmessage = (e) => {
          const m = e.data;
          if (m.type === 'ready') { everReady = true; return; }
          if (m.type === 'at') { if (busy && m.id === busy.id) busy.at = m.i; return; }
          if (m.type === 'done' && busy && m.id === busy.id) { clearTimeout(timer); busy = null; }
          onMessage(m);
        };
        worker.onerror = (e) => { e.preventDefault(); if (!everReady) useFallback(); };
        if (!everReady) setTimeout(() => { if (!everReady) useFallback(); }, 2500);
      } catch (e) {
        useFallback();
      }
    }
    spawn();

    function kill() {
      if (worker) worker.terminate();
      clearTimeout(timer);
      spawn();
    }

    return {
      run(chunks, timeout) {
        const id = ++seq;
        pending = { id, chunks };
        if (fallback) { setTimeout(() => fallback({ id, chunks }), 0); return id; }
        if (busy) kill();
        busy = { id, at: chunks.length ? chunks[0].i : 0 };
        worker.postMessage({ id, chunks });
        timer = setTimeout(() => {
          if (!busy || busy.id !== id || !worker) return;
          const at = busy.at;
          busy = null;
          kill();
          onMessage({ type: 'timeout', id, at, ms: timeout });
        }, timeout);
        return id;
      },
      get busy() { return !!busy; },
    };
  };
})(window);
