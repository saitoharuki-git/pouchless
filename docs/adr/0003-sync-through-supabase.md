# Sync across devices through Supabase

Pouchless keeps working offline from IndexedDB on each device, and also syncs every change through a Supabase project (free tier) so the iPhone and the Mac see the same data. This amends ADR-0002, which kept everything on the phone: the user wants automatic sync between devices, and a static site can't do that alone. Supabase is called straight from the browser with its publishable key; Row Level Security limits every row to the signed-in user, so no server of our own is needed and hosting stays free.

We considered a Cloudflare Worker with D1 (no inactivity pause, but we'd write and run the sync server and its sign-in ourselves) and a file merged through iCloud Drive (no account, but not automatic). Both were rejected.

## Consequences

- Local first: every write goes to IndexedDB first, and sync runs in the background when online. Logging a Pouch never waits on the network.
- Logs and Purchases merge per record by id. A delete is kept as a tombstone (`deleted: true`) so it reaches other devices. The Plan history and each setting are merged as whole values, with the latest `updatedAt` winning.
- Sign-in is an email and password, with "Confirm email" turned off in Supabase so no email is ever sent. An emailed link would open in Safari, whose storage is separate from the home-screen app's. We first used a 6-digit emailed code, but since June 2026 new free Supabase projects can't edit their email templates while using Supabase's own sender, and the default email has only a link. A password also works with iCloud Keychain.
- Sync is optional. Without a Supabase URL and key at build time, or before signing in, the app behaves exactly as before.
- A free Supabase project pauses after a week with no requests. Daily use keeps it awake. If it pauses, the app keeps working locally and syncs once the project is resumed from the dashboard.
- The publishable key and project URL are public by design and go into the build; the security boundary is Row Level Security.
