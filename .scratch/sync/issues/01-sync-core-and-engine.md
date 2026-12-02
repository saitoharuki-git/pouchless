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

### Code review fixes

On branch `sync-review-fixes`.

- **Racing pushes.** The in-memory `InMemoryRemote` now applies the merge rule as the real server does (ticket 02's fix): it keeps its copy when a push brings an older one, a tie going to a deleted record. New engine test: the phone pulls, the Mac pushes a day-start time at 07:25, then the phone pushes its own from 07:20; both end on the Mac's.
- **Clock-skewed deletes.** `deleteRecord` stamps a tombstone at the later of `now` and the record's own `updatedAt`, so a device whose clock is behind still deletes: at worst it ties, and the tie goes to the delete. New engine test.
- **Version 5 stamps.** The upgrade no longer stamps with the upgrade time. The Plan history is stamped at the start of the Day of its latest Plan start or Adjustment (`planHistoryChangedAt`), and each setting at the device's latest Log, Purchase or Plan change (`lastChangedBeforeSync`; a setting has no time of its own, and this way the device in use wins over one left aside, whichever signs in first). Core tests for both, including an active Plan beating a stale one from a device that upgraded later.
- **Backup import while signed in** syncs (pulls) first, so its tombstones also cover records this device has only just heard of. What stays impossible offline: records another device made that this one has never pulled can't be tombstoned, so they survive the import on that device and come back here on the next sync.
- **Standards.** Stamping lives in the core: `freshRecord`, `deleteRecord` and `syncedValue`; storage takes the time one way (`now()`), and `addPlan`, `replaceCurrentPlan` and the two deletes go through `replica.update`. Renamed `Versioned` → `RecordVersion` and `Stamped` → `SyncedValue`. Storage has a shared `StoredRecord` (and the rows a shared `RecordRow`) with one converter each way and one delete path. `AppStore` splits into `StoreReads` and `StoreWrites`; every write is reported through `onWrite`, which `main.tsx` connects to sync instead of wrapping each method by hand. `noSyncData` and `syncedValueKeys` replace the copies of the empty `SyncData` and some hand-listed fields. "Reset" is now "cleared to its default".

Checked by hand on port 5194 (incognito, no Supabase config): seeded a version 4 database (Plan from 10 November with a Repeat Step on 25 November, saved 5am day-start and €5.20 Can Price, two Logs and a Purchase on 1 December); after the upgrade `plansUpdatedAt` was 25 November 05:00 and both settings were stamped at the latest Log. Logged a Pouch, bought a Can, reloaded (kept), deleted the Log and the Purchase (tombstones, hidden after reload), made a Repeat Step (stored and stamped), imported a backup (old records tombstoned, settings cleared to their defaults) and set up a fresh Plan. No sync UI showed.
