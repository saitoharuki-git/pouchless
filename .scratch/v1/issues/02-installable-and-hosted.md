# 02: Installable on the iPhone, with free hosting

**What to build:** I can open the deployed app in Safari, add it to my home screen, and from then on it opens full-screen like an app and works with no network connection. The app asks the browser to keep its storage permanently. It is deployed to free static hosting (GitHub Pages or Cloudflare Pages). See ADR-0002.

**Blocked by:** 01

**Status:** ready-for-human

- [x] A web app manifest with name, icons (from the existing app icon) and standalone display
- [x] A service worker caches the app shell so the app opens and logs while offline
- [x] `navigator.storage.persist()` is requested on startup
- [ ] The app is deployed to free static hosting with a repeatable deploy step (documented in the README)
- [ ] Checked by hand on an iPhone: adding to the home screen works, it opens full-screen, it logs offline, and Logs survive closing and reopening

## Comments

From the ticket 01 retro: `.github/workflows/check.yml` already runs `npm run check` and `npm run build` on every push. Make the deploy job depend on it (or run `npm run check` before deploying), so a failing build is never published.

Closing note (ticket-02 branch, single commit). Status is `ready-for-human` rather than `resolved` because two boxes wait on the user:

- **Deployed:** not done. The user asked for no remote, no push and no deploy. The deploy step is built: a `deploy` job in `.github/workflows/check.yml` publishes `dist/` to GitHub Pages on a push to `main`, with `needs: check`, so a failing check is never published. The README's Deploy section has the one-time setup (push to GitHub, set Settings → Pages → Source to GitHub Actions). The workflow has not run anywhere yet.
- **Checked on an iPhone:** not done; it needs the deployed URL and the user's phone.

What was built:

- `public/manifest.webmanifest` (name, standalone display, relative `start_url`/`scope`) and iOS meta tags in `index.html`. PNG icons (`apple-touch-icon.png` 180, `icon-192.png`, `icon-512.png`) were rendered from `assets/icon.svg` in the browser, full-bleed (no rounded corners) so iOS and maskable cropping round it themselves.
- `vite.config.ts` uses `base: "./"`, so the build works at a GitHub Pages project path (`/<repo>/`).
- `build/service-worker.ts`: a Vite plugin that writes `dist/sw.js` after the build from `build/sw-template.js`. `precache()` (tested) lists every built file except `sw.js` and source maps, and gives a cache version that changes when any cached file's content does. Pages are fetched network-first so a deploy shows up, falling back to the cached shell offline; other files come from the cache.
- `src/main.tsx` requests `navigator.storage.persist()` on startup and registers the service worker in production builds only.

Checked by hand (`npm run build`, `npm run preview -- --port 5184`, incognito preview profile): the manifest and all three icons load, the service worker registers, activates and controls the page, and the cache holds the whole shell. With the preview server stopped, reloading opened the app, I set up a Plan and logged a Pouch, and the Log survived another offline reload. That run found a bug, now fixed: Vite's preview server sends `Vary: Origin`, so cache lookups for the page's `crossorigin` script and stylesheet missed, and the offline page came up blank. The lookup now uses `ignoreVary`. `navigator.storage.persisted()` came back `false` in Chromium incognito, which is expected; whether iOS grants it is part of the iPhone check.

Checked only by reading the code: the GitHub Pages workflow (`upload-pages-artifact` / `deploy-pages`), and how iOS Safari treats the manifest and meta tags.
