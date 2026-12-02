# 01: Sync-ready records, merge rule and sync engine

**What to build:** The local data model and core gain what sync needs, and a sync engine converges two devices through an in-memory fake server. No Supabase and no UI yet. See `.scratch/sync/spec.md` (Records, Merge rule, Sync engine, Backup import) and ADR-0003.

**Blocked by:** none

**Status:** resolved

- [x] Logs and Purchases carry `updatedAt` and `deleted`; deleting writes a tombstone. An IndexedDB upgrade fills `updatedAt` for existing records, and deleted records never reach the snapshot
- [x] The Plan history and each setting are stored with an `updatedAt`
- [x] A pure merge function in the core implements the spec's merge rule
- [x] A sync engine with a `Remote` interface and an in-memory fake: push changes since the last sync, pull since a cursor, merge into storage
- [x] Backup import writes tombstones for replaced records, so it can propagate
- [x] Tests: every case in the spec's Testing Decisions for the core and the sync engine
- [x] The app behaves exactly as before (no sync is wired up yet); checked by hand

## Comments

Built in one commit on branch `sync-01`.

- Core (`src/core/sync.ts`): `mergeRemote` (the merge rule, returning the remote records and values that win), `liveRecords`, `deleteRecord`, `replaceWithBackup`, `changedSince`.
- Engine (`src/sync/engine.ts`): `Remote`, `Replica` and `createSyncEngine`; in-memory fakes in `src/sync/in-memory.ts`. A sync reads local changes since the last successful sync, pulls and merges, then pushes only the local changes that beat what was pulled, so a push never overwrites a newer change. Sync state is saved only after the push succeeds.
- Storage: database version 5. The upgrade stamps each existing Log and Purchase with its own timestamp, and the Plan history (`plansUpdatedAt`) and settings (`{ value, updatedAt }`) with the upgrade time. `AppStore.replica` is the engine's view of IndexedDB.

Checked by hand on port 5191 (incognito): seeded a version 4 database with a Plan, Logs, Purchases, a day-start time and a Can Price; it upgraded to version 5 and showed the same Today screen. Logged a Pouch, bought a Can, deleted a Log and a Purchase (tombstones stored, hidden after reload, Streak recomputed), imported a backup (old records tombstoned, imported ones fresh, unsaved day-start stored as null, back to 4am), and set up a fresh database.

Checked only by reading the code: the IndexedDB `Replica` (`read`, `update`, sync state), which nothing calls until ticket 03; `addPlan`/`replaceCurrentPlan`/`setDayStart`/`setCanPrice` bumping their `updatedAt`; and the engine's coalescing of overlapping `sync()` calls.
