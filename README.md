<img src="assets/icon.svg" width="64" height="64" alt="">

# pouchless MBA

Created in [T3 Code](https://t3.codes).

## Deploy

The app is a static site hosted free on GitHub Pages (see `docs/adr/0002-home-screen-web-app.md`). `.github/workflows/check.yml` runs `npm run check` and `npm run build` on every push, and on a push to `main` that passes, the `deploy` job publishes `dist/` to Pages. A failing check is never published.

One-time setup:

1. Push this repo to GitHub.
2. In the repo's **Settings → Pages**, set **Source** to **GitHub Actions**.

Each deploy after that: push to `main`, and the app appears at `https://<user>.github.io/<repo>/` when the workflow finishes. The build uses relative URLs, so it works at any repo name.

To try the production build locally, including the service worker: `npm run build`, then `npm run preview`.

## Install on the iPhone

1. Open the deployed URL in Safari.
2. Tap **Share → Add to Home Screen**.
3. Always open Pouchless from the home-screen icon. Its storage is separate from Safari's, so Logs made in a Safari tab don't show up in the installed app.

After the first open, the app works with no network connection. A new deploy is picked up the next time the app is opened online.
