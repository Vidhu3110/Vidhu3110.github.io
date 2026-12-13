// Scroll reveals for the readme half of the page.
// Blocks marked [data-reveal] are painted top-down in scanline steps (CSS clip-path);
// headings marked [data-scramble] decode from Devanagari noise into their real text.
// Screen readers always get the real heading text from a visually hidden copy.

import { addTick } from './ticker.js';
import { clamp } from './env.js';
import { renderScramble } from './boot.js';

export function initReveal({ reduced }) {
  const blocks = document.querySelectorAll('[data-reveal]');
  const headings = document.querySelectorAll('[data-scramble]');

  // Split each heading into an accessible copy and a decorative, animatable copy.
  const visuals = new Map();
  headings.forEach((heading) => {
    const text = heading.textContent.trim();
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    visual.textContent = text;
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = text;
    heading.replaceChildren(sr, visual);
    visuals.set(heading, { visual, text });
  });

  if (reduced || !('IntersectionObserver' in window)) {
    blocks.forEach((el) => el.classList.add('is-in'));
    return;
  }

  document.documentElement.classList.add('reveal-ready');

  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      el.classList.add('is-in');
      io.unobserve(el);
      const v = visuals.get(el);
      if (v) decode(v);
    }
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });

  blocks.forEach((el) => io.observe(el));
}

function decode({ visual, text }) {
  const duration = 0.45 + text.length * 0.025;
  let t = 0;
  let bucket = -1;
  addTick((dt) => {
    t += dt;
    const p = clamp(t / duration, 0, 1);
    const b = Math.floor(t * 24);
    if (b !== bucket || p >= 1) {
      bucket = b;
      renderScramble(visual, text, p);
    }
    return p < 1;
  });
}
