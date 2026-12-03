# 05: Sign in with email and password instead of an emailed code

**What to build:** Replace the 6-digit email-code sign-in with email + password. Since 3 June 2026, new free Supabase projects can't edit auth email templates while they use Supabase's default email sender, and the default "Magic link" email has only a link, no code ([changelog](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier)). A link would open in Safari, whose storage is separate from the home-screen app's. The user chose email + password with "Confirm email" turned off, so Supabase sends no email at all.

**Blocked by:** 03

**Status:** resolved

- [x] Sign-in on Setup and in Settings asks for email and password, with a "Create account" choice (`supabase.auth.signUp`) and "Sign in" (`signInWithPassword`). Inputs use `autocomplete="email"`, `current-password` / `new-password`, so iCloud Keychain can fill and save them
- [x] Clear messages for a wrong password, an existing account on Create account, a too-short password, and an unreachable server. If sign-up returns no session (confirmation still on), say that "Confirm email" must be turned off in Supabase
- [x] All OTP code paths and UI are removed
- [x] `scripts/supabase-setup.sh`: the two email-template stages become one stage that opens `https://supabase.com/dashboard/project/<ref>/auth/providers` and has the user turn off "Confirm email" for the Email provider and save. Stage 1 still lets an existing project skip creation. Stage 2 lets existing `.env.local` values be kept (the `ask` helper's Enter-keeps-current already does this; say so on screen)
- [x] ADR-0003, `.scratch/sync/spec.md` (Sign-in, user story 1) and README updated to match
- [x] Hand-checked with dummy config, as ticket 03 was; no real account is created. The real-project check is ticket 04

## Comments

The user has already run wizard stages 1–3 for the real project: `.env.local` and the GitHub variables `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` are set, and `supabase/schema.sql` has been run.

### Closing note

Built on branch `sync-05`, in one commit.

- `src/sync/messages.ts` (tested): `describeError(error, online)` replaces the service's private one and keys on Supabase's `error.code`, not the message text. `invalid_credentials` → "Wrong email or password."; `user_already_exists` / `email_exists` → "There's already an account with this email. Sign in instead."; `weak_password` → "Choose a stronger password: " plus Supabase's own message, which names the project's minimum length; `email_not_confirmed` → `CONFIRM_EMAIL_IS_ON`. An `AuthRetryableFetchError` with status 0, or a fetch error by message, → "Couldn't reach the sync server."; offline → "You're offline."; anything else shows its own message.
- `src/sync/service.ts`: `signIn` (`signInWithPassword`) and `createAccount` (`signUp`) replace `sendCode` / `verifyCode`. Per supabase-js 2.120's `signUp` docs, with "Confirm email" off sign-up returns a user and a session; with it on, `session` is null, and the app then shows `CONFIRM_EMAIL_IS_ON`, which says to turn it off for the Email provider and tap Create account again.
- `src/ui/SignIn.tsx`: email and password on one form, with a "New here? Create account" / "Have an account? Sign in" switch. The password's `autocomplete` is `current-password` for Sign in and `new-password` for Create account, so iCloud Keychain fills one and offers to save the other. No minimum length in the form: Supabase's message says it.
- Wizard: 5 stages. The two email-template stages are now one, "Turn off Confirm email", opening `/auth/providers`. Stage 2 says Enter keeps the values already in `.env.local`. The unused `copy_text` and template body are gone; stage 3's paste says "⌘ Command + V". `bash -n` passes; shellcheck isn't installed.

Checked by hand on port 5195, incognito:
- Dummy config: Setup (behind "Already use Pouchless? Sign in") and Settings show email + password and no code step; the password's autocomplete switched between `current-password` and `new-password`. Sign in and Create account against the unreachable server both showed "Couldn't reach the sync server." on Setup, and Sign in did in Settings.
- With `fetch` stubbed in the page for `/auth/v1/*`, so no request left the browser: wrong password, existing account, too-short password and `email_not_confirmed` showed the messages above; a sign-up answering with a user and no session showed the "Confirm email" message; one answering with a session showed "Signed in as", then Sign out brought the form back.
- No config: no sync UI on Setup or Settings, no sync code loaded, and a +1 survived a reload.
- `npm run build` with the dummy values.

Checked only by reading, for ticket 04: a real sign-up and sign-in, and whether an account created while "Confirm email" was still on can then sign in, or needs Create account again as the message says (the auth server's behaviour here wasn't checked). Worth considering after ticket 04: once both devices are signed in, turning off "Allow new users to sign up" in Supabase, since sign-ups are otherwise open to anyone with the public key (RLS still keeps their rows apart).

