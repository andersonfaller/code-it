/* code·it — core: shared helpers and the four themes. */
(function (G) {
  'use strict';
  const CI = (G.CI = G.CI || {});

  CI.clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  CI.lerp = (a, b, t) => a + (b - a) * t;
  CI.TAU = Math.PI * 2;
  CI.FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", "DejaVu Sans Mono", monospace';

  const SOL = {
    yellow: '#b58900', orange: '#cb4b16', red: '#dc322f', magenta: '#d33682',
    violet: '#6c71c4', blue: '#268bd2', cyan: '#2aa198', green: '#859900',
  };
  const solTokens = {
    kw: SOL.green, lit: SOL.violet, num: SOL.magenta, str: SOL.cyan, fn: SOL.blue, lib: SOL.yellow,
    res: SOL.blue, err: SOL.red, warn: SOL.orange,
    palette: [SOL.blue, SOL.red, SOL.green, SOL.orange, SOL.violet, SOL.cyan, SOL.magenta, SOL.yellow],
    flash: [SOL.red, SOL.blue, SOL.yellow, SOL.green, SOL.magenta, SOL.orange, SOL.violet, SOL.cyan],
  };

  /* every colour the page uses, per theme */
  CI.THEMES = {
    claro: {
      label: 'claro', dark: false,
      bg: '#f7f3ea', text: '#22211e', muted: '#9a9383', com: '#aaa395', op: '#6b665b',
      kw: '#b4233c', lit: '#7b3fb5', num: '#1f5fbf', str: '#2f8a3a', fn: '#c25e00', lib: '#0f7c8a',
      res: '#1f5fbf', err: '#c62828', warn: '#b86e00',
      caret: '#22211e', sel: 'rgba(31,95,191,0.18)', rule: '#ddd5c4', panel: '#fffdf8',
      grid: '#ebe4d6', axis: '#8f897b', match: 'rgba(196,94,0,0.22)',
      palette: ['#1f5fbf', '#d1362f', '#2f8a3a', '#e08a00', '#7b3fb5', '#0f8a8a', '#d94f9c', '#6b4f2a'],
      flash: ['#d1362f', '#1f5fbf', '#e0a100', '#2f8a3a', '#d94f9c', '#e06a00', '#7b3fb5', '#0f8a8a'],
    },
    escuro: {
      label: 'escuro', dark: true,
      bg: '#15161a', text: '#e8e5dc', muted: '#76756e', com: '#62636b', op: '#aaa79d',
      kw: '#ff6b81', lit: '#c39bff', num: '#7cb7ff', str: '#9be08a', fn: '#ffb454', lib: '#5fd4d4',
      res: '#8fd3ff', err: '#ff6b6b', warn: '#ffb454',
      caret: '#f2efe6', sel: 'rgba(124,183,255,0.24)', rule: '#2d2f36', panel: '#1b1c21',
      grid: '#26282e', axis: '#7b7a73', match: 'rgba(255,180,84,0.25)',
      palette: ['#7cb7ff', '#ff6b6b', '#9be08a', '#ffb454', '#c39bff', '#5fd4d4', '#ff8fd0', '#d8c08a'],
      flash: ['#ff6b81', '#7cb7ff', '#ffd25e', '#9be08a', '#ff8fd0', '#ffb454', '#c39bff', '#5fd4d4'],
    },
    'solarized claro': Object.assign({
      label: 'solarized claro', dark: false,
      bg: '#fdf6e3', text: '#586e75', muted: '#93a1a1', com: '#93a1a1', op: '#657b83',
      caret: '#073642', sel: 'rgba(38,139,210,0.18)', rule: '#e6dec6', panel: '#fffbef',
      grid: '#eee8d5', axis: '#93a1a1', match: 'rgba(181,137,0,0.25)',
    }, solTokens),
    'solarized escuro': Object.assign({
      label: 'solarized escuro', dark: true,
      bg: '#002b36', text: '#93a1a1', muted: '#5b7279', com: '#586e75', op: '#839496',
      caret: '#eee8d5', sel: 'rgba(38,139,210,0.3)', rule: '#0b4150', panel: '#03313d',
      grid: '#0a3c48', axis: '#657b83', match: 'rgba(181,137,0,0.3)',
    }, solTokens),
  };
  CI.THEME_ORDER = ['claro', 'escuro', 'solarized claro', 'solarized escuro'];

  /* text <-> url-safe base64 (the code lives in the address, so a link reopens it) */
  CI.encode = (s) => {
    const b = new TextEncoder().encode(s);
    let bin = '';
    for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  CI.decode = (s) => {
    try {
      const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
      const b = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(b);
    } catch (e) { return null; }
  };
})(window);
