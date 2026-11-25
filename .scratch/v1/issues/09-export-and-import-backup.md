# 09: Export and import a backup

**What to build:** In settings I can export all my Logs, Plan history and settings as one versioned JSON file (downloaded or shared through the iOS share sheet). I can import such a file: after I confirm, it replaces everything in the app in one go. An invalid or corrupt file is rejected with a clear message and nothing changes. See spec: Backup, Backup format; ADR-0002.

**Blocked by:** 07, 08

**Status:** resolved

- [x] Export produces a JSON file with a format version, Logs, Plan history and settings
- [x] Import validates the file with the core's backup parser before touching storage
- [x] Import asks for confirmation and replaces all data in a single IndexedDB transaction
- [x] A rejected file shows the errors and leaves data unchanged
- [x] Core tests: exported data round-trips through the parser unchanged; malformed JSON, an unknown format version, missing fields, future-dated Logs and duplicate Log ids are each rejected with an error

## Comments

Built in one commit (this one). The core's `exportBackup` and `parseBackup` are in `src/core/backup.ts`; the Baseline and Pace checks moved to `src/core/plan-fields.ts` so the parser can reuse them, and `isDay` / `isTimeOfDay` are in `src/core/day.ts`.

Checked by hand in the preview (incognito, port 5185): seeded a Plan with a Repeat Step, 5 Logs and a 5:30 day-start time; exported (downloaded `pouchless-backup-2026-11-25.json`); imported a broken copy (duplicate Log id, a Log in 2099, Baseline 0), which listed all three errors with storage unchanged; cleared storage, set up a throwaway Plan, imported the good file, confirmed, and after a reload storage held exactly the original records.

Checked only by reading the code:
- The iOS share sheet path (`navigator.share` with a file); the preview browser took the download path.
- That a failed write in `replaceAll` rolls the whole import back (it is one IndexedDB transaction over all three stores).

Open question: on a fresh install the app shows Setup, which has no import, so restoring on a new phone means setting up a throwaway Plan first and then importing over it from Settings. An "Import a backup" link on Setup would remove that step.

Code review fixes (branch `review-fixes`): `parseBackup(text, now, timeZone)` now also rejects Plans whose start Days are out of order (two on the same Day are allowed), a Plan starting after today (judged with the backup's own day-start time), an Adjustment before its Plan's start Day, and Adjustments out of order (same Day allowed), each with a core test. "Adjustment" is added to `GLOSSARY.md` and capitalised in error messages. `navigator.storage.persist()` is now only called by `openAppStore`, and App.tsx's `readBackup` wrapper is inlined. Checked by hand (incognito, port 5186): a file with Plan 2 starting before Plan 1 was rejected with "Plan 2 starts before Plan 1." and storage unchanged; a valid file imported after confirming and survived a reload.
