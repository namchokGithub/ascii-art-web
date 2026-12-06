# Overview

`ascii-art-web` is a zero-build, zero-dependency static web application that renders colorful, 30 fps 3D animated ASCII art in a dark terminal-style viewport. It is designed to be served directly from GitHub Pages with no build pipeline or external packages.

## Architecture

- **`index.html`** — Semantic shell containing `<meta name="color-scheme" content="light dark">` with an inline FOUC-prevention script, the terminal viewport (`<pre id="ascii-stage">`), live telemetry HUD (`t`, `rotation`, scene counter, `letters`), an accessible editor-style control bar (`role="toolbar"` with `focusgroup="toolbar wrap"`, scene switcher buttons, Play/Pause toggle, a `command="--copy"` Copy button with a `role="status"` live region, a `Code` panel toggle button, icon-only `System`/`Light`/`Dark` theme buttons, and a mobile floating menu trigger `#mobile-menu-btn`), and a collapsible live code viewer (`<section id="code-panel">`).
- **`style.css`** — Responsive light/dark terminal theme (`color-scheme: light dark` synced to `<meta name="color-scheme">` via `:has()`, using `light-dark()` with `@media (prefers-color-scheme: dark)` fallbacks), container-query responsive monospace sizing (`clamp()` + `cqi`), mobile full-height layout with safe-area insets, accessible focus and pressed states (`[aria-pressed="true"]`), touch target sizing under `@media (pointer: coarse)`, `prefers-reduced-motion` handling, and `forced-colors: active` support.
- **`app.js`** — Self-contained 3D point-cloud ASCII rendering engine and scene definitions:
  - **Renderer:** Projects deterministic seeded 3D point clouds onto a `92 × 46` character grid with perspective projection, z-buffering, directional + ambient shading, and monospace aspect-ratio compensation. Consecutive same-color cells are run-length encoded into `<span style="color:#rrggbb">` runs per line for fast 30 fps DOM updates while keeping `<pre>` text selectable and copyable.
  - **Fixed 30 fps loop:** Driven by `requestAnimationFrame` with an accumulator capped at `1000 / 30` ms per step, automatically paused when `document.hidden` is true, and initially paused when `prefers-reduced-motion: reduce` is active.
  - **Built-in scenes:**
    1. `duo_owl.js` (`owl`) — 3D rotating green owl with sculpted ear tufts, blinking/winking eyes, beak, feet, and 7 orbiting colorful ASCII badges.
    2. `christmas_tree.js` (`tree`) — 3D rotating multi-tiered pine tree with golden spiraling garland, 34 red/gold/silver baubles, star topper, twinkling stars, and perspective dotted ground.
    3. `snow_globe.js` (`globe`) — 3D rotating Fresnel-rim icy-blue glass dome on a carved wooden pedestal enclosing a glowing log cabin and 220 swirling snowflakes.
  - **Controls & progressive enhancement:**
    - Scene switcher updates `aria-pressed`, filename badge, and resets scene time.
    - Play/Pause toggles animation and updates visible label (`Pause`/`Play`) without `aria-pressed`.
    - Copy uses native Invoker Commands (`command="--copy"`) with a click fallback when `CommandEvent` is unavailable, Async Clipboard API (`navigator.clipboard.writeText`) with a `document.execCommand('copy')` fallback, and VoiceOver-safe repeat announcements.
    - Theme switcher supports `System`, `Light`, and `Dark` (persisted via `localStorage` `'color-scheme'`, removed on `System`, synced via `<meta name="color-scheme">`, `prefers-color-scheme` media query `change` listener, and cross-tab `storage` events), automatically adapting ASCII RGB colors for high contrast on light backgrounds.
    - Live code panel renders a syntax-highlighted snippet with line numbers for the active scene, highlights the active executing line in sync with `t` (pausing when playback is paused), and can be shown/hidden via the `Code` toolbar toggle (`aria-pressed`).
    - Toolbar uses native `focusgroup` with a roving-tabindex keyboard fallback (`ArrowLeft`/`ArrowRight`/`Home`/`End`) when `focusGroup` is unavailable.

## Key Design Decisions

- **Real DOM `<pre>` over `<canvas>`:** Keeps the ASCII output genuinely selectable and directly copyable via `textContent` with exact spacing and line breaks, while run-length color encoding keeps 30 fps frame times low.
- **Zero dependencies & relative paths:** All assets (`style.css`, `app.js`) are referenced with relative paths from `index.html` so the site works at both root domains and GitHub Pages project subpaths (`/ascii-art-web/`).
- **Deterministic point clouds:** A seeded PRNG (`mulberry32`) ensures each scene looks consistent across loads without external model files.

## Known Limitations

- The `92 × 46` character grid is fixed; on very narrow screens the font scales down via `clamp()` and allows horizontal scrolling on `<pre>` if needed.
- Copying via the Async Clipboard API requires a secure context (`https:` or `localhost`); the app falls back to `document.execCommand('copy')` when unavailable.
