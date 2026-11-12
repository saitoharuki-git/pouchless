import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Log } from "../core";

type StoredLog = { id: string; timestamp: number };

interface PouchlessDB extends DBSchema {
  logs: { key: string; value: StoredLog };
}

export type LogStore = {
  listLogs(): Promise<Log[]>;
  addLog(log: Log): Promise<void>;
};

const toLog = (stored: StoredLog): Log => ({
  id: stored.id,
  timestamp: new Date(stored.timestamp),
});

const toStoredLog = (log: Log): StoredLog => ({
  id: log.id,
  timestamp: log.timestamp.getTime(),
});

export async function openLogStore(): Promise<LogStore> {
  // Ask the browser not to evict our data under storage pressure.
  void navigator.storage?.persist?.();

  const db: IDBPDatabase<PouchlessDB> = await openDB<PouchlessDB>("pouchless", 1, {
    upgrade(db) {
      db.createObjectStore("logs", { keyPath: "id" });
    },
  });

  return {
    async listLogs() {
      return (await db.getAll("logs")).map(toLog);
    },
    async addLog(log) {
      await db.add("logs", toStoredLog(log));
    },
  };
}
