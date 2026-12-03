# Pouchless sync

Status: ready-for-agent

## Problem Statement

My data lives only in the browser that created it, so my iPhone and my Mac each have their own separate Logs, Plan and Purchases. I want to use either device and see the same data, without exporting and importing backups.

## Solution

I sign in once on each device with my email and a password. From then on every change I make (a Log, a deleted Log, a Purchase, a New Plan, an Adjustment, a setting) reaches my other devices automatically. The app still opens and logs with no connection, and catches up when it's back online. See ADR-0003.

## User Stories

1. As a user, I want to sign in with my email and a password that iCloud Keychain fills in, so that the sign-in works inside the home-screen app and needs no email.
2. As a user, I want to sign in from the Setup screen on a new device, so that it picks up my existing Plan instead of making me set one up.
3. As a user, I want a Log or Purchase made on one device to appear on the other, so that both show the same counts, Streak and spending.
4. As a user, I want a deleted Log or Purchase to disappear on every device.
5. As a user, I want a New Plan, an Adjustment, a day-start time or Can Price change to reach my other devices.
6. As a user, I want logging to work offline and sync later, so that no signal never stops me logging.
7. As a user, I want to see whether sync is on, when it last succeeded, and to sign out, in Settings.
8. As a user, I want importing a backup to replace my data on every device, not just this one.
9. As a user signing in on a device that already has data, I want its data merged with my account's rather than thrown away.

## Implementation Decisions

- **Records**: Logs and Purchases gain `updatedAt` (ISO timestamp) and `deleted` (boolean). Deleting sets `deleted: true` and bumps `updatedAt`; deleted records are hidden from the core's inputs. The Plan history is synced as one value, and each setting (day-start time, Can Price) as its own value, each with an `updatedAt`.
- **Merge rule (core, pure)**: given local and remote versions of a record with the same id (or the same singleton value), the one with the later `updatedAt` wins; ties go to `deleted: true`, then to the remote. Records present on only one side are kept.
- **Sync engine**: talks to the server through a small `Remote` interface (push changed records, pull records changed since a cursor), so it's tested against an in-memory fake. It pushes local changes made since the last successful sync and pulls remote changes since its cursor, then merges into IndexedDB. It runs on startup, when the app becomes visible, when the device comes online, and shortly after each local write. A failed sync is retried on the next trigger and never blocks the UI.
- **Server**: Supabase Postgres tables `logs`, `purchases` (one row per record) and `values` (one row per user and key: `plans`, `dayStart`, `canPrice`, JSON value). Every row has `user_id` (default `auth.uid()`) and `updated_at`; Row Level Security allows each user only their own rows. The schema lives in `supabase/schema.sql`.
- **Config**: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` at build time, from `.env.local` locally and GitHub Actions repository variables in CI. If either is missing, sync is off and the app behaves as before.
- **Sign-in**: Supabase email and password: Create account (`signUp`) on first use, then Sign in (`signInWithPassword`). The Supabase project must have "Confirm email" turned off for the Email provider, so sign-up returns a session and no email is sent; the setup wizard covers it.
- **Backup import**: marks every existing local record deleted and writes the imported ones with a fresh `updatedAt`, so the replacement syncs to other devices.
- **First sign-in on a device with data**: merge both ways by the rule above.

## Testing Decisions

- Core: merge rule (newer wins, tombstones win ties, one-sided records kept); deleted records excluded from the snapshot.
- Sync engine against an in-memory `Remote`: two simulated devices converge after offline Logs on both; a delete propagates; a New Plan on one device replaces the Plan history on the other; a failed push is retried and doesn't lose changes; import-replace propagates.
- The Supabase adapter and sign-in UI aren't unit-tested; they're checked by hand against the real project (ticket 04).

## Out of Scope

- Sharing data between different people, or more than one account per device.
- Real-time push (sync runs on the triggers above, not over a live socket).
- Conflict UI: the merge rule decides silently.
