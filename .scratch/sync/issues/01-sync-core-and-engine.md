# 01: Sync-ready records, merge rule and sync engine

**What to build:** The local data model and core gain what sync needs, and a sync engine converges two devices through an in-memory fake server. No Supabase and no UI yet. See `.scratch/sync/spec.md` (Records, Merge rule, Sync engine, Backup import) and ADR-0003.

**Blocked by:** none

**Status:** ready-for-agent

- [ ] Logs and Purchases carry `updatedAt` and `deleted`; deleting writes a tombstone. An IndexedDB upgrade fills `updatedAt` for existing records, and deleted records never reach the snapshot
- [ ] The Plan history and each setting are stored with an `updatedAt`
- [ ] A pure merge function in the core implements the spec's merge rule
- [ ] A sync engine with a `Remote` interface and an in-memory fake: push changes since the last sync, pull since a cursor, merge into storage
- [ ] Backup import writes tombstones for replaced records, so it can propagate
- [ ] Tests: every case in the spec's Testing Decisions for the core and the sync engine
- [ ] The app behaves exactly as before (no sync is wired up yet); checked by hand
