import {
  openDB,
  type DBSchema,
  type IDBPDatabase,
  type IDBPTransaction,
  type StoreNames,
} from "idb";
import {
  dayStartSetting,
  deleteRecord,
  freshRecord,
  lastChangedBeforeSync,
  liveRecords,
  noSyncData,
  planHistoryChangedAt,
  replaceWithBackup,
  syncedValue,
  type Adjustment,
  type AppData,
  type DayRule,
  type DayStart,
  type Log,
  type Pace,
  type Plan,
  type PlanHistory,
  type Purchase,
  type SyncData,
  type SyncedValue,
} from "../core";
import type { Replica, SyncState } from "../sync/engine";

/**
 * What every stored Log and Purchase has. `updatedAt` and `deleted` arrived
 * with sync (database version 5); a deleted record is kept as a tombstone.
 */
type StoredRecord = { id: string; timestamp: number; updatedAt: number; deleted: boolean };

/** A Log as stored. */
type StoredLog = StoredRecord;

/** A Purchase as stored (database version 4, ticket 10); `price` is in euro cents. */
type StoredPurchase = StoredRecord & { price: number };

/**
 * A Plan as stored. `pace` is the initial Pace. Plans saved before adjustments
 * existed (database version 2, ticket 03) have no `adjustments` field.
 */
type StoredPlan = {
  baseline: number;
  pace: Pace;
  startDay: string;
  adjustments?: Adjustment[];
};

/** A synced setting and when it last changed; `value` null means cleared to its default. */
type StoredValue<T> = { value: T | null; updatedAt: number };

/** What the settings store holds under each key (database version 5). */
type Settings = {
  dayStart: StoredValue<DayStart>;
  /** The Can Price in euro cents (ticket 10). */
  canPrice: StoredValue<number>;
  /** When the Plan history last changed; the Plans themselves are in `plans`. */
  plansUpdatedAt: number;
  /** Where sync has got to. */
  sync: { cursor: string | null; lastSyncedAt: number | null };
};

type SettingKey = keyof Settings;

interface PouchlessDB extends DBSchema {
  logs: { key: string; value: StoredLog };
  /** The Plan history, oldest first, keyed by an auto-incrementing number. */
  plans: { key: number; value: StoredPlan };
  /** One record per setting name (database version 3, ticket 08). */
  settings: { key: SettingKey; value: Settings[SettingKey] };
  purchases: { key: string; value: StoredPurchase };
}

/** How the app reads its data. */
type StoreReads = {
  /** The Logs not deleted. */
  listLogs(): Promise<Log[]>;
  /** Every Plan so far, oldest first. */
  listPlans(): Promise<Plan[]>;
  /** The saved day-start time; undefined when the user hasn't chosen one. */
  getDayStart(): Promise<DayStart | undefined>;
  /** The Purchases not deleted. */
  listPurchases(): Promise<Purchase[]>;
  /** The saved Can Price in euro cents; undefined when the user hasn't chosen one. */
  getCanPrice(): Promise<number | undefined>;
};

/** How the app changes its data. Each one is reported to the `onWrite` listeners. */
type StoreWrites = {
  addLog(log: Log): Promise<void>;
  /** Keeps the Log as a tombstone, so the delete can sync. */
  deleteLog(id: string): Promise<void>;
  addPlan(plan: Plan): Promise<void>;
  /** Replaces the newest Plan, e.g. after a Repeat Step or Pace change. */
  replaceCurrentPlan(plan: Plan): Promise<void>;
  setDayStart(dayStart: DayStart): Promise<void>;
  addPurchase(purchase: Purchase): Promise<void>;
  /** Keeps the Purchase as a tombstone, so the delete can sync. */
  deletePurchase(id: string): Promise<void>;
  setCanPrice(canPrice: number): Promise<void>;
  /**
   * Replaces every Log, Plan, Purchase and setting with `data`, all or nothing,
   * keeping the replaced records as tombstones so the import can sync.
   */
  replaceAll(data: AppData): Promise<void>;
};

