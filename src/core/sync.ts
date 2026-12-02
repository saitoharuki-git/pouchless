import type { AppData } from "./backup";
import type { DayStart } from "./day";
import type { Log, PlanHistory } from "./index";
import type { Purchase } from "./spending";

/**
 * What a Log or Purchase carries so it can sync (ADR-0003). Deleting keeps the
 * record as a tombstone, `deleted: true`, so the delete reaches other devices.
 */
export type Versioned = { updatedAt: Date; deleted: boolean };

export type SyncedLog = Log & Versioned;
export type SyncedPurchase = Purchase & Versioned;

/** The Plan history or a setting, synced as one whole value. */
export type Stamped<T> = { value: T; updatedAt: Date };

/**
 * Everything that syncs, tombstones included. A value is undefined when it was
 * never saved; a setting's value is null when it was reset to its default.
 */
export type SyncData = {
  logs: readonly SyncedLog[];
  purchases: readonly SyncedPurchase[];
  plans: Stamped<PlanHistory> | undefined;
  dayStart: Stamped<DayStart | null> | undefined;
  canPrice: Stamped<number | null> | undefined;
};

/**
 * The remote records and values that win against the local ones, so writing
 * them locally merges `remote` in. The later `updatedAt` wins; a tie goes to a
 * deleted record, then to the remote. Anything on only one side is kept: a
 * local-only one by being left alone, a remote-only one by being returned.
 */
export function mergeRemote(local: SyncData, remote: SyncData): SyncData {
  return {
    logs: winningRecords(local.logs, remote.logs),
    purchases: winningRecords(local.purchases, remote.purchases),
    plans: winningValue(local.plans, remote.plans),
    dayStart: winningValue(local.dayStart, remote.dayStart),
    canPrice: winningValue(local.canPrice, remote.canPrice),
  };
}

function winningRecords<T extends Versioned & { id: string }>(
  local: readonly T[],
  remote: readonly T[],
): T[] {
  const localById = new Map(local.map((record) => [record.id, record]));
  return remote.filter((record) => {
    const mine = localById.get(record.id);
    return mine === undefined || remoteWins(mine, record);
  });
}

function remoteWins(local: Versioned, remote: Versioned): boolean {
  const order = remote.updatedAt.getTime() - local.updatedAt.getTime();
  if (order !== 0) return order > 0;
  return remote.deleted || !local.deleted;
}

function winningValue<T>(
  local: Stamped<T> | undefined,
  remote: Stamped<T> | undefined,
): Stamped<T> | undefined {
  if (remote === undefined) return undefined;
  if (local === undefined) return remote;
  return remote.updatedAt.getTime() >= local.updatedAt.getTime() ? remote : undefined;
}

/** The records not deleted, without their sync fields: what the app shows and counts. */
export function liveRecords<T extends Versioned>(
  records: readonly T[],
): Omit<T, keyof Versioned>[] {
  return records
    .filter((record) => !record.deleted)
    .map(({ updatedAt: _updatedAt, deleted: _deleted, ...live }) => live);
}

/** `record` as a tombstone, deleted at `now`. */
export function deleteRecord<T extends Versioned>(record: T, now: Date): T {
  return { ...record, updatedAt: now, deleted: true };
}

/**
 * What to write so a backup replaces `current` on every device: each live
 * record not in the backup becomes a tombstone, and the backup's records, Plan
 * history and settings are written fresh at `now`, so they win the merge. A
 * setting the backup has no saved value for is reset to its default.
 */
export function replaceWithBackup(current: SyncData, imported: AppData, now: Date): SyncData {
  const fresh = { updatedAt: now, deleted: false };
  return {
    logs: replaceRecords(current.logs, imported.logs),
    purchases: replaceRecords(current.purchases, imported.purchases),
    plans: { value: imported.plans, updatedAt: now },
    dayStart: { value: imported.savedDayStart ?? null, updatedAt: now },
    canPrice: { value: imported.savedCanPrice ?? null, updatedAt: now },
  };

  function replaceRecords<T extends { id: string }>(
    existing: readonly (T & Versioned)[],
    replacements: readonly T[],
  ): (T & Versioned)[] {
    const replaced = new Set(replacements.map((record) => record.id));
    return [
      ...existing
        .filter((record) => !record.deleted && !replaced.has(record.id))
        .map((record) => deleteRecord(record, now)),
      ...replacements.map((record) => ({ ...record, ...fresh })),
    ];
  }
}

/**
 * The records and values changed at or after `since`, or all of them when
 * `since` is null (a device that has never synced).
 */
export function changedSince(data: SyncData, since: Date | null): SyncData {
  const changed = (stamped: { updatedAt: Date } | undefined) =>
    stamped !== undefined && (since === null || stamped.updatedAt.getTime() >= since.getTime());
  return {
    logs: data.logs.filter(changed),
    purchases: data.purchases.filter(changed),
    plans: changed(data.plans) ? data.plans : undefined,
    dayStart: changed(data.dayStart) ? data.dayStart : undefined,
    canPrice: changed(data.canPrice) ? data.canPrice : undefined,
  };
}

/** Whether `data` holds no records and no values. */
export function isEmpty(data: SyncData): boolean {
  return (
    data.logs.length === 0 &&
    data.purchases.length === 0 &&
    data.plans === undefined &&
    data.dayStart === undefined &&
    data.canPrice === undefined
  );
}
