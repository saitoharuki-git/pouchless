import { changedSince, isEmpty, mergeRemote, syncedValueKeys, type SyncData } from "../core";

/**
 * The server, as the sync engine sees it. Records and values are matched by
 * id or key. The engine pushes only local changes that won the merge, but
 * another device can push between this one's pull and push, so the server
 * applies the merge rule too and keeps its copy when a push brings an older one.
 */
export type Remote = {
  /**
   * Saves `changes` on the server over the records and values with the same id
   * or key, except where the server's copy wins the merge rule.
   */
  push(changes: SyncData): Promise<void>;
  /**
   * Everything saved on the server after `cursor` (null: everything), and the
   * cursor to pull from next time.
   */
  pull(cursor: string | null): Promise<{ changes: SyncData; cursor: string | null }>;
};

/** Where the engine has got to: what it pulled up to, and when it last synced. */
export type SyncState = {
  cursor: string | null;
  /** When the last successful sync started, on this device's clock; null before the first. */
  lastSyncedAt: Date | null;
};

/** This device's data, tombstones included, as the sync engine reads and writes it. */
export type Replica = {
  read(): Promise<SyncData>;
  /**
   * Reads the data, passes it to `change`, and writes what that returns over
   * the records and values with the same id or key, all at once, so no local
   * write in between is lost. `change` must not await.
   */
  update(change: (current: SyncData) => SyncData): Promise<void>;
  readSyncState(): Promise<SyncState>;
  saveSyncState(state: SyncState): Promise<void>;
};

export type SyncResult =
  | {
      ok: true;
      /** Whether the merge changed this device's data, so the app should reload it. */ changedLocally: boolean;
    }
  | { ok: false; error: unknown };

export type SyncEngine = {
  /**
   * Pulls and merges remote changes, then pushes local changes made since the
   * last successful sync. Never throws: a failed sync changes no sync state,
   * so the next one retries everything it missed. Calls made while a sync runs
   * share one follow-up sync.
   */
  sync(): Promise<SyncResult>;
};

export function createSyncEngine({
  replica,
  remote,
  now,
}: {
  replica: Replica;
  remote: Remote;
  now: () => Date;
}): SyncEngine {
  let running: Promise<SyncResult> | null = null;
  let queued: Promise<SyncResult> | null = null;

  async function syncOnce(): Promise<SyncResult> {
    try {
      // Taken before reading, so a write made during this sync is pushed by the next.
      const startedAt = now();
      const { cursor, lastSyncedAt } = await replica.readSyncState();
      const localChanges = changedSince(await replica.read(), lastSyncedAt);
      const pulled = await remote.pull(cursor);
      let changedLocally = false;
      await replica.update((current) => {
        const winners = mergeRemote(current, pulled.changes);
        changedLocally = changesAnything(current, winners);
        return winners;
      });
      // Only local changes that beat what was just pulled, so a push never
      // overwrites a newer change from another device.
      const toPush = mergeRemote(pulled.changes, localChanges);
      if (!isEmpty(toPush)) await remote.push(toPush);
      await replica.saveSyncState({ cursor: pulled.cursor, lastSyncedAt: startedAt });
      return { ok: true, changedLocally };
    } catch (error) {
      return { ok: false, error };
    }
  }

  function sync(): Promise<SyncResult> {
    if (running === null) {
      running = syncOnce().finally(() => (running = null));
      return running;
    }
    queued ??= running.then(() => {
      queued = null;
      return sync();
    });
    return queued;
  }

  return { sync };
}

/** Whether writing `written` over `current` would change any record or value. */
function changesAnything(current: SyncData, written: SyncData): boolean {
  const differs = <T extends { id: string }>(records: readonly T[], local: readonly T[]) => {
    const localById = new Map(local.map((record) => [record.id, record]));
    return records.some((record) => !isSame(record, localById.get(record.id)));
  };
  return (
    differs(written.logs, current.logs) ||
    differs(written.purchases, current.purchases) ||
    syncedValueKeys.some((key) => written[key] !== undefined && !isSame(written[key], current[key]))
  );
}

/** Structural equality over plain data, Dates included. */
function isSame(a: unknown, b: unknown): boolean {
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return a === b;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const aKeys = Object.keys(a).filter((key) => (a as Record<string, unknown>)[key] !== undefined);
  const bKeys = Object.keys(b).filter((key) => (b as Record<string, unknown>)[key] !== undefined);
  return (
    aKeys.length === bKeys.length &&
    aKeys.every((key) =>
      isSame((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
    )
  );
}
