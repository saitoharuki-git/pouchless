# 02: Installable on the iPhone, with free hosting

**What to build:** I can open the deployed app in Safari, add it to my home screen, and from then on it opens full-screen like an app and works with no network connection. The app asks the browser to keep its storage permanently. It is deployed to free static hosting (GitHub Pages or Cloudflare Pages). See ADR-0002.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] A web app manifest with name, icons (from the existing app icon) and standalone display
- [ ] A service worker caches the app shell so the app opens and logs while offline
- [ ] `navigator.storage.persist()` is requested on startup
- [ ] The app is deployed to free static hosting with a repeatable deploy step (documented in the README)
- [ ] Checked by hand on an iPhone: adding to the home screen works, it opens full-screen, it logs offline, and Logs survive closing and reopening

## Comments

From the ticket 01 retro: `.github/workflows/check.yml` already runs `npm run check` and `npm run build` on every push. Make the deploy job depend on it (or run `npm run check` before deploying), so a failing build is never published.
