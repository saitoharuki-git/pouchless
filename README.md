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

## Sync

Pouchless can sync your data between devices through a free Supabase project (see `docs/adr/0003-sync-through-supabase.md`). Without one, the app works as before, on one device.

To set it up, run [`scripts/supabase-setup.sh`](scripts/supabase-setup.sh) from a Mac with `gh` logged in. It walks you through creating the Supabase project, running [`supabase/schema.sql`](supabase/schema.sql), turning off "Confirm email" so sign-in needs no email, and saving the project URL and publishable key. They go to `.env.local` for local builds and to the GitHub repository variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for the deploy, and the wizard then reruns the deploy. `.env.example` lists the two values.

Then open **Settings → Sync**, choose **Create account** and pick a password; on your other devices, **Sign in** with the same email and password. On a new device you can sign in from the setup screen instead, to pick up your existing Plan.

A free project pauses after a week with no requests. The app keeps working locally while it's paused, and syncs again once you resume it from the Supabase dashboard.

## Install on the iPhone

1. Open the deployed URL in Safari.
2. Tap **Share → Add to Home Screen**.
3. Always open Pouchless from the home-screen icon. Its storage is separate from Safari's, so Logs made in a Safari tab don't show up in the installed app.

After the first open, the app works with no network connection. A new deploy is picked up the next time the app is opened online.
