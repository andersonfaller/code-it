/* code·it — main: keyboard, live evaluation, results, themes, help, fullscreen, address. */
(function (G) {
  'use strict';
  const CI = G.CI, S = CI.syntax;
  const $ = (id) => document.getElementById(id);
  const canvas = $('code'), ta = $('input'), help = $('help');
  const editor = CI.createEditor(canvas);

  const app = { text: '', toks: [], chunks: [], keys: [], latest: { id: 0, fresh: new Map(), at: null }, version: 0 };
  const lastGood = new Map();
  let runId = 0, runTimer = 0, idleTimer = 0, lastEdit = -1e9, goalX = null, prevOutputs = new Map();
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* unavailable or full */ } },
  };
  let themeName = store.get('codeit.theme') || 'claro';
  if (!CI.THEMES[themeName]) themeName = 'claro';

  /* ---------- results ---------- */
  const runner = CI.createRunner((m) => {
    if (m.id !== runId) return;
    const fresh = new Map();
    const keys = app.runKeys || [];
    if (m.type === 'done') {
      for (const r of m.results) {
        const entry = { items: r.items, err: r.err || null };
        fresh.set(keys[r.i], entry);
        if (!entry.err) lastGood.set(keys[r.i], entry);
      }
      if (m.syntax) fresh.set(keys[m.syntax.i], { items: [], err: m.syntax.msg, syntax: true });
    } else if (m.type === 'timeout') {
      // the statements before the stuck one ran as before: keep their results
      for (let i = 0; i < m.at; i++) { const r = app.latest.fresh.get(keys[i]); if (r && !r.err) fresh.set(keys[i], r); }
      fresh.set(keys[m.at], { items: [], err: 'tempo esgotado (' + (m.ms / 1000) + ' s) — laço infinito? ctrl+enter tenta por mais tempo' });
    }
    app.latest = { id: m.id, fresh };
    if (lastGood.size > 2000) lastGood.clear();
    buildOutputs();
  });

  function chunkKeys(src, chunks) {
    const seen = new Map();
    return chunks.map((c) => {
      const k = src.slice(c.s, c.e).replace(/\s+/g, ' ').trim();
      const n = (seen.get(k) || 0) + 1;
      seen.set(k, n);
      return k + '\u0000' + n;
    });
  }

  function buildOutputs() {
    const map = new Map(), caret = ta.selectionStart, typing = performance.now() - lastEdit < 900;
    app.chunks.forEach((ch, i) => {
      const key = app.keys[i];
      let res = app.latest.fresh.get(key), dim = false;
      if (!res) { res = lastGood.get(key); dim = true; }
      if (!res) return;
      const here = caret >= ch.s && caret <= ch.e + 1;
      let err = res.err, errDim = false, show = res;
      if (err) {
        const good = lastGood.get(key);
        if (good) { show = good; dim = true; }
        else show = { items: [] };
        if (here && typing) errDim = true;
        if (here && typing && good) err = null;
      }
      const line = editor.lineOfIndex(Math.max(ch.s, ch.e - 1));
      const items = show.items || [];
      const one = items.length === 1 ? items[0] : null;
      let inline = null, block = items;
      if (one && (one.t === 'val' || one.t === 'print') && !/\n/.test(one.s) && !(one.label && one.label.endsWith(':')) &&
        one.s.length <= Math.max(12, editor.inlineRoom(line))) { inline = one; block = []; }
      const prev = map.get(line);
      if (prev) { // two statements on one line: join their inline results
        if (inline && prev.inline) { prev.inline = { t: 'val', s: prev.inline.s + '   ' + inline.s, c: 'res' }; inline = null; }
        prev.block = prev.block.concat(block);
        prev.err = prev.err || err; prev.dim = prev.dim && dim;
        return;
      }
      const o = { inline, block, dim, err, errDim, indent: S.indentAt(app.text, ch.s), src: show };
      const old = prevOutputs.get(line);
      if (old && old.src === show && old.dim === dim) o.born = old.born;
      map.set(line, o);
    });
    prevOutputs = map;
    editor.setOutputs(map);
  }

  function run(timeout) {
    clearTimeout(runTimer);
    app.runKeys = app.keys;
    runId = runner.run(CI.prepare(app.text, app.chunks), timeout || 1500);
  }
  function scheduleRun() { clearTimeout(runTimer); runTimer = setTimeout(() => run(), 160); }

  /* ---------- text ---------- */
  function sync(fromInput) {
    const t = ta.value;
    const changed = t !== app.text;
    if (changed) {
      if (fromInput && t.length > app.text.length) {
        let p = 0;
        while (p < app.text.length && t.charCodeAt(p) === app.text.charCodeAt(p)) p++;
        editor.noteTyped(p, p + (t.length - app.text.length), performance.now() / 1000);
      }
      app.text = t;
      app.toks = S.classify(t, S.tokenize(t), CI.LIB);
      app.chunks = S.split(t, app.toks);
      app.keys = chunkKeys(t, app.chunks);
      editor.setText(t, app.toks);
      lastEdit = performance.now();
      scheduleRun();
      saveSoon();
      clearTimeout(idleTimer);
      idleTimer = setTimeout(buildOutputs, 950);
    }
    updateCaret();
    if (changed) buildOutputs();
  }
  function updateCaret() {
    const s = ta.selectionStart, e = ta.selectionEnd;
    const c = ta.selectionDirection === 'backward' ? s : e;
    editor.setCaret(c, s, e, s === e ? S.matchBracket(app.text, app.toks, s) : null);
  }

  /* insert keeping the browser's undo history */
  function insert(str, selectFrom, selectTo) {
    ta.focus();
    if (!document.execCommand || !document.execCommand('insertText', false, str)) {
      ta.setRangeText(str, ta.selectionStart, ta.selectionEnd, 'end');
    }
    if (selectFrom !== undefined) ta.setSelectionRange(selectFrom, selectTo === undefined ? selectFrom : selectTo);
    sync(true);
  }
  function replaceRange(a, b, str, ss, se) { ta.setSelectionRange(a, b); insert(str, ss, se); }

  const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };
  const CLOSERS = new Set([')', ']', '}']);

  function onKey(e) {
    const mod = e.ctrlKey || e.metaKey, v = ta.value, s = ta.selectionStart, en = ta.selectionEnd;
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') goalX = null;
    if (e.key === 'Escape') { if (!help.hidden) toggleHelp(false); return; }
    if (e.key === 'Enter' && (mod || e.shiftKey)) { e.preventDefault(); run(mod ? 10000 : 3000); return; }
    if (mod && (e.key === 's' || e.key === 'S')) { e.preventDefault(); download(); return; }
    if (e.altKey && e.code === 'KeyT') { e.preventDefault(); cycleTheme(); return; }
    if (mod && e.key === '/') { e.preventDefault(); toggleComment(); return; }
    if (e.altKey || mod) return;

    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const back = ta.selectionDirection === 'backward';
      const focus = back ? s : en, anchor = back ? en : s;
      if (goalX === null) goalX = editor.caretX(focus);
      const nf = editor.moveVertical(focus, e.key === 'ArrowUp' ? -1 : 1, goalX);
      if (e.shiftKey) ta.setSelectionRange(Math.min(anchor, nf), Math.max(anchor, nf), nf < anchor ? 'backward' : 'forward');
      else ta.setSelectionRange(nf, nf);
      updateCaret();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const ls = S.lineStart(v, s);
      let ind = '';
      for (let i = ls; i < s && (v[i] === ' ' || v[i] === '\t'); i++) ind += v[i];
      const before = v[s - 1], after = v[en];
      if (before && '([{'.includes(before)) {
        const inner = ind + '  ';
        if (after === PAIRS[before]) insert('\n' + inner + '\n' + ind, s + 1 + inner.length);
        else insert('\n' + inner);
      } else insert('\n' + ind);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const a = S.lineStart(v, s), b = en > s && v[en - 1] === '\n' ? en - 1 : en;
      if (!e.shiftKey && s === en) { insert('  '); return; }
      const block = v.slice(a, b);
      const out = e.shiftKey ? block.replace(/^ {1,2}/gm, '') : block.replace(/^/gm, '  ');
      replaceRange(a, b, out, s === en ? Math.max(a, s + (out.length - block.length)) : a, s === en ? undefined : a + out.length);
      return;
    }
    if (e.key === 'Backspace' && s === en && s > 0 && PAIRS[v[s - 1]] && v[s] === PAIRS[v[s - 1]]) {
      e.preventDefault();
      replaceRange(s - 1, s + 1, '', s - 1);
      return;
    }
    if (e.key.length !== 1) return;
    const ch = e.key, next = v[en];
    if ((CLOSERS.has(ch) || ch === '"' || ch === "'" || ch === '`') && s === en && next === ch) {
      e.preventDefault();
      ta.setSelectionRange(s + 1, s + 1);
      updateCaret();
      return;
    }
    if (PAIRS[ch]) {
      const quote = !CLOSERS.has(PAIRS[ch]) && PAIRS[ch] === ch;
      if (s !== en) { e.preventDefault(); insert(ch + v.slice(s, en) + PAIRS[ch], s + 1, en + 1); return; }
      const prev = v[s - 1];
      const okNext = next === undefined || /[\s)\]},;:]/.test(next);
      const okPrev = !quote || prev === undefined || /[\s([{,=+\-*/:!?<>&|]/.test(prev);
      if (okNext && okPrev) { e.preventDefault(); insert(ch + PAIRS[ch], s + 1); }
    }
  }

  function toggleComment() {
    const v = ta.value, s = ta.selectionStart, en = ta.selectionEnd;
    const a = S.lineStart(v, s);
    let b = v.indexOf('\n', en > s && v[en - 1] === '\n' ? en - 1 : en);
    if (b < 0) b = v.length;
    const block = v.slice(a, b), lines = block.split('\n');
    const all = lines.every((l) => !l.trim() || /^\s*\/\//.test(l));
    const out = lines.map((l) => (!l.trim() ? l : all ? l.replace(/^(\s*)\/\/ ?/, '$1') : l.replace(/^(\s*)/, '$1// '))).join('\n');
    replaceRange(a, b, out, s === en ? CI.clamp(s + (out.length - block.length), a, a + out.length) : a, s === en ? undefined : a + out.length);
  }

  /* ---------- mouse (optional: click to place the caret) ---------- */
  let dragging = false, dragAnchor = 0;
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const i = editor.indexAt(e.clientX, e.clientY);
    dragAnchor = e.shiftKey ? ta.selectionStart : i;
    dragging = true;
    ta.focus();
    ta.setSelectionRange(Math.min(dragAnchor, i), Math.max(dragAnchor, i), i < dragAnchor ? 'backward' : 'forward');
    goalX = null;
    updateCaret();
  });
  addEventListener('mousemove', (e) => {
    wake();
    if (!dragging) return;
    const i = editor.indexAt(e.clientX, e.clientY);
    ta.setSelectionRange(Math.min(dragAnchor, i), Math.max(dragAnchor, i), i < dragAnchor ? 'backward' : 'forward');
    updateCaret();
  });
  addEventListener('mouseup', () => { dragging = false; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); editor.scrollBy(e.deltaY); }, { passive: false });

  /* ---------- themes ---------- */
  function applyTheme() {
    const t = CI.THEMES[themeName];
    editor.setTheme(t);
    const r = document.documentElement.style;
    r.setProperty('--bg', t.bg); r.setProperty('--fg', t.text); r.setProperty('--muted', t.muted);
    r.setProperty('--panel', t.panel); r.setProperty('--rule', t.rule); r.setProperty('--accent', t.lib);
    r.setProperty('--kw', t.kw); r.setProperty('--num', t.num); r.setProperty('--fn', t.lib); r.setProperty('--str', t.str);
    document.documentElement.style.colorScheme = t.dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').content = t.bg;
    $('theme-btn').title = 'tema: ' + t.label + ' (alt+t)';
  }
  function cycleTheme() {
    themeName = CI.THEME_ORDER[(CI.THEME_ORDER.indexOf(themeName) + 1) % CI.THEME_ORDER.length];
    store.set('codeit.theme', themeName);
    applyTheme();
    flashNote(CI.THEMES[themeName].label);
  }
  let noteTimer = 0;
  function flashNote(s) {
    const n = $('note');
    n.textContent = s; n.classList.add('show');
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => n.classList.remove('show'), 1100);
  }

  /* ---------- help, fullscreen, idle ---------- */
  function toggleHelp(force) {
    const open = force === undefined ? help.hidden : force;
    help.hidden = !open;
    $('help-btn').setAttribute('aria-expanded', String(open));
    ta.focus();
  }
  $('help-btn').addEventListener('click', () => toggleHelp());
  $('theme-btn').addEventListener('click', () => { cycleTheme(); ta.focus(); });
  help.addEventListener('click', (e) => {
    const ex = e.target.closest('[data-ex]');
    if (!ex) return;
    const code = ex.textContent;
    const v = ta.value;
    ta.setSelectionRange(v.length, v.length);
    insert((v && !v.endsWith('\n') ? '\n' : '') + code + '\n');
    toggleHelp(false);
  });
  const fsEl = document.documentElement;
  const fsSupported = !!(fsEl.requestFullscreen || fsEl.webkitRequestFullscreen);
  if (!fsSupported) document.body.classList.add('no-fs');
  function toggleFullscreen() {
    const on = document.fullscreenElement || document.webkitFullscreenElement;
    if (on) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen).call(fsEl);
    ta.focus();
  }
  $('fs-btn').addEventListener('click', toggleFullscreen);
  const onFs = () => document.body.classList.toggle('fs', !!(document.fullscreenElement || document.webkitFullscreenElement));
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);
  let idleT = 0;
  function wake() {
    document.body.classList.remove('idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => document.body.classList.add('idle'), 2600);
  }

  /* ---------- address & storage ---------- */
  let saveT = 0;
  function saveSoon() {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      const h = app.text ? '#' + CI.encode(app.text) : ' ';
      try { history.replaceState(null, '', h === ' ' ? location.pathname + location.search : h); } catch (e) { /* sandboxed */ }
      store.set('codeit.code', app.text);
    }, 500);
  }
  function load() {
    const h = location.hash.slice(1);
    const fromHash = h ? CI.decode(h) : null;
    const t = fromHash !== null ? fromHash : store.get('codeit.code') || '';
    ta.value = t;
    ta.setSelectionRange(t.length, t.length);
    sync(false);
    run();
  }
  addEventListener('hashchange', () => {
    const h = location.hash.slice(1), t = h ? CI.decode(h) : '';
    if (t !== null && t !== app.text) { ta.value = t; sync(false); }
  });
  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([app.text], { type: 'text/javascript' }));
    a.download = 'code-it.js';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    flashNote('código salvo');
  }

  /* ---------- wiring ---------- */
  ta.addEventListener('input', () => sync(true));
  ta.addEventListener('keydown', (e) => { onKey(e); wake(); });
  ta.addEventListener('keyup', updateCaret);
  ta.addEventListener('select', updateCaret);
  document.addEventListener('selectionchange', () => { if (document.activeElement === ta) updateCaret(); });
  ta.addEventListener('blur', () => setTimeout(() => { if (help.hidden || !help.contains(document.activeElement)) ta.focus({ preventScroll: true }); }, 0));
  addEventListener('keydown', (e) => {
    if (document.activeElement !== ta && !(e.target && e.target.closest && e.target.closest('#help'))) ta.focus();
  });

  function size() {
    editor.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
    buildOutputs();
  }
  addEventListener('resize', size);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    editor.render(now / 1000, dt);
    requestAnimationFrame(frame);
  }

  applyTheme();
  size();
  load();
  ta.focus();
  wake();
  requestAnimationFrame(frame);
  CI.app = app;
})(window);
