// Boot sequence: CRT power-on, a typed boot log, then the name decodes from Devanagari noise
// in its real hero position and the black screen falls away. Once per session; any key or
// click skips it. The whole thing is a pure function of elapsed time, driven by the ticker.

import { addTick, removeTick } from './ticker.js';
import { clamp, randomGlyph } from './env.js';

const LINES = [
  ['OK', 'phosphor warmed up'],
  ['OK', 'mounted /home/vidhu'],
  ['OK', 'whisper-hinglish.mlmodelc loaded'],
  ['OK', 'pyannote speaker models: core ml ready'],
  ['OK', 'secure enclave: day sealed'],
  ['OK', 'altiusoft: clarion, eklavya, talent-ai online'],
  ['OK', 'langfuse tracing attached'],
  ['WAIT', 'learning rust'],
];

const T = {
  lines: 0.55, // first log line starts
  gap: 0.19, // between lines
  type: 0.16, // typing time per line
  name: 2.35, // name starts decoding
  nameDur: 0.85,
  role: 3.05,
  roleDur: 0.45,
  out: 3.75, // overlay fades
  end: 4.35,
};

/** Scrambles `text` into `el` as fixed-width cells; `progress` 0..1 resolves left to right. */
export function renderScramble(el, text, progress) {
  const resolved = Math.floor(progress * (text.length + 1));
  if (progress >= 1) {
    if (el.textContent !== text || el.childElementCount) el.textContent = text;
    return;
  }
  const frag = document.createDocumentFragment();
  for (let i = 0; i < text.length; i++) {
    const span = document.createElement('span');
    const done = i < resolved || text[i] === ' ';
    span.className = done ? 'scr-ch' : 'scr-ch scr-ch--glyph';
    span.textContent = done ? text[i] : randomGlyph();
    frag.append(span);
  }
  el.replaceChildren(frag);
}

export function runBoot() {
  const root = document.documentElement;
  const overlay = document.getElementById('boot');
  if (!root.classList.contains('booting') || !overlay) {
    overlay?.remove();
    return Promise.resolve(false);
  }

  const log = overlay.querySelector('.boot__log');
  const parts = [...document.querySelectorAll('.hero__name .glitch')];
  const names = parts.map((p) => p.dataset.text);
  const role = document.querySelector('.hero__role');
  const roleText = role.textContent;
  role.textContent = '';

  const rows = LINES.map(([tag, text]) => {
    const row = document.createElement('span');
    row.className = 'boot__row';
    const tagEl = document.createElement('span');
    tagEl.className = tag === 'OK' ? 'ok' : 'wait';
    const textEl = document.createElement('span');
    row.append(tagEl, textEl, '\n');
    log.append(row);
    return { tag, text, tagEl, textEl, shown: -1 };
  });

  return new Promise((resolve) => {
    let t = 0;
    let lastScramble = -1;
    let finished = false;

    function render() {
      // boot log
      rows.forEach((row, i) => {
        const start = T.lines + i * T.gap;
        const k = clamp((t - start) / T.type, 0, 1);
        const n = t < start ? -1 : Math.round(k * row.text.length);
        if (n === row.shown) return;
        row.shown = n;
        if (n < 0) return;
        row.tagEl.textContent = k >= 1 ? (row.tag === 'OK' ? '[  OK  ] ' : '[ WAIT ] ') : '[      ] ';
        row.textEl.textContent = row.text.slice(0, n);
      });

      // name decode (re-randomise glyphs at ~20 Hz, not every frame)
      if (t >= T.name) {
        root.classList.add('boot-name');
        const p = clamp((t - T.name) / T.nameDur, 0, 1);
        const bucket = Math.floor(t * 20);
        if (bucket !== lastScramble || p >= 1) {
          lastScramble = bucket;
          parts.forEach((el, i) => renderScramble(el, names[i], clamp(p * 1.25 - i * 0.25, 0, 1)));
        }
      }

      // role line types out
      if (t >= T.role) {
        const k = clamp((t - T.role) / T.roleDur, 0, 1);
        const text = roleText.slice(0, Math.round(k * roleText.length));
        if (role.textContent !== text) role.textContent = text;
      }

      if (t >= T.out) root.classList.add('boot-out');
    }

    function finish() {
      if (finished) return;
      finished = true;
      removeTick(tick);
      window.removeEventListener('keydown', skip, true);
      window.removeEventListener('pointerdown', skip, true);
      parts.forEach((el, i) => renderScramble(el, names[i], 1));
      role.textContent = roleText;
      root.classList.remove('booting', 'boot-name', 'boot-out');
      overlay.remove();
      try {
        sessionStorage.setItem('vs-booted', '1');
      } catch {
        /* storage blocked: boot will simply play again next time */
      }
      resolve(true);
    }

    function tick(dt) {
      t += dt;
      render();
      if (t >= T.end) finish();
    }

    function skip(e) {
      if (e.type === 'keydown' && (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta')) return;
      if (t < T.out) {
        // jump to the final frame and let the overlay fade quickly
        t = Math.max(t, T.end - 0.3);
        rows.forEach((row) => { row.shown = -2; });
        parts.forEach((el, i) => renderScramble(el, names[i], 1));
        role.textContent = roleText;
        root.classList.add('boot-name');
        render();
        overlay.style.transitionDuration = '.25s';
      }
    }

    window.addEventListener('keydown', skip, true);
    window.addEventListener('pointerdown', skip, true);
    addTick(tick);
  });
}
