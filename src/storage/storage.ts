import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Log, Plan } from "../core";

type StoredLog = { id: string; timestamp: number };

interface PouchlessDB extends DBSchema {
  logs: { key: string; value: StoredLog };
  /** The Plan history, oldest first, keyed by an auto-incrementing number. */
  plans: { key: number; value: Plan };
}

export type AppStore = {
  listLogs(): Promise<Log[]>;
  addLog(log: Log): Promise<void>;
  /** Every Plan so far, oldest first. */
  listPlans(): Promise<Plan[]>;
  addPlan(plan: Plan): Promise<void>;
};

const toLog = (stored: StoredLog): Log => ({
  id: stored.id,
  timestamp: new Date(stored.timestamp),
});

const toStoredLog = (log: Log): StoredLog => ({
  id: log.id,
  timestamp: log.timestamp.getTime(),
});

export async function openAppStore(): Promise<AppStore> {
  // Ask the browser not to evict our data under storage pressure.
  void navigator.storage?.persist?.();

  const db: IDBPDatabase<PouchlessDB> = await openDB<PouchlessDB>("pouchless", 2, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) db.createObjectStore("logs", { keyPath: "id" });
      if (oldVersion < 2) db.createObjectStore("plans", { autoIncrement: true });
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
    async listPlans() {
      // Keys ascend in insertion order, so this is oldest first.
      return db.getAll("plans");
    },
    async addPlan(plan) {
      await db.add("plans", { ...plan });
    },
  };
}
