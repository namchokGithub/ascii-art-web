# ascii-art-web

Interactive 3D colorful ASCII text art viewer rendered on a dark terminal-style screen at 30 fps, built with vanilla HTML, CSS, and JavaScript for zero-build GitHub Pages deployment.

![1796545303917](image/README/1796545303917.png)![1796545336108](image/README/1796545336108.png)

## Features

- **30 fps 3D ASCII Engine:** Real-time perspective projection, z-buffering, directional lighting, and run-length color encoding rendered into selectable `<pre>` text.
- **Three Animated 3D Scenes:**
  - **Duo Owl** (`duo_owl.js`) — Rotating 3D green owl with blinking eyes and orbiting ASCII badges.
  - **Christmas Tree** (`christmas_tree.js`) — Layered pine tree with spiraling golden garland, twinkling baubles, star topper, and winter sky.
  - **Snow Globe** (`snow_globe.js`) — Icy-blue glass dome on a wooden pedestal enclosing a glowing log cabin and swirling snowflakes.
- **Terminal HUD & Controls:** Live elapsed time, rotation angle, scene-specific counters, character count, scene switcher, Play/Pause toggle, one-click Copy ASCII output, a collapsible live syntax-highlighted **Code** viewer with active-line stepping, icon-based **System / Light / Dark** theme buttons (persisted in `localStorage` with automatic light-mode ASCII color contrast adaptation), and a floating controls menu on mobile screens.
- **Accessible & Motion-Aware:** Keyboard-navigable toolbar (`ArrowLeft`/`ArrowRight`/`Home`/`End`), screen-reader status announcements, `forced-colors` support, and `prefers-reduced-motion` awareness (starts paused when reduced motion is preferred).

## Keyboard Shortcuts

When focus is outside a control button:

- `1`, `2`, `3` — Switch between Duo Owl, Christmas Tree, and Snow Globe
- `Space` — Play / Pause
- `C` — Copy current ASCII frame

## Run Locally

No build step or dependencies are required. Serve the repository root with any static HTTP server:

```sh
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

## Deploy to GitHub Pages

1. Push the repository to GitHub.
2. Open **Settings → Pages** in the repository.
3. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, and click **Save**.
4. Your site will be published at `https://<username>.github.io/ascii-art-web/`.

## Project Structure

```text
ascii-art-web/
  index.html   # Terminal viewport, HUD, and accessible control toolbar
  style.css    # Dark terminal styling, responsive layout, and a11y states
  app.js       # 30 fps 3D ASCII projection engine, 3 scenes, and controls
  CONTEXT.md   # Architecture overview and design decisions
  AGENTS.md    # Shared instructions for AI coding agents
  README.md    # Project overview and usage
```

## License

See [LICENSE](LICENSE).

---

© _2026 Namchok Singhachai_ .ascii-art-web is released under the MIT License.
