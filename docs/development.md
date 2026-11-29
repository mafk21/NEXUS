# Development

```bash
npm ci
npm test
npm run dev          # browser preview with simulated data
npm run dev:desktop  # Electron island with live reload
npm run build        # production renderer into dist/
npm run dist:win     # Windows installer
```

Layout: `src/` is the React interface (`Island.jsx`, `widgets.jsx`, `island.css`, `spring.js`). `electron/` holds the window (`main.cjs`), the media session helper, and system readings. The renderer only talks to the main process through the small bridge in `electron/preload.cjs`.

The pill animates with a damped spring that `src/spring.js` turns into a CSS `linear()` easing, so open and close run on the browser compositor.
