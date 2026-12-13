// Devanagari matrix rain, simulated on a 2D canvas.
//
// In WebGL mode the canvas stays offscreen and is drawn in greyscale (white heads, grey trails);
// the CRT shader tints it. In fallback mode the same canvas is put on the page and drawn in the
// theme colours directly.
//
// Trails are made the classic way: each frame paints a translucent background over everything,
// then each column draws only its new head glyph. The pointer acts like a stone in a stream:
// heads that would land inside its radius are pushed sideways to the rim, so the rain parts.

import { GLYPHS, damp } from './env.js';

const FONT_STACK = "'Nirmala UI','Kohinoor Devanagari','Devanagari Sangam MN','Noto Sans Devanagari',Mangal,sans-serif";

export function createRain(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let w = 1;
  let h = 1;
  let scale = 1;
  let cell = 18;
  let rows = 1;
  let columns = [];
  let colorMode = false;
  let colors = { bg: '#000', trail: '#a8a8a8', head: '#ffffff', fade: '0,0,0' };
  let speedBoost = 1;

  // The "stone" around the pointer, in canvas pixels.
  const stone = { x: -1e5, y: -1e5, r: 0, target: 0 };

  function spawn(fresh) {
    return {
      y: fresh ? -Math.random() * rows * 0.9 : -Math.random() * 6,
      row: null,
      speed: 6 + Math.random() * 14, // rows per second
      prev: null,
      hot: Math.random() < 0.14, // some columns run brighter
    };
  }

  function setFont() {
    ctx.font = `${Math.round(cell * 0.86)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
  }

  function clear() {
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, w, h);
  }

  function resize(cssW, cssH, renderScale) {
    scale = renderScale;
    w = Math.max(1, Math.round(cssW * scale));
    h = Math.max(1, Math.round(cssH * scale));
    canvas.width = w; // also resets the context state
    canvas.height = h;
    cell = Math.round((cssW < 640 ? 15 : 18) * scale);
    rows = Math.ceil(h / cell);
    const count = Math.ceil(w / cell) + 1;
    columns = Array.from({ length: count }, (_, i) => columns[i] || spawn(true));
    for (const c of columns) c.prev = null;
    setFont();
    clear();
  }

  function deflect(x, y) {
    if (stone.r < 1) return x;
    const dx = x - stone.x;
    const dy = y - stone.y;
    const r2 = stone.r * stone.r;
    if (dx * dx + dy * dy >= r2) return x;
    // push the glyph out to the rim, keeping its row: water flowing around a stone
    const side = dx >= 0 ? 1 : -1;
    return stone.x + side * Math.sqrt(Math.max(0, r2 - dy * dy));
  }

  function drawHead(i, c) {
    // Repaint the previous head in trail colour so only the newest glyph is white-hot.
    if (c.prev) {
      ctx.fillStyle = colors.trail;
      ctx.fillText(c.prev.g, c.prev.x, c.prev.y);
    }
    const y = c.row * cell + cell * 0.5;
    const x = deflect(i * cell + cell * 0.5, y);
    const g = GLYPHS[(Math.random() * GLYPHS.length) | 0];
    ctx.fillStyle = colors.head;
    ctx.globalAlpha = c.hot ? 1 : 0.88;
    ctx.fillText(g, x, y);
    ctx.globalAlpha = 1;
    c.prev = { g, x, y };
  }

  function step(dt) {
    stone.r = damp(stone.r, stone.target, 7, dt);

    // Fade everything a little; alpha scaled by dt so trail length is frame-rate independent.
    const fade = 1 - Math.pow(1 - (colorMode ? 0.08 : 0.055), dt * 60);
    ctx.fillStyle = `rgba(${colors.fade},${fade.toFixed(4)})`;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < columns.length; i++) {
      const c = columns[i];
      c.y += c.speed * speedBoost * dt;
      const row = Math.floor(c.y);
      if (c.row === null) c.row = row - 1;
      let guard = 0;
      while (c.row < row && guard++ < 3) {
        c.row++;
        if (c.row >= 0 && c.row <= rows) drawHead(i, c);
      }
      c.row = row;
      if (row > rows + 4 && Math.random() < dt * 3) columns[i] = spawn(false);
    }

    // A few glyphs mutate inside existing trails, so the rain shimmers instead of just scrolling.
    const mutations = Math.round(columns.length * 0.5 * dt * 6);
    ctx.fillStyle = colors.trail;
    for (let k = 0; k < mutations; k++) {
      const i = (Math.random() * columns.length) | 0;
      const c = columns[i];
      if (!c.row || c.row < 2) continue;
      const r = c.row - 1 - ((Math.random() * Math.min(c.row, 18)) | 0);
      if (r < 0) continue;
      const x = i * cell + cell * 0.5;
      const y = r * cell + cell * 0.5;
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = colors.bg;
      ctx.fillRect(x - cell * 0.5, y - cell * 0.5, cell, cell);
      ctx.fillStyle = colors.trail;
      ctx.globalAlpha = 0.5;
      ctx.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], deflect(x, y), y);
    }
    ctx.globalAlpha = 1;
  }

  /** Run the simulation forward without showing it, so the screen starts full. */
  function prefill(seconds = 3) {
    const dt = 1 / 30;
    for (let t = 0; t < seconds; t += dt) step(dt);
  }

  /** Pointer in CSS pixels relative to the hero; active=false lets the stone dissolve. */
  function setPointer(x, y, active) {
    stone.x = x * scale;
    stone.y = y * scale;
    stone.target = active ? Math.min(110, Math.max(70, w / scale * 0.07)) * scale : 0;
  }

  function setColorMode(enabled, theme) {
    colorMode = enabled;
    if (!colorMode) {
      colors = { bg: '#000', trail: '#a8a8a8', head: '#ffffff', fade: '0,0,0' };
    } else if (theme) {
      const rgb = (a) => `rgb(${a.join(',')})`;
      // no shader to threshold and glow in fallback mode, so keep trails dimmer and shorter
      colors = { bg: rgb(theme.bg), trail: `rgba(${theme.fg.join(',')},0.5)`, head: rgb(theme.bright), fade: theme.bg.join(',') };
    }
  }

  return {
    canvas,
    resize,
    step,
    prefill,
    clear,
    setPointer,
    setColorMode,
    set boost(v) { speedBoost = v; },
    get colorMode() { return colorMode; },
  };
}
