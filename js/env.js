// Shared helpers: media queries, math, glyphs and a tiny DOM builder.

export const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
export const finePointerQuery = matchMedia('(hover: hover) and (pointer: fine)');
export const isReduced = () => reducedQuery.matches;

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Frame-rate independent exponential smoothing toward a target. */
export const damp = (current, target, lambda, dt) => lerp(current, target, 1 - Math.exp(-lambda * dt));

// The rain alphabet: Devanagari vowels and consonants, Devanagari digits, and binary.
export const GLYPHS = Array.from('अआइईउऊएऐओऔकखगघचछजझटठडढतथदधनपफबभमयरलवशसह०१२३४५६७८९01');
export const randomGlyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

/**
 * h('p', { class: 'x', onclick: fn }, 'text', node, [more])
 * Strings become text nodes, so content is never parsed as HTML.
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null || value === false) continue;
      if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
      else if (key === 'class') el.className = value;
      else if (key === 'dataset') Object.assign(el.dataset, value);
      else el.setAttribute(key, value === true ? '' : value);
    }
  }
  append(el, children);
  return el;
}

function append(parent, children) {
  for (const child of children) {
    if (child == null || child === false) continue;
    if (Array.isArray(child)) append(parent, child);
    else parent.append(child instanceof Node ? child : String(child));
  }
}
