import { mergeRemote, noSyncData, type SyncData } from "../core";
import type { Remote, Replica, SyncState } from "./engine";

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
  private data = noSyncData;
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
 * A server held in memory, for tests. Like `supabase/schema.sql`, it keeps its
 * copy of a record or value when a push brings an older one (a tie goes to a
 * deleted record, then to the push). Each push is one numbered revision, and
 * the cursor is the last revision pulled.
 */
export class InMemoryRemote implements Remote {
  /** Every record and value, each with the revision that last wrote it. */
  private saved: { data: SyncData; revision: number }[] = [];
  private revision = 0;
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
    const current = this.saved.map(({ data }) => data).reduce(writeOver, noSyncData);
    this.revision += 1;
    this.saved.push({ data: mergeRemote(current, changes), revision: this.revision });
  }

  async pull(cursor: string | null) {
    const from = cursor === null ? 0 : Number(cursor);
    const changes = this.saved
      .filter(({ revision }) => revision > from)
      .map(({ data }) => data)
      .reduce(writeOver, noSyncData);
    return { changes, cursor: String(this.revision) };
  }
}
