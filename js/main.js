/* code·it — main: keyboard → lexicon → composer → motifs, on paper; runs the frame loop */
(function () {
  'use strict';
  const CI = window.CI;
  const $ = (id) => document.getElementById(id);
  const body = document.body;
  const input = $('input'), paperCv = $('paper'), lifeCv = $('life'), textCv = $('text');
  const help = $('help'), helpBtn = $('help-btn'), fsBtn = $('fs-btn');

  const editor = CI.createEditor(textCv);
  const composer = CI.createComposer();
  const life = lifeCv.getContext('2d');
  const MAX_LEN = 4000;

  let dpr = 1, W = 1, H = 1, u = 1, lw = 3;
  let text = '', caret = 0, time = 0;
  let running = [], rr = 0;
  let pending = null;        // {nodes, placed} waiting to be reconciled with the canvas
  let lastReplay = -1e9;
  const snaps = [];          // checkpoints: {c, canvas} = the canvas when nodes [0, c) were all drawn
  const MAX_SNAPS = 4;

  /* ---------- paper ---------- */
  function paintPaper() {
    paperCv.width = Math.round(W * dpr); paperCv.height = Math.round(H * dpr);
    const g = paperCv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = CI.PAPER;
    g.fillRect(0, 0, W, H);
    const R = CI.rng(0x9a9e7);
    const n = Math.round((W * H) / 700);
    for (let i = 0; i < n; i++) {
      g.fillStyle = R() < 0.5 ? 'rgba(90,70,40,0.05)' : 'rgba(255,255,255,0.35)';
      g.fillRect(R() * W, R() * H, R() < 0.9 ? 1 : 2, 1);
    }
  }

  /* ---------- organisms on the chain ---------- */
  function* chain(...gens) { for (const g of gens) if (g) yield* g; }

  function instantiate(nd, pl) {
    const e = {
      x: pl.x, y: pl.y, r: pl.r, rot: pl.rot, n: nd.n, R: CI.rng(nd.seed), seed: nd.seed,
      w: lw * (nd.accent ? 0.8 : 1), lw, conn: nd.conn,
      f1: CI.COLORS[nd.c1], f2: CI.COLORS[nd.c2],
    };
    const motif = CI.motifs[nd.type] || CI.motifs.circle;
    const gen = chain(
      pl.root ? CI.ground(life, pl.root, u, lw) : null,
      CI.link(life, e, pl.curve, composer.bezier, u),
      motif(life, e)
    );
    return { key: nd.key, gen, steps: 0, done: false };
  }

  function resetCtx() {
    life.setTransform(dpr, 0, 0, dpr, 0, 0);
    life.globalCompositeOperation = 'source-over';
    life.globalAlpha = 1;
    life.lineCap = 'round';
    life.lineJoin = 'round';
  }

  function step(rt, n) {
    for (let k = 0; k < n && !rt.done; k++) {
      resetCtx();
      try {
        if (rt.gen.next().done) rt.done = true;
        else rt.steps++;
      } catch (err) {
        console.warn('code·it: motif failed', rt.key, err);
        rt.done = true;
      }
    }
  }

  function clearLife() {
    life.setTransform(1, 0, 0, 1, 0, 0);
    life.clearRect(0, 0, lifeCv.width, lifeCv.height);
  }

  // Re-derive everything from the text. Nodes whose key survived keep their progress; when
  // anything before the end changed, the canvas is rebuilt from the best checkpoint.
  function sync(force) {
    const lay = editor.layout(text);
    const parsed = CI.parse(text);
    editor.setText(text, parsed.kinds, parsed.colors, lay);
    const placed = composer.compose(parsed.nodes, { w: W, h: H, u, lw, textBox: lay.textBox });
    pending = { nodes: parsed.nodes, placed };
    if (force) snaps.length = 0;
    reconcile(force);
  }

  function reconcile(force) {
    if (!pending) return;
    const { nodes, placed } = pending;
    let k = 0;
    while (k < running.length && k < nodes.length && running[k].key === nodes[k].key) k++;
    if (!force && k === running.length) {
      for (let j = running.length; j < nodes.length; j++) running.push(instantiate(nodes[j], placed[j]));
      pending = null;
      return;
    }
    const now = performance.now();
    if (!force && now - lastReplay < 220) return; // while backspace is held, rebuild a few times per second
    lastReplay = now;
    pending = null;

    while (snaps.length && snaps[snaps.length - 1].c > k) snaps.pop();
    const snap = force ? null : snaps[snaps.length - 1];
    const old = running;
    clearLife();
    running = [];
    let j = 0;
    if (snap) {
      life.drawImage(snap.canvas, 0, 0);
      for (; j < snap.c; j++) running.push({ key: nodes[j].key, gen: null, steps: old[j].steps, done: true });
    }
    for (; j < nodes.length; j++) {
      const rt = instantiate(nodes[j], placed[j]);
      const prev = j < k ? old[j] : null;
      if (prev) step(rt, prev.done ? Infinity : prev.steps);
      running.push(rt);
    }
  }

  function snapshot() {
    const c = running.length;
    if (!c || (snaps.length && snaps[snaps.length - 1].c === c)) return;
    const cv = snaps.length >= MAX_SNAPS ? snaps.splice(1, 1)[0].canvas : document.createElement('canvas');
    cv.width = lifeCv.width; cv.height = lifeCv.height;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(lifeCv, 0, 0);
    snaps.push({ c, canvas: cv });
  }

  // draw the chain in order: a node starts once the one before it has been drawn
  function grow(budgetMs) {
    const t0 = performance.now();
    let active = 0;
    for (let i = 0; i < running.length; i++) {
      const rt = running[i];
      if (rt.done) continue;
      step(rt, 1);
      if (++active >= 3 || performance.now() - t0 > budgetMs) return false;
    }
    return active === 0;
  }

  /* ---------- sizing ---------- */
  function applySize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    u = CI.clamp(Math.min(W, H) / 900, 0.6, 1.6);
    lw = CI.clamp(4.3 * u, 2.8, 6.5);
    paintPaper();
    lifeCv.width = Math.round(W * dpr);
    lifeCv.height = Math.round(H * dpr);
    editor.resize(W, H, dpr);
    sync(true);
  }
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(applySize, 140);
  });

  /* ---------- keyboard ---------- */
  function onText() {
    let t = input.value;
    if (t.length > MAX_LEN) { t = t.slice(0, MAX_LEN); input.value = t; }
    const old = text;
    let p = 0;
    while (p < old.length && p < t.length && old[p] === t[p]) p++;
    let s = 0;
    while (s < old.length - p && s < t.length - p && old[old.length - 1 - s] === t[t.length - 1 - s]) s++;
    const insEnd = t.length - s;
    text = t;
    caret = input.selectionEnd;
    sync(false);
    if (insEnd > p) editor.noteTyped(p, insEnd, time);
    scheduleHash();
  }
  input.addEventListener('input', onText);

  input.addEventListener('keydown', (ev) => {
    const k = ev.key;
    if (k === 'Tab') {
      ev.preventDefault();
      input.setRangeText('  ', input.selectionStart, input.selectionEnd, 'end');
      onText();
    } else if ((ev.ctrlKey || ev.metaKey) && (k === 's' || k === 'S')) {
      ev.preventDefault();
      savePNG();
    } else if (k === 'Escape') {
      help.hidden = true;
    }
    if (help.hidden) sleepUI();
  });

  function focusInput() {
    if (document.activeElement !== input) input.focus({ preventScroll: true });
  }
  document.addEventListener('pointerdown', (ev) => {
    if (!ev.target.closest('#help, #ui')) help.hidden = true;
  });
  document.addEventListener('click', focusInput);
  input.addEventListener('blur', () => setTimeout(focusInput, 0));
  window.addEventListener('focus', focusInput);

  /* ---------- help, fullscreen, idle ---------- */
  helpBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    help.hidden = !help.hidden;
    focusInput();
  });

  const fsEnabled = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  if (!fsEnabled) body.classList.add('no-fs');
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  fsBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const root = document.documentElement;
    if (fsElement()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      const p = req && req.call(root);
      if (p && p.catch) p.catch(() => {});
    }
    focusInput();
  });
  const onFs = () => body.classList.toggle('fs', !!fsElement());
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);

  let idleTimer = 0;
  function wakeUI() {
    body.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(sleepUI, 2600);
  }
  function sleepUI() {
    if (!help.hidden) return;
    clearTimeout(idleTimer);
    body.classList.add('idle');
  }
  window.addEventListener('mousemove', wakeUI);

  /* ---------- save image ---------- */
  function savePNG() {
    const c = document.createElement('canvas');
    c.width = lifeCv.width; c.height = lifeCv.height;
    const g = c.getContext('2d');
    g.drawImage(paperCv, 0, 0, c.width, c.height);
    g.drawImage(lifeCv, 0, 0);
    g.drawImage(textCv, 0, 0, c.width, c.height);
    c.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'code-it-' + CI.hash32(text).toString(36) + '.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }, 'image/png');
  }

  /* ---------- the prompt lives in the URL hash (same text → same drawing) ---------- */
  function encode(t) {
    const bytes = new TextEncoder().encode(t);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(s) {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }
  let hashTimer = 0;
  function scheduleHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => {
      try {
        history.replaceState(null, '', text ? '#' + encode(text) : location.pathname + location.search);
      } catch (e) { /* sandboxed frames may refuse */ }
    }, 700);
  }
  function loadFromHash() {
    if (location.hash.length < 2) return false;
    try {
      const t = decode(location.hash.slice(1)).slice(0, MAX_LEN);
      if (t === text) return true;
      input.value = t;
      text = t;
      caret = t.length;
      input.setSelectionRange(t.length, t.length);
      sync(false);
      return true;
    } catch (e) {
      return false;
    }
  }
  window.addEventListener('hashchange', () => {
    let t = null;
    try { t = decode(location.hash.slice(1)); } catch (e) { return; }
    if (location.hash.length > 1 && t !== text) {
      text = ''; running = []; snaps.length = 0; clearLife();
      loadFromHash();
    }
  });

  /* ---------- frame loop ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    caret = input.selectionEnd;
    if (pending) reconcile(false);
    if (grow(10) && !pending) snapshot();
    editor.render(time, dt, caret);
    const [cx, cy] = editor.caretXY(caret);
    input.style.transform = 'translate(' + Math.round(cx) + 'px,' + Math.round(cy) + 'px)';
    requestAnimationFrame(frame);
  }

  applySize();
  loadFromHash();
  focusInput();
  wakeUI();
  requestAnimationFrame(frame);

  CI.app = { get text() { return text; }, get running() { return running; } };
})();
