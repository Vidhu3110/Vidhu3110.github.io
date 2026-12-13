// Entry point. Each feature is isolated so one failure (say, an exotic GPU) never takes
// the rest of the page down; the readme half works with no JavaScript at all.

import { isReduced, reducedQuery } from './env.js';
import { initHero } from './hero.js';
import { runBoot } from './boot.js';
import { initTerminal } from './terminal.js';
import { initReveal } from './reveal.js';
import { initPipeline } from './pipeline.js';
import { initStatus } from './statusbar.js';
import { initFx } from './fx.js';

window.__vsStarted = true;

const root = document.documentElement;
const reduced = isReduced();
root.classList.toggle('reduced', reduced);
reducedQuery.addEventListener('change', (e) => root.classList.toggle('reduced', e.matches));

function attempt(name, fn) {
  try {
    return fn();
  } catch (err) {
    console.error(`[${name}]`, err);
    return null;
  }
}

const heroEl = document.querySelector('.hero');
const hero = attempt('hero', () => initHero(heroEl));
const fx = attempt('fx', () => initFx({ reduced }));
const terminal = attempt('terminal', () => initTerminal(document.querySelector('.term'), { hero, heroFx: fx }));
attempt('status', () => initStatus());
attempt('reveal', () => initReveal({ reduced }));
attempt('pipeline', () => initPipeline({ reduced }));
attempt('copy', () => initCopy());

runBoot()
  .catch((err) => {
    console.error('[boot]', err);
    root.classList.remove('booting', 'boot-name', 'boot-out');
    document.getElementById('boot')?.remove();
    return false;
  })
  .then(() => terminal?.start({ animate: !reduced }));

function initCopy() {
  const status = document.getElementById('copy-status');
  document.querySelectorAll('[data-copy]').forEach((button) => {
    const label = button.querySelector('.btn__label');
    const original = label.textContent;
    let timer = 0;
    button.addEventListener('click', async () => {
      const value = button.dataset.copy;
      let ok = false;
      try {
        await navigator.clipboard.writeText(value);
        ok = true;
      } catch {
        ok = false;
      }
      label.textContent = ok ? 'Copied' : 'Copy failed: select the address above';
      status.textContent = ok ? `Copied ${value} to the clipboard.` : 'Copying failed. Select the email address and copy it manually.';
      clearTimeout(timer);
      timer = setTimeout(() => { label.textContent = original; }, 2200);
    });
  });
}
