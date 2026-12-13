// Phosphor themes. CSS reads them through custom properties on <html data-theme>,
// the WebGL shader through uniforms (see hero.js), so one call re-tints everything live.

export const THEMES = {
  green: { bg: [1, 4, 2], fg: [51, 255, 153], bright: [217, 255, 232], meta: '#010402' },
  amber: { bg: [5, 3, 0], fg: [255, 182, 65], bright: [255, 240, 214], meta: '#050300' },
  ice: { bg: [1, 3, 10], fg: [111, 216, 255], bright: [227, 247, 255], meta: '#01030a' },
};

export const THEME_NAMES = Object.keys(THEMES);

export function currentTheme() {
  const name = document.documentElement.dataset.theme;
  return THEMES[name] ? name : 'green';
}

export function setTheme(name) {
  if (!THEMES[name]) return false;
  document.documentElement.dataset.theme = name;
  try {
    localStorage.setItem('vs-theme', name);
  } catch {
    /* private mode: theme still applies for this page view */
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEMES[name].meta);
  window.dispatchEvent(new CustomEvent('vs:theme', { detail: { name, ...THEMES[name] } }));
  return true;
}
