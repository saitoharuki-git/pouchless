# 05: Sign in with email and password instead of an emailed code

**What to build:** Replace the 6-digit email-code sign-in with email + password. Since 3 June 2026, new free Supabase projects can't edit auth email templates while they use Supabase's default email sender, and the default "Magic link" email has only a link, no code ([changelog](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier)). A link would open in Safari, whose storage is separate from the home-screen app's. The user chose email + password with "Confirm email" turned off, so Supabase sends no email at all.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] Sign-in on Setup and in Settings asks for email and password, with a "Create account" choice (`supabase.auth.signUp`) and "Sign in" (`signInWithPassword`). Inputs use `autocomplete="email"`, `current-password` / `new-password`, so iCloud Keychain can fill and save them
- [ ] Clear messages for a wrong password, an existing account on Create account, a too-short password, and an unreachable server. If sign-up returns no session (confirmation still on), say that "Confirm email" must be turned off in Supabase
- [ ] All OTP code paths and UI are removed
- [ ] `scripts/supabase-setup.sh`: the two email-template stages become one stage that opens `https://supabase.com/dashboard/project/<ref>/auth/providers` and has the user turn off "Confirm email" for the Email provider and save. Stage 1 still lets an existing project skip creation. Stage 2 lets existing `.env.local` values be kept (the `ask` helper's Enter-keeps-current already does this; say so on screen)
- [ ] ADR-0003, `.scratch/sync/spec.md` (Sign-in, user story 1) and README updated to match
- [ ] Hand-checked with dummy config, as ticket 03 was; no real account is created. The real-project check is ticket 04

## Comments

The user has already run wizard stages 1–3 for the real project: `.env.local` and the GitHub variables `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` are set, and `supabase/schema.sql` has been run.
