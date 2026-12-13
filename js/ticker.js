// The site's single requestAnimationFrame loop.
// Modules subscribe a tick(dt, now) callback; the loop only runs while someone is subscribed,
// so an idle page (or a hidden tab, where rAF is paused anyway) does no per-frame work.

const subscribers = new Set();
let rafId = 0;
let last = 0;

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1); // clamp long gaps (tab switches, breakpoints)
  last = now;
  for (const fn of subscribers) {
    let keep;
    try {
      keep = fn(dt, now);
    } catch (err) {
      console.error(err);
      keep = false;
    }
    if (keep === false) subscribers.delete(fn);
  }
  rafId = subscribers.size ? requestAnimationFrame(frame) : 0;
}

/** Subscribe. Return false from the callback to unsubscribe yourself. */
export function addTick(fn) {
  subscribers.add(fn);
  if (!rafId) {
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }
  return () => removeTick(fn);
}

export function removeTick(fn) {
  subscribers.delete(fn);
}