export type AppStore = StoreReads &
  StoreWrites & {
    /**
     * Calls `listener` after each write through this store, but not after the
     * sync engine's own writes through `replica`. Returns the unsubscribe.
     */
    onWrite(listener: () => void): () => void;
    /** The same data as the sync engine reads and writes it. */
    replica: Replica;
  };

/** The time a write is stamped with: this device's clock. */
const now = () => new Date();

const allStores = ["logs", "plans", "settings", "purchases"] as const;
type AllStoresTx<Mode extends IDBTransactionMode = "readwrite"> = IDBPTransaction<
  PouchlessDB,
  typeof allStores,
  Mode
>;

/** A stored Log or Purchase as the core sees it; other fields, such as `price`, are kept. */
const toSynced = <T extends StoredRecord>({ timestamp, updatedAt, ...rest }: T) => ({
  ...rest,
  timestamp: new Date(timestamp),
  updatedAt: new Date(updatedAt),
});

/** A Log or Purchase as stored. */
const toStored = <T extends { timestamp: Date; updatedAt: Date }>({
  timestamp,
  updatedAt,
  ...rest
}: T) => ({ ...rest, timestamp: timestamp.getTime(), updatedAt: updatedAt.getTime() });

const toPlan = (stored: StoredPlan): Plan => ({
  baseline: stored.baseline,
  initialPace: stored.pace,
  startDay: stored.startDay,
  adjustments: stored.adjustments ?? [],
});

const toStoredPlan = (plan: Plan): StoredPlan => ({
  baseline: plan.baseline,
  pace: plan.initialPace,
  startDay: plan.startDay,
  adjustments: plan.adjustments.map((adjustment) => ({ ...adjustment })),
});

const toSyncedValue = <T>(stored: StoredValue<T> | undefined) =>
  stored && { value: stored.value, updatedAt: new Date(stored.updatedAt) };

const toStoredValue = <T>(synced: SyncedValue<T | null>): StoredValue<T> => ({
  value: synced.value,
  updatedAt: synced.updatedAt.getTime(),
});

/** Everything that syncs, read in `tx`. */
async function readSyncData(tx: AllStoresTx<IDBTransactionMode>): Promise<SyncData> {
  const settings = tx.objectStore("settings");
  const [logs, purchases, plans, plansUpdatedAt, dayStart, canPrice] = await Promise.all([
    tx.objectStore("logs").getAll(),
    tx.objectStore("purchases").getAll(),
    tx.objectStore("plans").getAll(),
    settings.get("plansUpdatedAt") as Promise<Settings["plansUpdatedAt"] | undefined>,
    settings.get("dayStart") as Promise<Settings["dayStart"] | undefined>,
    settings.get("canPrice") as Promise<Settings["canPrice"] | undefined>,
  ]);
  const [firstPlan, ...laterPlans] = plans.map(toPlan);
  return {
    logs: logs.map(toSynced),
    purchases: purchases.map(toSynced),
    plans:
      firstPlan === undefined || plansUpdatedAt === undefined
        ? undefined
        : { value: [firstPlan, ...laterPlans], updatedAt: new Date(plansUpdatedAt) },
    dayStart: toSyncedValue(dayStart),
    canPrice: toSyncedValue(canPrice),
  };
}

/** Writes `data` over the records and values with the same id or key, in `tx`. */
async function writeSyncData(tx: AllStoresTx, data: SyncData): Promise<void> {
  const settings = tx.objectStore("settings");
  await Promise.all([
    ...data.logs.map((log) => tx.objectStore("logs").put(toStored(log))),
    ...data.purchases.map((purchase) => tx.objectStore("purchases").put(toStored(purchase))),
    ...(data.dayStart === undefined
      ? []
      : [settings.put(toStoredValue(data.dayStart), "dayStart")]),
    ...(data.canPrice === undefined
      ? []
      : [settings.put(toStoredValue(data.canPrice), "canPrice")]),
  ]);
  if (data.plans !== undefined) await writePlans(tx, data.plans.value, data.plans.updatedAt);
}

