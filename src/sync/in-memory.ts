import type { SyncData } from "../core";
import type { Remote, Replica, SyncState } from "./engine";

const nothing: SyncData = {
  logs: [],
  purchases: [],
  plans: undefined,
  dayStart: undefined,
  canPrice: undefined,
};

/** Writes `written` over `data`: records by id, values when given. */
function writeOver(data: SyncData, written: SyncData): SyncData {
  const byId = <T extends { id: string }>(records: readonly T[], over: readonly T[]) => [
    ...new Map([...records, ...over].map((record) => [record.id, record])).values(),
  ];
  return {
    logs: byId(data.logs, written.logs),
    purchases: byId(data.purchases, written.purchases),
    plans: written.plans ?? data.plans,
    dayStart: written.dayStart ?? data.dayStart,
    canPrice: written.canPrice ?? data.canPrice,
  };
}

/** A device's data held in memory, for tests. */
export class InMemoryReplica implements Replica {
  private data = nothing;
  private state: SyncState = { cursor: null, lastSyncedAt: null };

  async read() {
    return this.data;
  }

  async update(change: (current: SyncData) => SyncData) {
    this.data = writeOver(this.data, change(this.data));
  }

  async readSyncState() {
    return this.state;
  }

  async saveSyncState(state: SyncState) {
    this.state = state;
  }
}

/**
 * A server held in memory, for tests. Each push is one numbered revision, and
 * the cursor is the last revision pulled.
 */
export class InMemoryRemote implements Remote {
  private revisions: SyncData[] = [];
  private pushFails = false;

  /** Makes the next push throw, as if the network dropped. */
  failNextPush() {
    this.pushFails = true;
  }

  async push(changes: SyncData) {
    if (this.pushFails) {
      this.pushFails = false;
      throw new Error("The push failed.");
    }
    this.revisions.push(changes);
  }

  async pull(cursor: string | null) {
    const from = cursor === null ? 0 : Number(cursor);
    const changes = this.revisions.slice(from).reduce(writeOver, nothing);
    return { changes, cursor: String(this.revisions.length) };
  }
}
