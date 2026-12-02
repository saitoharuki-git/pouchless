# 03: Supabase sync, sign-in and sync status

**What to build:** Wire the sync engine to Supabase, with email-code sign-in on Setup and in Settings, and a sync status line. See `.scratch/sync/spec.md` and ADR-0003.

**Blocked by:** 01, 02

**Status:** ready-for-agent

- [ ] A Supabase `Remote` (using `@supabase/supabase-js`) for the engine's interface, against the schema in `supabase/schema.sql`
- [ ] Sign in: enter email, then the 6-digit code; the session persists across app restarts. Offered on Setup ("Already use Pouchless? Sign in") and in Settings
- [ ] Settings shows sync status (off / signed in as … / last synced at … / last error) and Sign out
- [ ] Sync runs on startup, on becoming visible, on coming online, and shortly after each local write; it never blocks the UI
- [ ] With no Supabase config at build time, nothing sync-related shows and the app behaves as before
- [ ] Checked by hand without a project (config absent). The real-project check is ticket 04
