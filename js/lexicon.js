/* code·it — lexicon: the prompt → a deterministic list of organisms + global field params.
   Same text (and same screen) → same art. Nothing here is random: every seed is a hash
   of the text that precedes it.                                                        */
(function (G) {
  'use strict';
  const CI = G.CI;
  const { clamp, mix32, fnvStep, FNV0 } = CI;

  /* ---------- palettes ---------- */
  const INITIAL = [0.32, 0.3, 0.45, 0.35, 0.3, 0.4, 1, 1, 1, 0.6, 0.7, 0.85];
  const THEMES = {
    fire:   [0.6, 0.3, 0.1, 0.4, 0.3, 0.15, 1, 1, 1, 0, 0.08, 0.15],
    ocean:  [0.1, 0.4, 0.55, 0.15, 0.3, 0.35, 1, 1, 1, 0.5, 0.6, 0.7],
    forest: [0.25, 0.5, 0.2, 0.2, 0.35, 0.2, 1, 1, 1.5, 0.3, 0.4, 0.6],
    sunset: [0.6, 0.35, 0.4, 0.4, 0.3, 0.3, 1, 1, 1, 0, 0.15, 0.4],
    ice:    [0.65, 0.8, 0.9, 0.25, 0.2, 0.15, 1, 1, 1, 0.5, 0.55, 0.6],
    gold:   [0.6, 0.5, 0.25, 0.4, 0.35, 0.2, 1, 1, 1, 0, 0.05, 0.15],
    cosmos: [0.35, 0.22, 0.5, 0.35, 0.25, 0.45, 1, 1, 1, 0.6, 0.72, 0.82],
    earth:  [0.45, 0.35, 0.25, 0.3, 0.25, 0.2, 1, 1, 1, 0, 0.1, 0.2],
    love:   [0.7, 0.35, 0.5, 0.3, 0.3, 0.3, 1, 1, 1, 0, 0.1, 0.25],
    acid:   [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 2, 1, 0, 0.5, 0.2, 0.25],
    neon:   [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 1, 0, 0.33, 0.67],
  };
  const vecCache = new Map();
  function charVec(code) {
    let v = vecCache.get(code);
    if (!v) {
      const R = CI.rng(mix32(Math.imul(code, 2654435761) ^ 0xa5a5a5));
      v = [];
      for (let i = 0; i < 3; i++) v.push(0.5 + R.range(-0.18, 0.18));
      for (let i = 0; i < 3; i++) v.push(0.45 + R.range(-0.12, 0.2));
      for (let i = 0; i < 3; i++) v.push(R.range(0.5, 1.6));
      for (let i = 0; i < 3; i++) v.push(R());
      vecCache.set(code, v);
    }
    return v;
  }
  const blend = (state, v, k) => { for (let i = 0; i < 12; i++) state[i] += (v[i] - state[i]) * k; };

  /* ---------- vocabulary (english + português, sem acentos) ---------- */
  const K = Object.create(null);
  const def = (words, spec) => words.split(' ').forEach((w) => (K[w] = spec));
  def('tree trees arvore arvores oak carvalho pine pinheiro ipe', { spawn: ['tree'] });
  def('forest floresta mata jungle selva woods bosque', { spawn: ['tree', 'tree', 'fern'], theme: 'forest' });
  def('fern ferns samambaia samambaias feto', { spawn: ['fern'] });
  def('flower flowers flor flores rose rosa rosas lotus petal petala petalas', { spawn: ['flower'] });
  def('garden jardim', { spawn: ['flower', 'flower', 'flower'] });
  def('bloom blossom sunflower girassol seed seeds semente sementes const let var', { spawn: ['bloom'] });
  def('vine vines vinha cipo hera ivy grow crescer liana trepadeira', { spawn: ['vine'] });
  def('root roots raiz raizes mycelium micelio fungi fungo fungos network rede import', { spawn: ['root'] });
  def('mushroom mushrooms cogumelo cogumelos shroom shrooms', { spawn: ['mushroom'] });
  def('sun sol solar true', { spawn: ['sun'] });
  def('moon lua lunar false', { spawn: ['moon'] });
  def('star stars estrela estrelas', { spawn: ['stars'] });
  def('cosmos space espaco galaxy galaxia universe universo', { spawn: ['stars', 'spiral'], theme: 'cosmos' });
  def('aurora sky ceu boreal', { spawn: ['aurora'] });
  def('rain chuva drizzle garoa', { spawn: ['rain'] });
  def('storm tempestade lightning raio raios thunder trovao', { spawn: ['lightning'] });
  def('wave waves onda ondas', { spawn: ['wave'] });
  def('river rio stream riacho', { spawn: ['wave:full'] });
  def('ocean oceano sea mar water agua', { spawn: ['wave:full'], theme: 'ocean' });
  def('spiral espiral shell concha nautilus fibonacci vortex vortice', { spawn: ['spiral'] });
  def('mandala yantra chakra om function func def fn', { spawn: ['mandala'] });
  def('eye eyes olho olhos vision visao null void', { spawn: ['eye'] });
  def('ripple ripples drop gota gotas lake lago circle circulo return', { spawn: ['ripple'] });
  def('crystal crystals cristal cristais frost geada class', { spawn: ['crystal'] });
  def('ice gelo snow neve', { spawn: ['crystal'], theme: 'ice' });
  def('butterfly butterflies borboleta borboletas moth mariposa if else', { spawn: ['butterfly'] });
  def('fire fogo flame flames chama chamas', { spawn: ['fire'], theme: 'fire' });
  def('flow fluxo wind vento breath respiro sopro', { spawn: ['flow'] });
  def('spiro orbit orbita geometry geometria for while', { spawn: ['spiro'] });
  def('sunset crepusculo entardecer dusk', { spawn: ['sun'], theme: 'sunset' });
  def('neon', { theme: 'neon' });
  def('acid acido lsd trip psychedelic psicodelico psicodelia', { theme: 'acid', mod: (g) => (g.warp += 0.6) });
  def('gold ouro golden dourado', { theme: 'gold' });
  def('earth terra soil solo', { spawn: ['root'], theme: 'earth' });
  def('love amor heart coracao', { spawn: ['flower'], theme: 'love' });
  // modifiers of the whole field
  def('mirror espelho kaleido kaleidoscope caleidoscopio symmetry simetria', { mod: (g, n) => (g.folds = n === null ? 6 : clamp(Math.round(n), 0, 32)) });
  def('chaos caos', { mod: (g) => (g.warp += 1.1) });
  def('calm calma peace paz', { mod: (g) => (g.warp -= 0.7) });
  def('night noite dark escuro', { mod: (g) => (g.night = 1) });
  def('day dia light luz', { mod: (g) => (g.night = 0) });
  def('zoom', { mod: (g, n) => (g.zoom = n === null ? 2 : clamp(n, 0.2, 8)) });
  def('slow devagar lento', { mod: (g) => (g.speed = 0.35) });
  def('fast rapido', { mod: (g) => (g.speed = 2.4) });
  def('bands faixas stripes listras', { mod: (g, n) => (g.bands = n === null ? 6 : clamp(n, 0, 12)) });
  def('repeat repetir loop', { repeat: true });
  def('clear limpar', { clear: true });

  const GENERIC = ['flow', 'flow', 'flow', 'vine', 'flower', 'bloom', 'spiral', 'root', 'ripple', 'butterfly',
    'fern', 'mushroom', 'crystal', 'spiro', 'mandala', 'tree', 'eye', 'stars', 'wave', 'sparkle'];

  // symbol → [type, scale, place?]
  const SYM = {
    '{': ['mandala', 0.5], '}': ['mandala', 0.5], '[': ['spiro', 0.5], ']': ['spiro', 0.5],
    '*': ['sparkle', 1.6, 'anchor'], '+': ['sparkle', 1, 'anchor'], '!': ['sparkle', 2.2, 'anchor'],
    '.': ['sparkle', 0.45, 'anchor'], '(': ['ripple', 0.4, 'anchor'], ')': ['ripple', 0.4, 'anchor'],
    '|': ['root', 0.6, 'anchor'], '&': ['vine', 0.6, 'anchor'],
    '~': ['wave', 0.6], '#': ['crystal', 0.6], '@': ['spiral', 0.6], '?': ['spiral', 0.4],
    '/': ['rain', 0.5], '\\': ['lightning', 0.6], ';': ['bloom', 0.35], '<': ['butterfly', 0.6],
    '>': ['butterfly', 0.6], '%': ['eye', 0.5], '$': ['mushroom', 0.6], '^': ['fern', 0.6], '=': ['flow', 0.5],
  };

  const PLACE = {
    tree: 'ground', fern: 'ground', mushroom: 'ground', fire: 'low', vine: 'anchor', root: 'anchor',
    moss: 'anchor', sparkle: 'anchor', sun: 'sky', moon: 'sky', stars: 'sky', aurora: 'high',
    rain: 'high', lightning: 'high',
  };
  const TYPE_ID = {};
  Object.keys(Object.assign({}, PLACE, { flower: 1, bloom: 1, wave: 1, spiral: 1, mandala: 1, eye: 1, ripple: 1,
    crystal: 1, butterfly: 1, flow: 1, spiro: 1 })).forEach((t, i) => (TYPE_ID[t] = i + 1));

  const isLetter = (c) => /[\p{L}_]/u.test(c);
  const isWordChar = (c) => /[\p{L}\p{N}_]/u.test(c);
  const isDigit = (c) => c >= '0' && c <= '9';
  const isSpace = (c) => c === ' ' || c === '\n' || c === '\t' || c === '\r';
  const normalize = (w) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function parseArgs(s) {
    const m = s.match(/-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }

  const MAX_ELEMENTS = 360;

  /**
   * @param {string} text
   * @param {{pos: Float32Array, cw: number, lh: number, anchorY: (y:number)=>number}} layout
   */
  CI.parse = function (text, layout) {
    const n = text.length;
    const kinds = new Uint8Array(n);
    const prefix = new Uint32Array(n + 1);
    prefix[0] = FNV0;
    for (let i = 0; i < n; i++) prefix[i + 1] = fnvStep(prefix[i], text.charCodeAt(i));

    const state = INITIAL.slice();
    const g = { folds: 0, warp: 0, night: 0, zoom: 1, speed: 1, bands: null };
    let elements = [];
    let lastGroup = [];
    let words = 0, letters = 0, tildes = 0, ordinal = 0;
    let palPos = 0; // chars [0, palPos) have been folded into the palette state

    const foldPalette = (upTo) => {
      for (; palPos < upTo; palPos++) {
        const c = text.charCodeAt(palPos);
        if (c === 32 || c === 10 || c === 9) continue;
        blend(state, charVec(c), 0.045);
      }
    };
    const P = (i) => [layout.pos[2 * i], layout.anchorY(layout.pos[2 * i + 1])];

    function add(type, start, end, opts) {
      if (elements.length >= MAX_ELEMENTS) return null;
      let place = opts.place;
      if (type.indexOf(':') > 0) { place = type.split(':')[1]; type = type.split(':')[0]; }
      const seed = mix32(prefix[end] ^ mix32((TYPE_ID[type] || 0) + 1) ^ Math.imul(++ordinal, 0x9e3779b9));
      const R = CI.rng(seed ^ 0x1b873593);
      if (!place) {
        place = PLACE[type] || 'free';
        if (type === 'flower' && R() < 0.6) place = 'ground';
      }
      const [x0, y0] = P(start);
      const wlen = Math.max(layout.cw, (end - start) * layout.cw);
      const el = {
        type, seed, place, idx: start,
        key: start + ':' + type + ':' + seed,
        pal: state.slice(),
        n: opts.n === undefined ? null : opts.n,
        ax: x0 + Math.min(wlen, layout.cw * 12) / 2, ay: y0 + layout.lh * 0.5,
        gx: x0, gy: y0, wlen, lh: layout.lh,
        scale: opts.scale || 1,
        tendril: place !== 'anchor' && R() < (opts.tendril || 0),
      };
      elements.push(el);
      return el;
    }

    let i = 0;
    while (i < n) {
      const ch = text[i];
      if (isLetter(ch)) {
        let j = i + 1;
        while (j < n && isWordChar(text[j])) j++;
        let end = j, arg = null, complete = j < n;
        if (j < n && text[j] === '(') {
          const close = text.indexOf(')', j), nl = text.indexOf('\n', j);
          if (close !== -1 && (nl === -1 || close < nl)) { arg = parseArgs(text.slice(j + 1, close)); end = close + 1; }
          else if (nl !== -1) { arg = parseArgs(text.slice(j + 1, nl)); end = nl; }
          else { complete = false; end = n; }
        }
        const word = normalize(text.slice(i, j));
        const spec = K[word];
        foldPalette(end);
        words++; letters += j - i;
        if (!complete) {
          kinds.fill(spec ? 6 : 0, i, end);
        } else if (spec) {
          kinds.fill(spec.spawn || spec.repeat || spec.clear ? 1 : 2, i, j);
          if (end > j) kinds.fill(3, j, end);
          if (spec.theme) blend(state, THEMES[spec.theme], 0.6);
          if (spec.mod) spec.mod(g, arg);
          if (spec.clear) { elements = []; lastGroup = []; }
          if (spec.repeat) {
            const times = clamp(arg === null ? 3 : Math.round(arg), 1, 12), group = [];
            for (let k = 0; k < times; k++) {
              for (const src of lastGroup) {
                const el = add(src.type, i, end, { n: src.n, scale: src.scale, place: src.place, tendril: 0.3 });
                if (el) group.push(el);
              }
            }
          } else if (spec.spawn) {
            lastGroup = [];
            for (const t of spec.spawn) {
              const el = add(t, i, end, { n: arg, tendril: 0.9 });
              if (el) lastGroup.push(el);
            }
            const m = add('moss', i, j, { place: 'anchor' });
            if (m) { m.ax = m.gx; m.ay = m.gy; }
          }
        } else {
          const h = CI.hash32(word);
          const type = GENERIC[h % GENERIC.length];
          const el = add(type, i, end, { n: arg, scale: 0.5 + Math.min(1, word.length / 9) * 0.5, tendril: 0.35 });
          lastGroup = el ? [el] : [];
        }
        i = end;
        continue;
      }
      if (isDigit(ch)) {
        let j = i + 1;
        while (j < n && (isDigit(text[j]) || (text[j] === '.' && j + 1 < n && isDigit(text[j + 1])))) j++;
        foldPalette(j);
        kinds.fill(3, i, j);
        if (j < n) {
          const el = add('spiro', i, j, { n: parseFloat(text.slice(i, j)), scale: 0.8, tendril: 0.3 });
          lastGroup = el ? [el] : [];
        }
        i = j;
        continue;
      }
      foldPalette(i + 1);
      if (!isSpace(ch)) {
        if (ch === '~') tildes++;
        const s = SYM[ch];
        if (s) {
          kinds[i] = 4;
          const el = add(s[0], i, i + 1, { scale: s[1], place: s[2], tendril: 0.15 });
          if (el && s[2] === 'anchor') { el.ax = el.gx + layout.cw * 0.5; }
        }
      }
      i++;
    }
    foldPalette(n);

    const count = elements.length;
    const globals = {
      pal: state.slice(),
      intensity: n === 0 ? 0.06 : 0.08 + 0.55 * (1 - Math.exp(-(count + letters / 30) / 16)),
      warp: clamp(0.8 + Math.min(1.4, words * 0.025) + g.warp, 0.15, 5),
      scale: (1.4 + 0.5 * (state[6] - 1)) / g.zoom,
      folds: g.folds,
      night: g.night,
      speed: g.speed,
      bands: g.bands !== null ? g.bands : clamp(1.2 + 3 * Math.abs(state[7] - 1) + tildes * 0.6, 0, 9),
      seedX: state[9] * 5 + state[3] * 2,
      seedY: state[10] * 5 + state[4] * 2,
    };
    return { elements, kinds, globals };
  };

  CI.INITIAL_PALETTE = INITIAL;
})(window);
