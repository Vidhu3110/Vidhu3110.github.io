// Hero orchestration: sizing, visibility, pointer input, adaptive quality, and the
// WebGL-or-2D decision. Only ticks while the hero is on screen and the tab is visible.

import { addTick, removeTick } from './ticker.js';
import { createRain } from './rain.js';
import { createCRT } from './crt-gl.js';
import { THEMES, currentTheme } from './theme.js';
import { damp, clamp, reducedQuery } from './env.js';

const MAX_DPR = 2;
const MAX_PIXELS = 3.4e6; // keep giant monitors from running a 4K fragment shader every frame

export function initHero(hero) {
  const glCanvas = hero.querySelector('.hero__gl');
  const rainCanvas = document.createElement('canvas');
  const rain = createRain(rainCanvas);

  let reduced = reducedQuery.matches;
  let cssW = 0;
  let cssH = 0;
  let scale = 1;
  let quality = 1;
  let time = 0;
  let glitch = 0;
  let glitchHold = 0;
  let nextAmbient = 4 + Math.random() * 6;
  let inView = true;
  let visible = !document.hidden;
  let running = false;
  let slowFrames = 0;
  let sized = false;

  let crt = createCRT(glCanvas, rainCanvas, { onLost: () => useFallback() });
  let display = glCanvas;

  function useFallback() {
    crt = null;
    rainCanvas.className = glCanvas.className;
    rainCanvas.setAttribute('aria-hidden', 'true');
    if (glCanvas.isConnected) glCanvas.replaceWith(rainCanvas);
    display = rainCanvas;
    rain.setColorMode(true, THEMES[currentTheme()]);
    rain.clear();
    hero.dataset.renderer = '2d';
    if (sized) rain.prefill(reduced ? 4 : 1);
  }

  if (crt) {
    crt.setColors(THEMES[currentTheme()]);
    hero.dataset.renderer = 'webgl';
  } else {
    useFallback();
  }

  const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, s: 0, target: 0, cssX: -1e4, cssY: -1e4, touch: false };
  const ripples = [];

  function applySize() {
    if (!cssW || !cssH) return;
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    scale = Math.min(dpr, Math.sqrt(MAX_PIXELS / (cssW * cssH))) * quality;
    scale = Math.max(scale, 0.5);
    rain.resize(cssW, cssH, scale);
    if (crt) crt.resize(Math.round(cssW * scale), Math.round(cssH * scale));
    rain.prefill(reduced ? 4 : 2.5);
    sized = true;
    if (reduced) renderStill();
  }

  function frameState() {
    return {
      time: time % 600,
      motion: reduced ? 0 : 1,
      scale,
      pointer: [pointer.x, pointer.y, pointer.s],
      ripples,
      glitch,
    };
  }

  function renderStill() {
    if (!sized) return;
    if (crt) crt.render({ ...frameState(), pointer: [0.5, 0.5, 0], ripples: [], glitch: 0, time: 12.3 });
  }

  function tick(dt) {
    if (!sized) return;
    time += dt;

    // pointer smoothing; touch lens fades out after the finger lifts
    pointer.x = damp(pointer.x, pointer.tx, 14, dt);
    pointer.y = damp(pointer.y, pointer.ty, 14, dt);
    pointer.s = damp(pointer.s, pointer.target, 6, dt);

    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].age += dt;
      if (ripples[i].age > 2.2) ripples.splice(i, 1);
    }

    // ambient micro-glitches, plus bigger ones requested by the terminal
    nextAmbient -= dt;
    if (nextAmbient <= 0) {
      glitchHold = Math.max(glitchHold, 0.12);
      glitch = Math.max(glitch, 0.35);
      nextAmbient = 5 + Math.random() * 9;
    }
    if (glitchHold > 0) glitchHold -= dt;
    else glitch = damp(glitch, 0, 5, dt);
    rain.boost = 1 + glitch * 2.5;

    rain.setPointer(pointer.cssX, pointer.cssY, pointer.target > 0);
    rain.step(dt);
    if (crt) crt.render(frameState());

    // adaptive quality: if we keep missing ~40fps, render fewer pixels (never below half)
    if (dt > 1 / 40) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 2);
    if (slowFrames > 90 && quality > 0.55) {
      quality *= 0.8;
      slowFrames = 0;
      applySize();
    }
  }

  function update() {
    const should = !reduced && inView && visible;
    if (should && !running) {
      running = true;
      addTick(tick);
    } else if (!should && running) {
      running = false;
      removeTick(tick);
    }
  }

  // --- sizing & visibility -------------------------------------------------
  new ResizeObserver(([entry]) => {
    // border box: the canvas is absolutely positioned over the hero's padding box
    const box = entry.borderBoxSize?.[0];
    cssW = Math.round(box ? box.inlineSize : hero.offsetWidth);
    cssH = Math.round(box ? box.blockSize : hero.offsetHeight);
    applySize();
  }).observe(hero);

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    update();
  }).observe(hero);

  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    update();
  });

  reducedQuery.addEventListener('change', (e) => {
    reduced = e.matches;
    if (reduced) {
      pointer.target = 0;
      rain.prefill(1);
      renderStill();
    }
    update();
  });

  // --- pointer: lens, parting rain, ripples -----------------------------------
  function toLocal(e) {
    // The hero starts at the top of the document, so page coordinates are hero coordinates.
    pointer.cssX = e.clientX;
    pointer.cssY = e.clientY + window.scrollY;
    pointer.tx = clamp(pointer.cssX / (cssW || 1), 0, 1);
    pointer.ty = clamp(1 - pointer.cssY / (cssH || 1), 0, 1);
  }

  hero.addEventListener('pointermove', (e) => {
    if (reduced) return;
    toLocal(e);
    pointer.touch = e.pointerType !== 'mouse';
    pointer.target = 1;
  }, { passive: true });

  hero.addEventListener('pointerdown', (e) => {
    if (reduced) return;
    toLocal(e);
    pointer.x = pointer.tx;
    pointer.y = pointer.ty;
    pointer.target = 1;
    ripples.unshift({ x: pointer.tx, y: pointer.ty, age: 0, strength: 1 });
    if (ripples.length > 4) ripples.length = 4;
  }, { passive: true });

  const release = (e) => {
    if (e.pointerType !== 'mouse') pointer.target = 0;
  };
  hero.addEventListener('pointerup', release, { passive: true });
  hero.addEventListener('pointercancel', release, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer.target = 0; }, { passive: true });

  // --- theme ------------------------------------------------------------------
  window.addEventListener('vs:theme', (e) => {
    const theme = e.detail;
    if (crt) crt.setColors(theme);
    else rain.setColorMode(true, theme);
    if (!crt) rain.clear();
    if (reduced) {
      rain.prefill(3);
      renderStill();
    }
    pulse(0.8, 0.18);
  });

  /** A glitch burst. amount 0..1, hold in seconds before it decays. */
  function pulse(amount = 1, hold = 0.6) {
    if (reduced) return;
    glitch = Math.max(glitch, amount);
    glitchHold = Math.max(glitchHold, hold);
  }

  update();
  return { glitch: pulse, get renderer() { return display === glCanvas ? 'webgl' : '2d'; } };
}
