# 03: Supabase sync, sign-in and sync status

**What to build:** Wire the sync engine to Supabase, with email-code sign-in on Setup and in Settings, and a sync status line. See `.scratch/sync/spec.md` and ADR-0003.

**Blocked by:** 01, 02

**Status:** resolved

- [x] A Supabase `Remote` (using `@supabase/supabase-js`) for the engine's interface, against the schema in `supabase/schema.sql`
- [x] Sign in: enter email, then the 6-digit code; the session persists across app restarts. Offered on Setup ("Already use Pouchless? Sign in") and in Settings
- [x] Settings shows sync status (off / signed in as … / last synced at … / last error) and Sign out
- [x] Sync runs on startup, on becoming visible, on coming online, and shortly after each local write; it never blocks the UI
- [x] With no Supabase config at build time, nothing sync-related shows and the app behaves as before
- [x] Checked by hand without a project (config absent). The real-project check is ticket 04

## Comments

Built on branch `sync-03`.

- `src/sync/supabase.ts`: `connectSupabase` and `supabaseRemote`. Pull filters on `synced_at > cursor`, pages 500 rows at a time ordered by `(synced_at, id|key)`, and returns the largest `synced_at` seen as the next cursor. Each pull reaches 60 seconds behind its cursor, because `synced_at` is `now()`, the time the writing transaction started: a push still committing during another device's pull could land just behind that pull's cursor. A row pulled twice merges to no change. Push upserts in batches of 500 with no `onConflict`, so PostgREST uses the primary keys `(user_id, id)` and `(user_id, key)`, and `user_id` comes from its default.
- `src/sync/rows.ts` (tested): converts between sync data and table rows. **Deviation:** `values.value` is stored as `{"value": ...}`, not as the bare value. PostgREST inserts through `json_populate_recordset`/`json_to_recordset`, and in PGlite both turn a JSON `null` into SQL NULL, so a setting reset to its default (`value: null`) would break `jsonb not null`. The wrapper keeps the schema unchanged, and a comment in `supabase/schema.sql` explains it. Timestamps with microseconds are cut to milliseconds before parsing.
- `src/sync/service.ts`: sign-in (`signInWithOtp` with no redirect, then `verifyOtp` with type `email`), the session (supabase-js defaults: kept in localStorage and refreshed automatically, `detectSessionInUrl: false`), and the triggers: the stored session at startup, sign-in, `visibilitychange` to visible, `online`, and 2 seconds after the last of a burst of local writes. When a sync changes local data, the app reloads it, and reloads again if a local write lands during the reload. Sign out is `scope: "local"`, so other devices stay signed in, and it resets the cursor and last-synced time, so the next sign-in merges both ways.
- `src/sync/config.ts`: an empty-string env var counts as missing. `main.tsx` imports the sync code dynamically, only when both values are set, so a build without config never runs Supabase code. `npm run build` puts it in a separate chunk.
- UI: `SignIn` (email, then code) and `SyncSection` (signed in as, last synced, last error, Sign out), shown in Settings and behind "Already use Pouchless? Sign in" on Setup.
- Engine: overlapping `sync()` calls were already coalesced. A new test holds a pull open, makes two more calls and a local write, and checks for one follow-up sync, never two pulls at once, and the write pushed. It passed at once, so I checked it by removing the coalescing, which made it fail.

Checked by hand on port 5193, incognito:
- No config: Setup and Settings showed nothing about sync, no sync code loaded, and a Log survived a reload.
- Dev server with the dummy URL and key:
  - The sign-in UI showed in Settings and behind the Setup button.
  - Sending a code to `nobody@example.com` against the unreachable server showed "Couldn't reach the sync server." on the form.
  - The code step was checked with `fetch` stubbed in the page for `/auth/v1/otp` and `/auth/v1/verify`, so no request left the browser. It asked for the code, and showed the server's error for a rejected code.
  - With a fake session in localStorage, +1 counted at once, and Settings showed "Signed in as", "Last synced: Not yet" and "Sync failed and will try again: Couldn't reach the sync server." Sign out cleared the session and showed the sign-in form again.
- `npm run build` with dummy values, and with both values set to empty strings (sync off: no project URL in the bundle).

Checked only by reading the code, since it needs the real project (ticket 04): pulls and pushes against real PostgREST and RLS, a successful `verifyOtp` and session refresh, the session surviving an app restart, paging past 500 rows, and a reload after another device's change.

### Code review fixes

On branch `sync-review-fixes`.

- Pulls page by keyset instead of `.range` offsets: each page asks for rows after the last one, by `(synced_at, id or key)`, using the server's own `synced_at` text so microseconds still compare equal. An offset could skip a row that a push moved to the end mid-paging. Rows' `synced_at` is dropped before they become records.
- The server now keeps the newer copy on a racing push (see ticket 02), and `Remote`'s docs say so.
- `SyncService.syncNow()` syncs when signed in and waits for it and any reload; the backup import calls it before replacing (see ticket 01 for what stays impossible offline).
- `main.tsx` connects `store.onWrite` to `sync.afterWrite`, replacing the hand-listed `syncAfterWrites` wrapper, so a new write method can't be missed.
- `SupabaseConfig` names the config type.

Checked only by reading, as before: keyset paging against real PostgREST, including the quoted `or` filter.
