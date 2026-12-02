# 02: Supabase schema, config and setup wizard

**What to build:** Everything needed to create the Supabase project, short of the user clicking through it. See `.scratch/sync/spec.md` (Server, Config, Sign-in) and ADR-0003.

**Blocked by:** none

**Status:** ready-for-agent

- [ ] `supabase/schema.sql`: tables `logs`, `purchases`, `values` as in the spec, `user_id default auth.uid()`, indexes on `(user_id, updated_at)`, RLS on with select/insert/update policies limited to `auth.uid() = user_id` (no delete: tombstones are updates)
- [ ] `.env.example` lists `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; `.env.local` stays ignored
- [ ] `.github/workflows/check.yml` passes the two values to `npm run build` from repository variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`
- [ ] A wizard script `scripts/supabase-setup.sh`, built with the `mattpocock-skills:wizard` skill: create the Supabase account and project (region near Slovenia, e.g. Frankfurt), run the schema in the SQL editor (copy it to the clipboard with `pbcopy`), make the email template include the 6-digit `{{ .Token }}` code, copy the project URL and publishable key into `.env.local` and the GitHub repo variables. Check the current Supabase dashboard paths and key names in Supabase's docs; don't guess
- [ ] README: a "Sync" section linking the wizard
- [ ] Not run end to end (it needs the user); trace it statically and say so in the closing note
