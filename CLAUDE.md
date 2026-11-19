# pouchless MBA

## Agent skills

### Issue tracker

Issues and specs are tracked as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md` for opening, blocking and closing tickets.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Checking the app by hand

The UI and IndexedDB storage have no automated tests (see `.scratch/v1/spec.md`, Testing Decisions). After changing either, check the change in the T3 preview browser: run `npm run dev`, open the page, and exercise it, e.g. tap +1, reload, and confirm the count survived. You have standing permission to use the preview tools for this.

Open your preview tabs in the `incognito` profile, so your test data stays apart from the user's. IndexedDB is stored per origin, so a different port means a different, empty database. When you hand back, say whether a dev server is still running and at which URL; for a long session, the user runs `npm run dev` in their own terminal.

To start from empty storage, open `/icon.svg` on the dev server (same origin, no app running) and run `indexedDB.deleteDatabase("pouchless")` there; any open app tab closes its connection and reloads.
