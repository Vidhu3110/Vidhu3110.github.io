// tmux-style status line: window list as section nav, current section marked with '*',
// a scroll progress meter and a clock. Scroll work is coalesced into at most one ticker
// callback per frame and only reads cached geometry.

import { addTick } from './ticker.js';

export function initStatus() {
  const nav = document.querySelector('.status');
  if (!nav) return;
  const links = [...nav.querySelectorAll('a[data-sec]')];
  const fill = nav.querySelector('.status__fill');
  const pct = nav.querySelector('.status__pct');
  const clock = nav.querySelector('.status__clock');
  const byId = new Map(links.map((a) => [a.dataset.sec, a]));

  // --- active section --------------------------------------------------------
  let active = null;
  function setActive(id) {
    if (id === active) return;
    active = id;
    links.forEach((a) => {
      if (a.dataset.sec === id) {
        a.setAttribute('aria-current', 'location');
        // keep the current window visible on narrow screens without moving the page
        const list = a.closest('.status__wins');
        if (list && list.scrollWidth > list.clientWidth) {
          const left = a.offsetLeft - list.offsetLeft;
          const right = left + a.offsetWidth;
          if (left < list.scrollLeft || right > list.scrollLeft + list.clientWidth) {
            list.scrollTo({ left: Math.max(0, left - 16), behavior: 'auto' });
          }
        }
      } else {
        a.removeAttribute('aria-current');
      }
    });
  }

  const sections = links.map((a) => document.getElementById(a.dataset.sec)).filter(Boolean);
  const visible = new Set();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) visible.add(e.target.id);
      else visible.delete(e.target.id);
    }
    // the last section (in document order) that crosses the reading line wins
    const current = sections.filter((s) => visible.has(s.id)).pop();
    if (current) setActive(current.id);
  }, { rootMargin: '-35% 0px -60% 0px' });
  sections.forEach((s) => io.observe(s));
  setActive('top');

  // --- progress ----------------------------------------------------------------
  let maxScroll = 1;
  let pending = false;
  let lastPct = -1;

  new ResizeObserver(() => {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    schedule();
  }).observe(document.body);

  function schedule() {
    if (pending) return;
    pending = true;
    addTick(() => {
      pending = false;
      const p = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      const rounded = Math.round(p * 100);
      fill.style.transform = `scaleX(${p.toFixed(4)})`;
      if (rounded !== lastPct) {
        lastPct = rounded;
        pct.textContent = rounded === 0 ? 'Top' : rounded === 100 ? 'Bot' : `${rounded}%`;
      }
      return false;
    });
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    schedule();
  }, { passive: true });

  // --- clock -------------------------------------------------------------------
  const fmt = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
  const tickClock = () => { clock.textContent = fmt.format(new Date()); };
  tickClock();
  setInterval(tickClock, 15000);

  // jumping to a section from the status line moves focus there too
  links.forEach((a) => {
    a.addEventListener('click', () => {
      const target = byId.get(a.dataset.sec) && document.getElementById(a.dataset.sec);
      if (!target) return;
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      setTimeout(() => target.focus({ preventScroll: true }), 0);
    });
  });
}
