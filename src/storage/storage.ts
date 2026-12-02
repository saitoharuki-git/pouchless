import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Adjustment, AppData, DayStart, Log, Pace, Plan, Purchase } from "../core";

type StoredLog = { id: string; timestamp: number };

/** A Purchase as stored (database version 4, ticket 10); `price` is in euro cents. */
type StoredPurchase = { id: string; timestamp: number; price: number };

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

interface PouchlessDB extends DBSchema {
  logs: { key: string; value: StoredLog };
  /** The Plan history, oldest first, keyed by an auto-incrementing number. */
  plans: { key: number; value: StoredPlan };
  /** Device settings, one record per setting name (database version 3, ticket 08). */
  /** The Can Price is in euro cents (ticket 10). */
  settings: { key: "dayStart" | "canPrice"; value: DayStart | number };
  purchases: { key: string; value: StoredPurchase };
}

export type AppStore = {
  listLogs(): Promise<Log[]>;
  addLog(log: Log): Promise<void>;
  deleteLog(id: string): Promise<void>;
  /** Every Plan so far, oldest first. */
  listPlans(): Promise<Plan[]>;
  addPlan(plan: Plan): Promise<void>;
  /** Replaces the newest Plan, e.g. after a Repeat Step or Pace change. */
  replaceCurrentPlan(plan: Plan): Promise<void>;
  /** The saved day-start time; undefined when the user hasn't chosen one. */
  getDayStart(): Promise<DayStart | undefined>;
  setDayStart(dayStart: DayStart): Promise<void>;
  listPurchases(): Promise<Purchase[]>;
  addPurchase(purchase: Purchase): Promise<void>;
  deletePurchase(id: string): Promise<void>;
  /** The saved Can Price in euro cents; undefined when the user hasn't chosen one. */
  getCanPrice(): Promise<number | undefined>;
  setCanPrice(canPrice: number): Promise<void>;
  /** Replaces every Log, Plan, Purchase and setting with `data`, all or nothing. */
  replaceAll(data: AppData): Promise<void>;
};

const toLog = (stored: StoredLog): Log => ({
  id: stored.id,
  timestamp: new Date(stored.timestamp),
});

const toStoredLog = (log: Log): StoredLog => ({
  id: log.id,
  timestamp: log.timestamp.getTime(),
});

const toPurchase = (stored: StoredPurchase): Purchase => ({
  id: stored.id,
  timestamp: new Date(stored.timestamp),
  price: stored.price,
});

const toStoredPurchase = (purchase: Purchase): StoredPurchase => ({
  id: purchase.id,
  timestamp: purchase.timestamp.getTime(),
  price: purchase.price,
});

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

export async function openAppStore(): Promise<AppStore> {
  // Ask the browser not to evict the Logs under storage pressure (ADR-0002).
  // iOS may decline; exporting a backup from Settings is the backstop.
  void navigator.storage?.persist?.();

  const db: IDBPDatabase<PouchlessDB> = await openDB<PouchlessDB>("pouchless", 4, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) db.createObjectStore("logs", { keyPath: "id" });
      if (oldVersion < 2) db.createObjectStore("plans", { autoIncrement: true });
      if (oldVersion < 3) db.createObjectStore("settings");
      if (oldVersion < 4) db.createObjectStore("purchases", { keyPath: "id" });
    },
    blocking() {
      // Another page (e.g. a newer version of the app) needs to upgrade or delete
      // the database. Holding this connection open would stall it forever, so
      // let go and reload to pick up the new version.
      db.close();
      location.reload();
    },
  });

  return {
    async listLogs() {
      return (await db.getAll("logs")).map(toLog);
    },
    async addLog(log) {
      await db.add("logs", toStoredLog(log));
    },
    async deleteLog(id) {
      await db.delete("logs", id);
    },
    async listPlans() {
      // Keys ascend in insertion order, so this is oldest first.
      return (await db.getAll("plans")).map(toPlan);
    },
    async addPlan(plan) {
      await db.add("plans", toStoredPlan(plan));
    },
    async replaceCurrentPlan(plan) {
      const tx = db.transaction("plans", "readwrite");
      const newest = await tx.store.openCursor(null, "prev");
      if (newest === null) throw new Error("There is no Plan to replace.");
      await newest.update(toStoredPlan(plan));
      await tx.done;
    },
    async getDayStart() {
      const stored = (await db.get("settings", "dayStart")) as DayStart | undefined;
      return stored && { hours: stored.hours, minutes: stored.minutes };
    },
    async setDayStart(dayStart) {
      await db.put("settings", { hours: dayStart.hours, minutes: dayStart.minutes }, "dayStart");
    },
    async listPurchases() {
      return (await db.getAll("purchases")).map(toPurchase);
    },
    async addPurchase(purchase) {
      await db.add("purchases", toStoredPurchase(purchase));
    },
    async deletePurchase(id) {
      await db.delete("purchases", id);
    },
    async getCanPrice() {
      return (await db.get("settings", "canPrice")) as number | undefined;
    },
    async setCanPrice(canPrice) {
      await db.put("settings", canPrice, "canPrice");
    },
    async replaceAll(data) {
      // One transaction: if any write fails, IndexedDB rolls back every store.
      const tx = db.transaction(["logs", "plans", "settings", "purchases"], "readwrite");
      const logs = tx.objectStore("logs");
      const plans = tx.objectStore("plans");
      const settings = tx.objectStore("settings");
      const purchases = tx.objectStore("purchases");
      await Promise.all([logs.clear(), plans.clear(), settings.clear(), purchases.clear()]);
      await Promise.all([
        ...data.logs.map((log) => logs.add(toStoredLog(log))),
        ...data.plans.map((plan) => plans.add(toStoredPlan(plan))),
        ...data.purchases.map((purchase) => purchases.add(toStoredPurchase(purchase))),
        ...(data.savedDayStart === undefined
          ? []
          : [settings.put({ ...data.savedDayStart }, "dayStart")]),
        ...(data.savedCanPrice === undefined ? [] : [settings.put(data.savedCanPrice, "canPrice")]),
        tx.done,
      ]);
    },
  };
}
