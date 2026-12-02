import type { AppData } from "./backup";
import { momentOn, type DayRule, type DayStart } from "./day";
import type { Log, PlanHistory } from "./index";
import type { Purchase } from "./spending";

/**
 * What a Log or Purchase carries so it can sync (ADR-0003): when it last
 * changed, and whether it is deleted. Deleting keeps the record as a
 * tombstone, `deleted: true`, so the delete reaches other devices.
 */
export type RecordVersion = { updatedAt: Date; deleted: boolean };

export type SyncedLog = Log & RecordVersion;
export type SyncedPurchase = Purchase & RecordVersion;

/** The Plan history or a setting, synced as one whole value, and when it last changed. */
export type SyncedValue<T> = { value: T; updatedAt: Date };

/**
 * Everything that syncs, tombstones included. A value is undefined when it was
 * never saved; a setting's value is null when it was cleared to its default.
 */
export type SyncData = {
  logs: readonly SyncedLog[];
  purchases: readonly SyncedPurchase[];
  plans: SyncedValue<PlanHistory> | undefined;
  dayStart: SyncedValue<DayStart | null> | undefined;
  canPrice: SyncedValue<number | null> | undefined;
};

/** The keys of `SyncData` that hold whole values rather than records. */
export const syncedValueKeys = ["plans", "dayStart", "canPrice"] as const;

/** No records and no values: what changes nothing when written. */
export const noSyncData: SyncData = {
  logs: [],
  purchases: [],
  plans: undefined,
  dayStart: undefined,
  canPrice: undefined,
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

function winningRecords<T extends RecordVersion & { id: string }>(
  local: readonly T[],
  remote: readonly T[],
): T[] {
  const localById = new Map(local.map((record) => [record.id, record]));
  return remote.filter((record) => {
    const mine = localById.get(record.id);
    return mine === undefined || remoteWins(mine, record);
  });
}

function remoteWins(local: RecordVersion, remote: RecordVersion): boolean {
  const order = remote.updatedAt.getTime() - local.updatedAt.getTime();
  if (order !== 0) return order > 0;
  return remote.deleted || !local.deleted;
}

function winningValue<T>(
  local: SyncedValue<T> | undefined,
  remote: SyncedValue<T> | undefined,
): SyncedValue<T> | undefined {
  if (remote === undefined) return undefined;
  if (local === undefined) return remote;
  return remote.updatedAt.getTime() >= local.updatedAt.getTime() ? remote : undefined;
}

/** The records not deleted, without their sync fields: what the app shows and counts. */
export function liveRecords<T extends RecordVersion>(
  records: readonly T[],
): Omit<T, keyof RecordVersion>[] {
  return records
    .filter((record) => !record.deleted)
    .map(({ updatedAt: _updatedAt, deleted: _deleted, ...live }) => live);
}

/** A new record, written at `now`. */
export function freshRecord<T extends object>(record: T, now: Date): T & RecordVersion {
  return { ...record, updatedAt: now, deleted: false };
}

/**
 * `record` as a tombstone, deleted at `now`. On a device whose clock is behind,
 * `now` can be before the record's `updatedAt`; the delete is then stamped at
 * that `updatedAt`, and the tie goes to the delete.
 */
export function deleteRecord<T extends RecordVersion>(record: T, now: Date): T {
  const updatedAt = now.getTime() < record.updatedAt.getTime() ? record.updatedAt : now;
  return { ...record, updatedAt, deleted: true };
}

/** The Plan history or a setting, changed at `now`. */
export function syncedValue<T>(value: T, now: Date): SyncedValue<T> {
  return { value, updatedAt: now };
}

/**
 * When a Plan history saved before sync last changed, as far as it shows: the
 * start of the Day of its latest Plan start or Adjustment. So a device with
 * an active Plan wins the merge over one whose Plan is older, whichever was
 * upgraded first.
 */
export function planHistoryChangedAt(plans: PlanHistory, rule: DayRule): Date {
  const latestDay = plans
    .flatMap((plan) => [plan.startDay, ...plan.adjustments.map((adjustment) => adjustment.day)])
    .reduce((latest, day) => (day > latest ? day : latest));
  return momentOn(latestDay, rule.dayStart, rule);
}

/**
 * When a device's data saved before sync last changed, as far as it shows: its
 * latest Log, Purchase or Plan history change, or the earliest moment when it
 * has none. Settings saved before sync have no time of their own and are
 * dated by it, so the device in use wins the merge over one left aside.
 */
export function lastChangedBeforeSync(
  data: {
    logs: readonly Pick<Log, "timestamp">[];
    purchases: readonly Pick<Purchase, "timestamp">[];
    plans: PlanHistory | undefined;
  },
  rule: DayRule,
): Date {
  const moments = [
    ...data.logs.map((log) => log.timestamp.getTime()),
    ...data.purchases.map((purchase) => purchase.timestamp.getTime()),
    ...(data.plans === undefined ? [] : [planHistoryChangedAt(data.plans, rule).getTime()]),
  ];
  return new Date(Math.max(0, ...moments));
}

/**
 * What to write so a backup replaces `current` on every device: each live
 * record not in the backup becomes a tombstone, and the backup's records, Plan
 * history and settings are written fresh at `now`, so they win the merge. A
 * setting the backup has no saved value for is cleared to its default.
 */
export function replaceWithBackup(current: SyncData, imported: AppData, now: Date): SyncData {
  return {
    logs: replaceRecords(current.logs, imported.logs),
    purchases: replaceRecords(current.purchases, imported.purchases),
    plans: syncedValue(imported.plans, now),
    dayStart: syncedValue(imported.savedDayStart ?? null, now),
    canPrice: syncedValue(imported.savedCanPrice ?? null, now),
  };

  function replaceRecords<T extends { id: string }>(
    existing: readonly (T & RecordVersion)[],
    replacements: readonly T[],
  ): (T & RecordVersion)[] {
    const replaced = new Set(replacements.map((record) => record.id));
    return [
      ...existing
        .filter((record) => !record.deleted && !replaced.has(record.id))
        .map((record) => deleteRecord(record, now)),
      ...replacements.map((record) => freshRecord(record, now)),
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
    syncedValueKeys.every((key) => data[key] === undefined)
  );
}