/** Replaces the whole Plan history, changed at `updatedAt`. */
async function writePlans(tx: AllStoresTx, history: PlanHistory, updatedAt: Date): Promise<void> {
  const plans = tx.objectStore("plans");
  await plans.clear();
  await Promise.all([
    ...history.map((plan) => plans.add(toStoredPlan(plan))),
    tx.objectStore("settings").put(updatedAt.getTime(), "plansUpdatedAt"),
  ]);
}

/**
 * Database version 5 (sync): stamps every existing Log and Purchase with its
 * own timestamp, the Plan history with its latest Plan start or Adjustment,
 * and each setting with the latest of those, so this device's data merges
 * with another's by when it really changed, not by when each device upgraded.
 */
async function upgradeForSync(
  tx: IDBPTransaction<PouchlessDB, StoreNames<PouchlessDB>[], "versionchange">,
): Promise<void> {
  const settings = tx.objectStore("settings");
  // Version 4 stores each setting as its bare value.
  const savedDayStart = (await settings.get("dayStart")) as DayStart | undefined;
  const rule: DayRule = {
    dayStart: dayStartSetting(savedDayStart),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
  const records = { logs: [] as { timestamp: Date }[], purchases: [] as { timestamp: Date }[] };
  for (const name of ["logs", "purchases"] as const) {
    for (
      let cursor = await tx.objectStore(name).openCursor();
      cursor;
      cursor = await cursor.continue()
    ) {
      const stored = { ...cursor.value, updatedAt: cursor.value.timestamp, deleted: false };
      await cursor.update(stored);
      records[name].push({ timestamp: new Date(stored.timestamp) });
    }
  }
  const [firstPlan, ...laterPlans] = (await tx.objectStore("plans").getAll()).map(toPlan);
  const plans: PlanHistory | undefined =
    firstPlan === undefined ? undefined : [firstPlan, ...laterPlans];
  if (plans !== undefined) {
    await settings.put(planHistoryChangedAt(plans, rule).getTime(), "plansUpdatedAt");
  }
  const settingsChangedAt = lastChangedBeforeSync({ ...records, plans }, rule).getTime();
  for (const key of ["dayStart", "canPrice"] as const) {
    const old: unknown = await settings.get(key);
    if (old !== undefined) {
      await settings.put({ value: old, updatedAt: settingsChangedAt } as Settings[typeof key], key);
    }
  }
}

export async function openAppStore(): Promise<AppStore> {
  // Ask the browser not to evict the Logs under storage pressure (ADR-0002).
  // iOS may decline; exporting a backup from Settings is the backstop.
  void navigator.storage?.persist?.();

  const db: IDBPDatabase<PouchlessDB> = await openDB<PouchlessDB>("pouchless", 5, {
    async upgrade(db, oldVersion, _newVersion, tx) {
      if (oldVersion < 1) db.createObjectStore("logs", { keyPath: "id" });
      if (oldVersion < 2) db.createObjectStore("plans", { autoIncrement: true });
      if (oldVersion < 3) db.createObjectStore("settings");
      if (oldVersion < 4) db.createObjectStore("purchases", { keyPath: "id" });
      if (oldVersion >= 1 && oldVersion < 5) await upgradeForSync(tx);
    },
    blocking() {
      // Another page (e.g. a newer version of the app) needs to upgrade or delete
      // the database. Holding this connection open would stall it forever, so
      // let go and reload to pick up the new version.
      db.close();
      location.reload();
    },
  });

  /** Runs `change` on everything that syncs and writes what it returns, in one transaction. */
  async function update(change: (current: SyncData) => SyncData): Promise<void> {
    const tx = db.transaction(allStores, "readwrite");
    await writeSyncData(tx, change(await readSyncData(tx)));
    await tx.done;
  }

  /** Keeps the Log or Purchase `id` as a tombstone. */
  async function deleteFrom(name: "logs" | "purchases", id: string): Promise<void> {
    await update((current) => ({
      ...noSyncData,
      [name]: current[name]
        .filter((record) => record.id === id)
        .map((record) => deleteRecord(record, now())),
    }));
  }

  const getSetting = <K extends SettingKey>(key: K) =>
    db.get("settings", key) as Promise<Settings[K] | undefined>;

  const replica: Replica = {
    read() {
      return readSyncData(db.transaction(allStores, "readonly"));
    },
    update,
    async readSyncState() {
      const stored = await getSetting("sync");
      return {
        cursor: stored?.cursor ?? null,
        lastSyncedAt: stored?.lastSyncedAt == null ? null : new Date(stored.lastSyncedAt),
      };
    },
    async saveSyncState(state: SyncState) {
      await db.put(
        "settings",
        { cursor: state.cursor, lastSyncedAt: state.lastSyncedAt?.getTime() ?? null },
        "sync",
      );
    },
  };

  const writes: StoreWrites = {
    async addLog(log) {
      await db.add("logs", toStored(freshRecord(log, now())));
    },
    deleteLog: (id) => deleteFrom("logs", id),
    async addPlan(plan) {
      await update((current) => ({
        ...noSyncData,
        plans: syncedValue(
          current.plans === undefined ? [plan] : [...current.plans.value, plan],
          now(),
        ),
      }));
    },
    async replaceCurrentPlan(plan) {
      await update((current) => {
        if (current.plans === undefined) throw new Error("There is no Plan to replace.");
        const [first, ...later] = current.plans.value;
        const plans: PlanHistory =
          later.length === 0 ? [plan] : [first, ...later.slice(0, -1), plan];
        return { ...noSyncData, plans: syncedValue(plans, now()) };
      });
    },
    async setDayStart(dayStart) {
      const value = { hours: dayStart.hours, minutes: dayStart.minutes };
      await db.put("settings", toStoredValue(syncedValue(value, now())), "dayStart");
    },
    async addPurchase(purchase) {
      await db.add("purchases", toStored(freshRecord(purchase, now())));
    },
    deletePurchase: (id) => deleteFrom("purchases", id),
    async setCanPrice(canPrice) {
      await db.put("settings", toStoredValue(syncedValue(canPrice, now())), "canPrice");
    },
    async replaceAll(data) {
      // One transaction: if any write fails, IndexedDB rolls back every store.
      await update((current) => replaceWithBackup(current, data, now()));
    },
  };

  const writeListeners = new Set<() => void>();

  return {
    async listLogs() {
      return liveRecords((await db.getAll("logs")).map(toSynced));
    },
    async listPlans() {
      // Keys ascend in insertion order, so this is oldest first.
      return (await db.getAll("plans")).map(toPlan);
    },
    async getDayStart() {
      const stored = (await getSetting("dayStart"))?.value;
      return stored == null ? undefined : { hours: stored.hours, minutes: stored.minutes };
    },
    async listPurchases() {
      return liveRecords((await db.getAll("purchases")).map(toSynced));
    },
    async getCanPrice() {
      return (await getSetting("canPrice"))?.value ?? undefined;
    },
    ...reportingWrites(writes, () => {
      for (const listener of writeListeners) listener();
    }),
    onWrite(listener) {
      writeListeners.add(listener);
      return () => writeListeners.delete(listener);
    },
    replica,
  };
}

/** `writes`, each calling `report` once it has succeeded. */
function reportingWrites(writes: StoreWrites, report: () => void): StoreWrites {
  return Object.fromEntries(
    Object.entries(writes).map(([name, write]: [string, (...args: never[]) => Promise<void>]) => [
      name,
      async (...args: never[]) => {
        await write(...args);
        report();
      },
    ]),
  ) as StoreWrites;
}
