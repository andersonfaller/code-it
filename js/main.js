/* code·it — main: wires keyboard → lexicon → growers + field, and runs the frame loop */
(function () {
  'use strict';
  const CI = window.CI;
  const $ = (id) => document.getElementById(id);
  const body = document.body;
  const input = $('input'), lifeCv = $('life'), textCv = $('text');
  const help = $('help'), helpBtn = $('help-btn'), fsBtn = $('fs-btn');

  const field = CI.createField($('field'));
  const editor = CI.createEditor(textCv);
  const life = lifeCv.getContext('2d');
  const world = { w: 1, h: 1, noise: CI.makeNoise(0xc0de17) };

  const MAX_LEN = 4000;
  const SIZE = {
    tree: 0.55, fern: 0.45, flower: 0.28, bloom: 0.3, vine: 0.35, root: 0.3, moss: 1, mushroom: 0.32,
    sun: 0.22, moon: 0.2, stars: 0.45, aurora: 0.5, rain: 0.35, lightning: 0.35, wave: 0.5, spiral: 0.32,
    mandala: 0.32, eye: 0.3, ripple: 0.25, crystal: 0.32, butterfly: 0.5, flow: 0.4, fire: 0.35, spiro: 0.3,
    sparkle: 0.05,
  };
  const RATE = {
    tree: 3, fern: 1, flower: 2, bloom: 2, vine: 2, root: 2, moss: 2, mushroom: 1, sun: 2, moon: 1, stars: 2,
    aurora: 3, rain: 3, lightning: 1, wave: 1, spiral: 3, mandala: 1, eye: 1, ripple: 1, crystal: 1,
    butterfly: 2, flow: 1, fire: 1, spiro: 2, sparkle: 1,
  };

  let dpr = 1, fieldScale = 0.6;
  let text = '', caret = 0, time = 0;
  let running = [];
  let rr = 0;
  let pending = null;        // parsed elements waiting to be reconciled with the canvas
  let lastReplay = -1e9;
  const snaps = [];          // checkpoints: {c, canvas} = the canvas when elements [0, c) were all done
  const MAX_SNAPS = 4;

  // current (U) and target (T) field parameters; U eases towards T every frame
  const U = {
    pal: CI.INITIAL_PALETTE.slice(), intensity: 0.06, warp: 0.8, scale: 1.4, folds: 0, night: 0, speed: 1,
    bands: 1, seedX: 3, seedY: 3.5, pulseX: 0.03, pulseY: 0.04, pulseAge: 99,
  };
  let T = Object.assign({}, U, { pal: U.pal.slice() });

  /* ---------- organisms ---------- */
  function place(el, R) {
    const w = world.w, h = world.h;
    switch (el.place) {
      case 'anchor': return [el.ax, el.ay];
      case 'ground': return [R.range(0.04, 0.96) * w, h * R.range(0.9, 1.0)];
      case 'low': return [R.range(0.1, 0.9) * w, h * R.range(0.72, 0.95)];
      case 'sky': return [R.range(0.5, 0.93) * w, h * R.range(0.08, 0.32)];
      case 'high': return [R.range(0.12, 0.88) * w, h * R.range(0.1, 0.35)];
      case 'full': return [w / 2, h * R.range(0.55, 0.92)];
      default: return [R.range(0.1, 0.9) * w, h * R.range(0.15, 0.88)];
    }
  }

  function* chain(a, b) { yield* a; yield* b; }

  function instantiate(el) {
    const R = CI.rng(el.seed);
    const [x, y] = place(el, R);
    const e = Object.assign({}, el, {
      x, y, R, W: world, ground: el.place === 'ground',
      S: Math.min(world.w, world.h) * (SIZE[el.type] || 0.3) * el.scale * R.range(0.85, 1.15),
    });
    e.col = (t, a, L) => CI.palCSS(el.pal, t, a, L);
    e.rgb = (t, L) => CI.palRGBs(el.pal, t, L);
    const grower = CI.growers[el.type] || CI.growers.flow;
    let gen = grower(life, e);
    if (el.tendril) gen = chain(CI.tendril(life, e), gen);
    return { key: el.key, gen, steps: 0, done: false, rate: RATE[el.type] || 2 };
  }

  function resetCtx() {
    life.setTransform(dpr, 0, 0, dpr, 0, 0);
    life.globalCompositeOperation = 'source-over';
    life.globalAlpha = 1;
    life.lineCap = 'round';
    life.lineJoin = 'round';
    life.shadowBlur = 0;
  }

  function step(rt, n) {
    for (let k = 0; k < n && !rt.done; k++) {
      resetCtx();
      try {
        if (rt.gen.next().done) rt.done = true;
        else rt.steps++;
      } catch (err) {
        console.warn('code·it: grower failed', rt.key, err);
        rt.done = true;
      }
    }
  }

  function clearLife() {
    life.setTransform(1, 0, 0, 1, 0, 0);
    life.clearRect(0, 0, lifeCv.width, lifeCv.height);
  }

  // Re-derive everything from the text. Elements whose key survived keep their progress;
  // when anything before the end changed, the canvas is rebuilt from the best checkpoint
  // plus a fast replay of the elements drawn after it.
  function sync(force) {
    const lay = editor.layout(text);
    const parsed = CI.parse(text, lay);
    editor.setText(text, parsed.kinds, lay);
    T = parsed.globals;
    pending = parsed.elements;
    if (force) snaps.length = 0;
    reconcile(force);
  }

  function reconcile(force) {
    const els = pending;
    if (!els) return;
    let k = 0;
    while (k < running.length && k < els.length && running[k].key === els[k].key) k++;
    if (!force && k === running.length) {
      for (let j = running.length; j < els.length; j++) running.push(instantiate(els[j]));
      pending = null;
      return;
    }
    // while backspace is held, rebuild at most a few times per second
    const now = performance.now();
    if (!force && now - lastReplay < 220) return;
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
      for (; j < snap.c; j++) running.push({ key: els[j].key, gen: null, steps: old[j].steps, done: true, rate: 0 });
    }
    for (; j < els.length; j++) {
      const rt = instantiate(els[j]);
      const prev = j < k ? old[j] : null;
      if (prev) step(rt, prev.done ? Infinity : prev.steps);
      running.push(rt);
    }
  }

  function snapshot() {
    const c = running.length;
    if (!c || (snaps.length && snaps[snaps.length - 1].c === c)) return;
    let cv;
    if (snaps.length >= MAX_SNAPS) cv = snaps.splice(1, 1)[0].canvas; // keep the oldest and the newest ones
    else cv = document.createElement('canvas');
    cv.width = lifeCv.width; cv.height = lifeCv.height;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(lifeCv, 0, 0);
    snaps.push({ c, canvas: cv });
  }

  // advance the growing organisms within a time budget; returns true when everything is grown
  function grow(budgetMs) {
    const n = running.length;
    if (!n) return true;
    const t0 = performance.now();
    let active = false;
    for (let c = 0; c < n; c++) {
      const idx = (rr + c) % n, rt = running[idx];
      if (rt.done) continue;
      active = true;
      step(rt, rt.rate);
      if (performance.now() - t0 > budgetMs) { rr = (idx + 1) % n; return false; }
    }
    return !active || running.every((r) => r.done);
  }

  /* ---------- sizing ---------- */
  function applySize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    world.w = window.innerWidth; world.h = window.innerHeight;
    lifeCv.width = Math.round(world.w * dpr);
    lifeCv.height = Math.round(world.h * dpr);
    editor.resize(world.w, world.h, dpr);
    field.resize(Math.max(1, Math.round(world.w * fieldScale)), Math.max(1, Math.round(world.h * fieldScale)));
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
    if (insEnd > p) {
      editor.noteTyped(p, insEnd, time);
      for (let i = p; i < Math.min(insEnd, p + 24); i++) editor.emit(i, 5, U.pal);
    }
    const [x, y] = editor.caretXY(Math.max(0, insEnd - 1));
    U.pulseX = (x + editor.charWidth * 0.5) / world.w;
    U.pulseY = (y + editor.lineHeight * 0.5) / world.h;
    U.pulseAge = 0;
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
    field.render(time, U);
    g.drawImage(field.canvas, 0, 0, c.width, c.height);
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

  /* ---------- the prompt lives in the URL hash (same text → same art) ---------- */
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
    if (location.hash.length > 1 && decode(location.hash.slice(1)) !== text) {
      text = ''; running = []; snaps.length = 0; clearLife();
      loadFromHash();
    }
  });

  /* ---------- frame loop ---------- */
  let last = performance.now(), slowFrames = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;

    const a = 1 - Math.exp(-dt * 1.6);
    for (const k in T) {
      if (k === 'pal') continue;
      if (typeof T[k] === 'number') U[k] += (T[k] - U[k]) * a;
    }
    for (let i = 0; i < 12; i++) U.pal[i] += (T.pal[i] - U.pal[i]) * a;
    U.pulseAge += dt;

    caret = input.selectionEnd;
    if (pending) reconcile(false);
    if (grow(8) && !pending) snapshot();
    if (editor.render(time, dt, U.pal, caret)) field.setMask(editor.mask);
    field.render(time, U);

    const [cx, cy] = editor.caretXY(caret);
    input.style.transform = 'translate(' + Math.round(cx) + 'px,' + Math.round(cy) + 'px)';

    // keep it smooth on modest GPUs: lower the field resolution if frames are slow
    if (dt > 1 / 35) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames > 90 && fieldScale > 0.3) {
      fieldScale = Math.round((fieldScale - 0.1) * 10) / 10;
      field.resize(Math.round(world.w * fieldScale), Math.round(world.h * fieldScale));
      slowFrames = 0;
    }
    requestAnimationFrame(frame);
  }

  applySize();
  loadFromHash();
  focusInput();
  wakeUI();
  requestAnimationFrame(frame);

  CI.app = { get text() { return text; }, get running() { return running; }, U };
})();
