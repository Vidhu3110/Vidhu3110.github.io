# vidhu@crt

Personal site of Vidhu Sinha, Lead AI Engineer @ Altiusoft. Meant to be published as the GitHub Pages
user site `Vidhu3110.github.io`.

It's a phosphor CRT terminal: Devanagari rain rendered on a 2D canvas and pushed through a
hand-written WebGL shader (barrel distortion, scanlines, RGB split, glow, vignette, grain,
flicker, a rolling refresh band, and a lens that parts the rain around your pointer). The hero
holds a real terminal with commands, tab completion and history. Below it, the same
content reads as a plain page for anyone who would rather scroll.

Plain HTML, CSS and ES modules served as they are. There's no build step, no dependencies,
no CDN, no external fonts and no trackers.

## Run it locally

ES modules don't load from `file://`, so serve the folder:

```sh
python -m http.server 8000
# open http://localhost:8000/
```

Any static server works. To see the boot sequence again, close the tab or clear session storage
(it plays once per session).

## File map

```
index.html            all content, meta/Open Graph tags, inline SVG favicon
404.html              self-contained "No such file or directory" page (GitHub Pages serves it for missing URLs)
.nojekyll             tells GitHub Pages to serve files as-is
css/site.css          tokens + themes, CRT overlay, boot, hero/terminal, readme sections, status line
js/main.js            entry point; starts each feature in isolation
js/ticker.js          the single requestAnimationFrame loop everything subscribes to
js/env.js             media queries, math helpers, the glyph set, a tiny DOM builder
js/theme.js           green / amber / ice phosphor themes (CSS variables + shader uniforms)
js/rain.js            Devanagari rain simulation on a 2D canvas (parts around the pointer)
js/crt-gl.js          WebGL 1 renderer and the CRT fragment shader
js/hero.js            sizing, DPR cap, visibility pausing, pointer/ripples, adaptive quality, 2D fallback
js/boot.js            once-per-session boot log and name decode, skippable with any key or click
js/terminal.js        the interactive terminal: typed output, completion, history, live region
js/commands.js        every terminal command and its output
js/reveal.js          scroll reveals and heading decode (IntersectionObserver)
js/pipeline.js        the interactive Casii pipeline diagram
js/statusbar.js       tmux-style status line: section nav, scroll progress, clock
js/fx.js              block cursor, magnetic buttons, tilting CRT monitors
assets/og.png         1200x630 social card
assets/apple-touch-icon.png
tools/og-image.py     regenerates the two PNGs (Pillow); not needed to run the site
```

## Notes

- `prefers-reduced-motion`: no boot, no rain motion, flicker, typing or tilt; the shader renders
  one still frame and every section is visible immediately.
- Without WebGL the rain is drawn straight to a 2D canvas. Without JavaScript the readme half
  of the page still works in full.
- The GitHub cards load from the `output` branch of the profile repo
  (`raw.githubusercontent.com/Vidhu3110/Vidhu3110/output/*.svg`) and show a placeholder
  until they're published.
- Terminal content lives in `js/commands.js`; the readme sections live in `index.html`. Keep them in sync.
