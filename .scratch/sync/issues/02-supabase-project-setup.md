# 02: Supabase schema, config and setup wizard

**What to build:** Everything needed to create the Supabase project, short of the user clicking through it. See `.scratch/sync/spec.md` (Server, Config, Sign-in) and ADR-0003.

**Blocked by:** none

**Status:** resolved

- [ ] `supabase/schema.sql`: tables `logs`, `purchases`, `values` as in the spec, `user_id default auth.uid()`, indexes on `(user_id, updated_at)`, RLS on with select/insert/update policies limited to `auth.uid() = user_id` (no delete: tombstones are updates)
- [x] `.env.example` lists `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; `.env.local` stays ignored
- [x] `.github/workflows/check.yml` passes the two values to `npm run build` from repository variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`
- [x] A wizard script `scripts/supabase-setup.sh`, built with the `mattpocock-skills:wizard` skill: create the Supabase account and project (region near Slovenia, e.g. Frankfurt), run the schema in the SQL editor (copy it to the clipboard with `pbcopy`), make the email template include the 6-digit `{{ .Token }}` code, copy the project URL and publishable key into `.env.local` and the GitHub repo variables. Check the current Supabase dashboard paths and key names in Supabase's docs; don't guess
- [x] README: a "Sync" section linking the wizard
- [x] Not run end to end (it needs the user); trace it statically and say so in the closing note

## Comments

The schema box is left unticked on purpose: everything in it is done except the index. The index is on `(user_id, synced_at)`, not `(user_id, updated_at)`. `updated_at` is the client's timestamp and decides the merge, but it can't serve as the pull cursor. A device that was offline pushes changes whose `updated_at` is older than the other device's cursor, so a pull filtering on `updated_at` would miss them for good. So every table also has `synced_at`, which a trigger sets to the server's `now()` on every insert and update. Ticket 03's `Remote` should pull with `synced_at > cursor` and take the largest `synced_at` it saw as the next cursor.

Other notes for ticket 03:
- The primary keys are `(user_id, id)` and `(user_id, key)`. An upsert that leaves out `user_id` (it defaults to `auth.uid()`) conflicts on the primary key, as PostgREST's default upsert expects.
- `values` is a reserved word, so it's quoted in SQL. supabase-js `.from("values")` works as is. `values.key` is limited to `plans`, `dayStart` and `canPrice`.
- Since 30 October 2026, Supabase no longer exposes new `public` tables to the Data API, so the schema grants select, insert and update to `authenticated` explicitly. `anon` gets nothing.
- An unset GitHub variable reaches the build as an empty string, so the app must treat an empty value as missing.
- `check.yml` gained `workflow_dispatch`, and the Pages upload and deploy now run on any non-PR event on `main`, so the wizard can redeploy with `gh workflow run check.yml --ref main`. That only works once this change is on `main`; the wizard says so if it fails.

Checked by running:
- `supabase/schema.sql` ran twice in PGlite (Postgres 17 in WASM), with a stub `auth` schema, `auth.uid()` and `anon`/`authenticated` roles. User A inserted a row and upserted it into a tombstone. User B saw none of A's rows, couldn't insert a row with A's `user_id` (RLS), couldn't delete (no grant), and updated 0 rows. A bad `values.key` was rejected. `anon` was denied, and `synced_at` was set by the trigger. Not run against real Supabase.
- `scripts/supabase-setup.sh`: `bash -n` passes. `shellcheck` 0.11 is clean on the authored stages; its three findings are all in the wizard template's library, which isn't edited (SC1087 there is a false positive, and two helpers go unused).

Checked only by reading: the wizard was not run end to end, since it needs the user's Supabase account. I traced it statically. Both values are captured with format checks (`https://<ref>.supabase.co`, `sb_publishable_…`, and a secret key is refused). Both are written to `.env.local` and set as the repo variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, which match `vars.*` in `check.yml`. The project ref, taken from the URL, builds the SQL editor and template links. The schema and template body go to the clipboard with `pbcopy`. The dashboard paths, key names, both OTP templates (Magic link or OTP, and Confirm sign up) and `{{ .Token }}` come from Supabase's current docs (API keys, passwordless email, regions, React quickstart, rate limits), not from the live dashboard.

### Code review fixes

On branch `sync-review-fixes`. Edited in place, since the wizard hasn't been run yet.

- `supabase/schema.sql` gains `keep_newer_record` (for `logs` and `purchases`) and `keep_newer_value` (for `values`), each a `before update` trigger. When an update brings an older `updated_at`, or ties with a stored tombstone while not deleted itself, it returns null: the row and its `synced_at` stay as they were. So a stale push that lost a race to another device's newer push can no longer overwrite it. Execute on both functions is revoked from `public`, `anon` and `authenticated`.
- Checked in PGlite as before (stub `auth`, roles, schema run twice), with upserts written as PostgREST sends them: an older push kept the newer row and left its `synced_at`; a delete at the same `updated_at` replaced a live row; a live row at the same `updated_at` didn't replace a tombstone; a newer live row did; Purchases and values kept the newer row; a value tie went to the incoming row; `authenticated` couldn't call the trigger functions. Not run against real Supabase.
