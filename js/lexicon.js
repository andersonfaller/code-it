/* code·it — lexicon: the prompt → a deterministic sequence of nodes for the chain.
   Each word becomes one node; each line of text becomes a branch. Every seed is a hash
   of the text before it, so the same text always yields the same drawing.          */
(function (G) {
  'use strict';
  const CI = G.CI;
  const { clamp, mix32, fnvStep, FNV0, COLOR_NAMES } = CI;

  const ANY = ['red', 'vermilion', 'orange', 'yellow', 'green', 'leaf', 'teal', 'blue', 'sky', 'violet', 'pink'];
  const GREENS = ['green', 'leaf', 'teal'];

  /* motif metadata: base radius (×u), orientation, connection style, colour choices */
  const M = (r, orient, conn, c1, c2) => ({ r, orient, conn, c1, c2: c2 || ANY });
  const META = {
    flower: M(28, 'grow', 'stem', ['red', 'pink', 'violet', 'orange', 'blue', 'vermilion'], ['yellow', 'white']),
    tree: M(40, 'lean', 'stem', GREENS, ['red', 'orange', 'yellow']),
    leaf: M(24, 'grow', 'stem', GREENS),
    fern: M(32, 'grow', 'stem', GREENS),
    cactus: M(32, 'lean', 'stem', GREENS, ['pink', 'red', 'yellow']),
    vine: M(16, 'grow', 'vine', GREENS),
    sunflower: M(32, 'grow', 'stem', ['yellow', 'orange'], ['brown']),
    mushroom: M(28, 'lean', 'plain', ['red', 'vermilion', 'violet', 'orange'], ['white']),
    root: M(20, 'grow', 'root', ['brown', 'orange']),
    fire: M(28, 'lean', 'zigzag', ['red', 'vermilion'], ['yellow', 'orange']),
    sun: M(32, 'up', 'plain', ['yellow', 'orange'], ['orange', 'red']),
    moon: M(26, 'up', 'dot', ['yellow', 'white', 'sky']),
    star: M(20, 'up', 'dot', ['yellow', 'orange', 'pink']),
    planet: M(28, 'up', 'dot', ['orange', 'violet', 'teal', 'pink'], ['yellow', 'sky', 'white']),
    cloud: M(32, 'up', 'dash', ['white']),
    rain: M(32, 'up', 'wave', ['white'], ['blue', 'sky']),
    lightning: M(26, 'up', 'zigzag', ['yellow']),
    wind: M(26, 'up', 'dash', ['sky', 'teal']),
    wave: M(30, 'up', 'wave', ['blue', 'sky', 'teal']),
    drop: M(18, 'up', 'wave', ['sky', 'blue']),
    fish: M(26, 'up', 'wave', ['orange', 'sky', 'red', 'teal'], ['yellow', 'white']),
    bird: M(22, 'up', 'dash', ['red', 'blue', 'yellow', 'teal', 'pink'], ['orange']),
    butterfly: M(28, 'up', 'dash', ['orange', 'blue', 'pink', 'violet', 'yellow'], ['yellow', 'sky', 'pink', 'white']),
    spiral: M(24, 'up', 'plain', ANY),
    eye: M(28, 'up', 'plain', ['blue', 'teal', 'green', 'violet', 'brown']),
    mandala: M(30, 'up', 'plain', ANY),
    crystal: M(26, 'up', 'plain', ['sky', 'blue', 'teal']),
    mountain: M(40, 'up', 'plain', ['blue', 'violet', 'teal', 'green'], ['white']),
    heart: M(22, 'up', 'plain', ['red', 'pink']),
    // geometric primitives for every other word
    circle: M(20, 'grow', 'plain', ANY), ring: M(20, 'grow', 'plain', ANY), triangle: M(22, 'grow', 'plain', ANY),
    square: M(19, 'grow', 'plain', ANY), half: M(22, 'grow', 'plain', ANY), arch: M(22, 'grow', 'plain', ANY),
    dots: M(20, 'grow', 'plain', ANY), lens: M(22, 'grow', 'plain', ANY), quarter: M(22, 'grow', 'plain', ANY),
    capsule: M(20, 'grow', 'plain', ANY), cross: M(16, 'grow', 'plain', ANY), beads: M(16, 'grow', 'plain', ANY),
    dot: M(7, 'up', 'plain', ['ink']),
  };
  const GENERIC = ['circle', 'circle', 'ring', 'triangle', 'square', 'half', 'arch', 'dots', 'lens', 'quarter',
    'capsule', 'leaf', 'drop', 'star', 'flower', 'circle', 'half'];

  /* vocabulary (english + português, sem acentos) */
  const K = Object.create(null);
  const def = (type, words) => words.split(' ').forEach((w) => (K[w] = type));
  def('flower', 'flower flowers flor flores rose rosa rosas lotus petal petala petalas daisy margarida tulip tulipa');
  def('tree', 'tree trees arvore arvores oak carvalho pine pinheiro ipe forest floresta mata bosque woods jungle selva');
  def('leaf', 'leaf leaves folha folhas grass grama erva if else');
  def('fern', 'fern ferns samambaia feto');
  def('cactus', 'cactus cacto cactos');
  def('vine', 'vine vines vinha cipo hera ivy liana trepadeira grow crescer');
  def('sunflower', 'sunflower girassol seed seeds semente sementes bloom');
  def('mushroom', 'mushroom mushrooms cogumelo cogumelos fungo fungi');
  def('root', 'root roots raiz raizes earth terra');
  def('fire', 'fire fogo flame chama chamas');
  def('sun', 'sun sol solar day dia true');
  def('moon', 'moon lua lunar night noite false');
  def('star', 'star stars estrela estrelas');
  def('planet', 'planet planeta cosmos space espaco galaxy galaxia universe universo saturn saturno');
  def('cloud', 'cloud clouds nuvem nuvens sky ceu');
  def('rain', 'rain chuva garoa storm tempestade');
  def('lightning', 'lightning raio raios thunder trovao');
  def('wind', 'wind vento breeze brisa flow fluxo breath sopro');
  def('wave', 'wave waves onda ondas sea mar ocean oceano river rio water agua lake lago');
  def('drop', 'drop gota gotas dew orvalho tear lagrima return');
  def('fish', 'fish peixe peixes');
  def('bird', 'bird birds passaro passaros ave aves');
  def('butterfly', 'butterfly butterflies borboleta borboletas moth mariposa');
  def('spiral', 'spiral espiral shell concha caracol snail nautilus for while');
  def('eye', 'eye eyes olho olhos vision visao null void');
  def('mandala', 'mandala om chakra yantra function func def fn');
  def('crystal', 'crystal cristal ice gelo snow neve frost geada class');
  def('mountain', 'mountain mountains montanha montanhas hill colina morro serra');
  def('heart', 'heart coracao love amor');
  const CMD = Object.create(null);
  'repeat repetir loop'.split(' ').forEach((w) => (CMD[w] = 'repeat'));
  'clear limpar'.split(' ').forEach((w) => (CMD[w] = 'clear'));

  // a few punctuation marks leave small accents on the chain; other symbols stay quiet
  const SYM = {
    '.': ['dot', 1], '*': ['star', 0.45], '!': ['drop', 0.6], '?': ['spiral', 0.5], '~': ['wave', 0.45],
  };

  const isLetter = (c) => /[\p{L}_]/u.test(c);
  const isWordChar = (c) => /[\p{L}\p{N}_]/u.test(c);
  const isDigit = (c) => c >= '0' && c <= '9';
  const normalize = (w) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const firstNumber = (s) => { const m = s.match(/-?\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; };
  const colorIndex = (name) => COLOR_NAMES.indexOf(name);
  const MAX_NODES = 240;

  CI.META = META;

  CI.parse = function (text) {
    const n = text.length;
    const kinds = new Uint8Array(n);
    const colors = new Int8Array(n).fill(-1);
    const prefix = new Uint32Array(n + 1);
    prefix[0] = FNV0;
    for (let i = 0; i < n; i++) prefix[i + 1] = fnvStep(prefix[i], text.charCodeAt(i));

    let nodes = [], lastGroup = [], line = 0, lineAt = 0, ordinal = 0;
    const lineOf = (i) => { for (; lineAt < i; lineAt++) if (text.charCodeAt(lineAt) === 10) line++; return line; };

    function add(type, start, end, opts) {
      if (nodes.length >= MAX_NODES) return null;
      const meta = META[type];
      const seed = mix32(prefix[end] ^ Math.imul(++ordinal, 0x9e3779b9) ^ CI.hash32(type));
      const R = CI.rng(seed ^ 0x27d4eb2f);
      const node = {
        type, seed, idx: start, end, line: lineOf(start),
        key: start + ':' + type + ':' + seed,
        n: opts.n === undefined || opts.n === null ? null : opts.n,
        scale: opts.scale || 1,
        orient: meta.orient, conn: meta.conn, baseR: meta.r,
        c1: R.pick(meta.c1), c2: null, accent: !!opts.accent,
      };
      do node.c2 = R.pick(meta.c2); while (node.c2 === node.c1 && meta.c2.length > 1);
      nodes.push(node);
      return node;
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
          if (close !== -1 && (nl === -1 || close < nl)) { arg = firstNumber(text.slice(j + 1, close)); end = close + 1; }
          else if (nl !== -1) { arg = firstNumber(text.slice(j + 1, nl)); end = nl; }
          else { complete = false; end = n; }
        }
        const word = normalize(text.slice(i, j));
        const type = K[word], cmd = CMD[word];
        if (!complete) {
          kinds.fill(type || cmd ? 6 : 0, i, end);
        } else if (cmd) {
          kinds.fill(2, i, j);
          if (end > j) kinds.fill(3, j, end);
          if (cmd === 'clear') { nodes = []; lastGroup = []; }
          else {
            const times = clamp(arg === null ? 3 : Math.round(arg), 1, 12), group = [];
            for (let k = 0; k < times; k++) {
              for (const src of lastGroup) {
                const nd = add(src.type, i, end, { n: src.n, scale: src.scale, accent: src.accent });
                if (nd) group.push(nd);
              }
            }
          }
        } else {
          const t = type || GENERIC[CI.hash32(word) % GENERIC.length];
          const scale = type ? 1 : 0.75 + Math.min(1, word.length / 10) * 0.55;
          const nd = add(t, i, end, { n: arg, scale });
          lastGroup = nd ? [nd] : [];
          kinds.fill(type ? 1 : 7, i, j);
          if (end > j) kinds.fill(3, j, end);
          if (nd) colors.fill(colorIndex(nd.c1), i, j);
        }
        i = end;
        continue;
      }
      if (isDigit(ch)) {
        let j = i + 1;
        while (j < n && (isDigit(text[j]) || (text[j] === '.' && j + 1 < n && isDigit(text[j + 1])))) j++;
        kinds.fill(3, i, j);
        if (j < n) {
          const v = parseFloat(text.slice(i, j));
          const nd = add('beads', i, j, { n: clamp(Math.round(v), 1, 12) });
          lastGroup = nd ? [nd] : [];
          if (nd) colors.fill(colorIndex(nd.c1), i, j);
        }
        i = j;
        continue;
      }
      const s = SYM[ch];
      if (s) {
        kinds[i] = 4;
        const nd = add(s[0], i, i + 1, { scale: s[1], accent: true });
        if (nd) colors[i] = colorIndex(nd.c1);
      }
      i++;
    }
    return { nodes, kinds, colors };
  };
})(window);
