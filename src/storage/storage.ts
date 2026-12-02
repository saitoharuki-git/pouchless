import {
  openDB,
  type DBSchema,
  type IDBPDatabase,
  type IDBPTransaction,
  type StoreNames,
} from "idb";
import {
  deleteRecord,
  liveRecords,
  replaceWithBackup,
  type Adjustment,
  type AppData,
  type DayStart,
  type Log,
  type Pace,
  type Plan,
  type PlanHistory,
  type Purchase,
  type SyncData,
  type SyncedLog,
  type SyncedPurchase,
} from "../core";
import type { Replica, SyncState } from "../sync/engine";

/**
 * A Log as stored. `updatedAt` and `deleted` arrived with sync (database
 * version 5); a deleted Log is kept as a tombstone.
 */
type StoredLog = { id: string; timestamp: number; updatedAt: number; deleted: boolean };

/** A Purchase as stored (database version 4, ticket 10); `price` is in euro cents. */
type StoredPurchase = StoredLog & { price: number };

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

/** A synced value and when it last changed; `value` null means reset to the default. */
type StoredStamped<T> = { value: T | null; updatedAt: number };

/** What the settings store holds under each key (database version 5). */
type Settings = {
  dayStart: StoredStamped<DayStart>;
  /** The Can Price in euro cents (ticket 10). */
  canPrice: StoredStamped<number>;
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

export type AppStore = {
  /** The Logs not deleted. */
  listLogs(): Promise<Log[]>;
  addLog(log: Log): Promise<void>;
  /** Keeps the Log as a tombstone, so the delete can sync. */
  deleteLog(id: string): Promise<void>;
  /** Every Plan so far, oldest first. */
  listPlans(): Promise<Plan[]>;
  addPlan(plan: Plan): Promise<void>;
  /** Replaces the newest Plan, e.g. after a Repeat Step or Pace change. */
  replaceCurrentPlan(plan: Plan): Promise<void>;
  /** The saved day-start time; undefined when the user hasn't chosen one. */
  getDayStart(): Promise<DayStart | undefined>;
  setDayStart(dayStart: DayStart): Promise<void>;
  /** The Purchases not deleted. */
  listPurchases(): Promise<Purchase[]>;
  addPurchase(purchase: Purchase): Promise<void>;
  /** Keeps the Purchase as a tombstone, so the delete can sync. */
  deletePurchase(id: string): Promise<void>;
  /** The saved Can Price in euro cents; undefined when the user hasn't chosen one. */
  getCanPrice(): Promise<number | undefined>;
  setCanPrice(canPrice: number): Promise<void>;
  /**
   * Replaces every Log, Plan, Purchase and setting with `data`, all or nothing,
   * keeping the replaced records as tombstones so the import can sync.
   */
  replaceAll(data: AppData): Promise<void>;
  /** The same data as the sync engine reads and writes it. */
  replica: Replica;
};

const allStores = ["logs", "plans", "settings", "purchases"] as const;
type AllStoresTx<Mode extends IDBTransactionMode = "readwrite"> = IDBPTransaction<
  PouchlessDB,
  typeof allStores,
  Mode
>;

const toSyncedLog = (stored: StoredLog): SyncedLog => ({
  id: stored.id,
  timestamp: new Date(stored.timestamp),
  updatedAt: new Date(stored.updatedAt),
  deleted: stored.deleted,
});

const toStoredLog = (log: SyncedLog): StoredLog => ({
  id: log.id,
  timestamp: log.timestamp.getTime(),
  updatedAt: log.updatedAt.getTime(),
  deleted: log.deleted,
});

const toSyncedPurchase = (stored: StoredPurchase): SyncedPurchase => ({
  ...toSyncedLog(stored),
  price: stored.price,
});

const toStoredPurchase = (purchase: SyncedPurchase): StoredPurchase => ({
  ...toStoredLog(purchase),
  price: purchase.price,
});

/** A new record, written at `now`. */
const fresh = <T>(record: T, now: Date) => ({ ...record, updatedAt: now, deleted: false });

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

const toStamped = <T>(stored: StoredStamped<T> | undefined) =>
  stored && { value: stored.value, updatedAt: new Date(stored.updatedAt) };

const toStoredStamped = <T>(stamped: { value: T | null; updatedAt: Date }): StoredStamped<T> => ({
  value: stamped.value,
  updatedAt: stamped.updatedAt.getTime(),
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
    logs: logs.map(toSyncedLog),
    purchases: purchases.map(toSyncedPurchase),
    plans:
      firstPlan === undefined || plansUpdatedAt === undefined
        ? undefined
        : { value: [firstPlan, ...laterPlans], updatedAt: new Date(plansUpdatedAt) },
    dayStart: toStamped(dayStart),
    canPrice: toStamped(canPrice),
  };
}

/** Writes `data` over the records and values with the same id or key, in `tx`. */
async function writeSyncData(tx: AllStoresTx, data: SyncData): Promise<void> {
  const settings = tx.objectStore("settings");
  await Promise.all([
    ...data.logs.map((log) => tx.objectStore("logs").put(toStoredLog(log))),
    ...data.purchases.map((purchase) =>
      tx.objectStore("purchases").put(toStoredPurchase(purchase)),
    ),
    ...(data.dayStart === undefined
      ? []
      : [settings.put(toStoredStamped(data.dayStart), "dayStart")]),
    ...(data.canPrice === undefined
      ? []
      : [settings.put(toStoredStamped(data.canPrice), "canPrice")]),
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
 * own timestamp, and the Plan history and settings with the upgrade time, so
 * they can merge with another device's.
 */
async function upgradeForSync(
  tx: IDBPTransaction<PouchlessDB, StoreNames<PouchlessDB>[], "versionchange">,
): Promise<void> {
  const now = Date.now();
  for (const name of ["logs", "purchases"] as const) {
    for (
      let cursor = await tx.objectStore(name).openCursor();
      cursor;
      cursor = await cursor.continue()
    ) {
      await cursor.update({ ...cursor.value, updatedAt: cursor.value.timestamp, deleted: false });
    }
  }
  const settings = tx.objectStore("settings");
  for (const key of ["dayStart", "canPrice"] as const) {
    const old: unknown = await settings.get(key);
    if (old !== undefined)
      await settings.put({ value: old, updatedAt: now } as Settings[typeof key], key);
  }
  if ((await tx.objectStore("plans").count()) > 0) await settings.put(now, "plansUpdatedAt");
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

  async function deleteLog(id: string) {
    const tx = db.transaction("logs", "readwrite");
    const stored = await tx.store.get(id);
    if (stored !== undefined) {
      await tx.store.put(toStoredLog(deleteRecord(toSyncedLog(stored), new Date())));
    }
    await tx.done;
  }

  async function deletePurchase(id: string) {
    const tx = db.transaction("purchases", "readwrite");
    const stored = await tx.store.get(id);
    if (stored !== undefined) {
      await tx.store.put(toStoredPurchase(deleteRecord(toSyncedPurchase(stored), new Date())));
    }
    await tx.done;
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

  return {
    async listLogs() {
      return liveRecords((await db.getAll("logs")).map(toSyncedLog));
    },
    async addLog(log) {
      await db.add("logs", toStoredLog(fresh(log, new Date())));
    },
    deleteLog,
    async listPlans() {
      // Keys ascend in insertion order, so this is oldest first.
      return (await db.getAll("plans")).map(toPlan);
    },
    async addPlan(plan) {
      const tx = db.transaction(["plans", "settings"], "readwrite");
      await Promise.all([
        tx.objectStore("plans").add(toStoredPlan(plan)),
        tx.objectStore("settings").put(Date.now(), "plansUpdatedAt"),
        tx.done,
      ]);
    },
    async replaceCurrentPlan(plan) {
      const tx = db.transaction(["plans", "settings"], "readwrite");
      const newest = await tx.objectStore("plans").openCursor(null, "prev");
      if (newest === null) throw new Error("There is no Plan to replace.");
      await newest.update(toStoredPlan(plan));
      await tx.objectStore("settings").put(Date.now(), "plansUpdatedAt");
      await tx.done;
    },
    async getDayStart() {
      const stored = (await getSetting("dayStart"))?.value;
      return stored == null ? undefined : { hours: stored.hours, minutes: stored.minutes };
    },
    async setDayStart(dayStart) {
      const value = { hours: dayStart.hours, minutes: dayStart.minutes };
      await db.put("settings", { value, updatedAt: Date.now() }, "dayStart");
    },
    async listPurchases() {
      return liveRecords((await db.getAll("purchases")).map(toSyncedPurchase));
    },
    async addPurchase(purchase) {
      await db.add("purchases", toStoredPurchase(fresh(purchase, new Date())));
    },
    deletePurchase,
    async getCanPrice() {
      return (await getSetting("canPrice"))?.value ?? undefined;
    },
    async setCanPrice(canPrice) {
      await db.put("settings", { value: canPrice, updatedAt: Date.now() }, "canPrice");
    },
    async replaceAll(data) {
      // One transaction: if any write fails, IndexedDB rolls back every store.
      await update((current) => replaceWithBackup(current, data, new Date()));
    },
    replica,
  };
}
