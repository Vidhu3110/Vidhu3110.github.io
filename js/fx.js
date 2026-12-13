// Pointer polish: the block cursor, magnetic buttons and 3D-tilting CRT monitors.
// Fine pointers only, never with reduced motion. All of it shares one ticker callback that
// unsubscribes itself as soon as everything has settled. Geometry is read on pointerenter
// (and after scrolls), never inside the per-frame write path.

import { addTick } from './ticker.js';
import { damp, finePointerQuery } from './env.js';

const INTERACTIVE = 'a, button, [role="button"], summary';

export function initFx({ reduced }) {
  const root = document.documentElement;
  const api = {
    melt() {
      if (reduced) return;
      const hero = document.querySelector('.hero');
      hero.classList.remove('is-melting');
      void hero.offsetWidth; // restart the animation (one deliberate reflow, on demand only)
      hero.classList.add('is-melting');
      setTimeout(() => hero.classList.remove('is-melting'), 900);
    },
  };
  if (reduced || !finePointerQuery.matches) return api;

  const cursor = document.querySelector('.cursor');
  root.classList.add('has-cursor');

  const cur = { x: -100, y: -100, tx: -100, ty: -100, w: 10, h: 18, tw: 10, th: 18, seen: false };
  let hovered = null; // { el, rect }
  let idleTimer = 0;
  let running = false;

  const magnets = new Map(); // el -> state
  const tilts = new Map();

  function wake() {
    if (running) return;
    running = true;
    addTick(tick);
  }

  // ---- cursor ---------------------------------------------------------------
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    cur.tx = e.clientX;
    cur.ty = e.clientY;
    if (!cur.seen) {
      cur.seen = true;
      cur.x = cur.tx;
      cur.y = cur.ty;
    }
    cursor.classList.remove('is-idle', 'is-off');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => cursor.classList.add('is-idle'), 900);
    wake();
  }, { passive: true });

  document.addEventListener('pointerleave', () => cursor.classList.add('is-off'));
  document.addEventListener('pointerenter', () => cursor.classList.remove('is-off'));

  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest?.(INTERACTIVE);
    if (!el || el === hovered?.el) return;
    hovered = { el, rect: el.getBoundingClientRect() };
    wake();
  });
  document.addEventListener('pointerout', (e) => {
    if (!hovered) return;
    const to = e.relatedTarget;
    if (to && hovered.el.contains(to)) return;
    hovered = null;
    wake();
  });
  window.addEventListener('scroll', () => {
    if (hovered) hovered.stale = true;
  }, { passive: true });

  // ---- magnetic buttons -------------------------------------------------------
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const s = { x: 0, y: 0, tx: 0, ty: 0, rect: null };
    magnets.set(el, s);
    el.addEventListener('pointerenter', () => {
      // measure without our own offset applied
      const r = el.getBoundingClientRect();
      s.rect = { cx: r.left + r.width / 2 - s.x, cy: r.top + r.height / 2 - s.y, w: r.width, h: r.height };
    });
    el.addEventListener('pointermove', (e) => {
      if (!s.rect) return;
      const pull = 0.28;
      s.tx = Math.max(-14, Math.min(14, (e.clientX - s.rect.cx) * pull));
      s.ty = Math.max(-10, Math.min(10, (e.clientY - s.rect.cy) * pull));
      wake();
    });
    el.addEventListener('pointerleave', () => {
      s.tx = 0;
      s.ty = 0;
      s.rect = null;
      wake();
    });
  });

  // ---- tilting monitors ---------------------------------------------------------
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    const s = { rx: 0, ry: 0, trx: 0, try: 0, gx: 30, gy: 20, tgx: 30, tgy: 20, rect: null };
    tilts.set(el, s);
    el.addEventListener('pointerenter', () => { s.rect = el.getBoundingClientRect(); });
    el.addEventListener('pointermove', (e) => {
      if (!s.rect) s.rect = el.getBoundingClientRect();
      const px = (e.clientX - s.rect.left) / s.rect.width - 0.5;
      const py = (e.clientY - s.rect.top) / s.rect.height - 0.5;
      s.try = px * 14;
      s.trx = -py * 10;
      s.tgx = (px + 0.5) * 100;
      s.tgy = (py + 0.5) * 100;
      wake();
    });
    el.addEventListener('pointerleave', () => {
      s.trx = 0;
      s.try = 0;
      s.tgx = 30;
      s.tgy = 20;
      s.rect = null;
      wake();
    });
  });

  // ---- one tick for everything ----------------------------------------------------
  function tick(dt) {
    let busy = false;

    // reads first
    if (hovered?.stale) {
      hovered.rect = hovered.el.getBoundingClientRect();
      hovered.stale = false;
    }

    // cursor: a character cell normally; wraps the hovered control like a selection
    if (hovered) {
      const m = magnets.get(hovered.el);
      const r = hovered.rect;
      const ox = m ? m.x : 0;
      const oy = m ? m.y : 0;
      cur.tw = r.width + 10;
      cur.th = r.height + 8;
      cur.goalX = r.left - 5 + ox;
      cur.goalY = r.top - 4 + oy;
    } else {
      cur.tw = 10;
      cur.th = 18;
      cur.goalX = cur.tx;
      cur.goalY = cur.ty - 9;
    }
    const speed = hovered ? 18 : 30;
    cur.x = damp(cur.x, cur.goalX, speed, dt);
    cur.y = damp(cur.y, cur.goalY, speed, dt);
    cur.w = damp(cur.w, cur.tw, 20, dt);
    cur.h = damp(cur.h, cur.th, 20, dt);
    if (Math.abs(cur.x - cur.goalX) + Math.abs(cur.y - cur.goalY) + Math.abs(cur.w - cur.tw) + Math.abs(cur.h - cur.th) > 0.3) busy = true;

    // writes
    const wrap = Boolean(hovered);
    if (wrap !== cur.wrap) {
      cur.wrap = wrap;
      cursor.classList.toggle('is-wrap', wrap);
    }
    cursor.style.transform = `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0)`;
    cursor.style.width = `${cur.w.toFixed(1)}px`;
    cursor.style.height = `${cur.h.toFixed(1)}px`;

    for (const [el, s] of magnets) {
      s.x = damp(s.x, s.tx, 12, dt);
      s.y = damp(s.y, s.ty, 12, dt);
      if (Math.abs(s.x - s.tx) + Math.abs(s.y - s.ty) > 0.05) busy = true;
      else if (s.tx === 0 && s.ty === 0) { s.x = 0; s.y = 0; }
      el.style.transform = s.x || s.y ? `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0)` : '';
    }

    for (const [el, s] of tilts) {
      s.rx = damp(s.rx, s.trx, 8, dt);
      s.ry = damp(s.ry, s.try, 8, dt);
      s.gx = damp(s.gx, s.tgx, 8, dt);
      s.gy = damp(s.gy, s.tgy, 8, dt);
      if (Math.abs(s.rx - s.trx) + Math.abs(s.ry - s.try) > 0.02) busy = true;
      el.style.setProperty('--rx', `${s.rx.toFixed(2)}deg`);
      el.style.setProperty('--ry', `${s.ry.toFixed(2)}deg`);
      el.style.setProperty('--gx', `${s.gx.toFixed(1)}%`);
      el.style.setProperty('--gy', `${s.gy.toFixed(1)}%`);
    }

    if (!busy) running = false;
    return busy;
  }

  return api;
}
