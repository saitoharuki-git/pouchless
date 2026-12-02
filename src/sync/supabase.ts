import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Remote } from "./engine";
import {
  fromRows,
  parseTimestamp,
  toRows,
  type LogRow,
  type PurchaseRow,
  type Rows,
  type ValueRow,
} from "./rows";

/** A client for the project at `url`. */
export function connectSupabase({
  url,
  publishableKey,
}: {
  url: string;
  publishableKey: string;
}): SupabaseClient {
  // The session is kept in localStorage and refreshed in the background (the
  // defaults). Sign-in is by code, never by a link back into the app.
  return createClient(url, publishableKey, { auth: { detectSessionInUrl: false } });
}

/** Rows per request, below PostgREST's usual 1,000-row limit on reads. */
const PAGE_SIZE = 500;

/**
 * How far back each pull reaches before its cursor. `synced_at` is the time a
 * write's transaction started, so a write still committing when another
 * device pulls can land just before that pull's cursor. Pulling a row twice
 * is harmless: the merge keeps whichever copy is newer.
 */
const CURSOR_OVERLAP_MS = 60_000;

const columns = {
  logs: "id, timestamp, updated_at, deleted, synced_at",
  purchases: "id, timestamp, price, updated_at, deleted, synced_at",
  values: "key, value, updated_at, synced_at",
} as const;

type Table = keyof typeof columns;
type Synced<Row> = Row & { synced_at: string };

/**
 * The sync engine's server: the signed-in user's rows in the tables of
 * `supabase/schema.sql`. Row Level Security limits every read and write to
 * that user, and `user_id` defaults to them, so it's never sent. The cursor is
 * the latest `synced_at` pulled, as an ISO timestamp.
 */
export function supabaseRemote(client: SupabaseClient): Remote {
  async function pullTable<Row>(table: Table, since: string | null): Promise<Synced<Row>[]> {
    const rows: Synced<Row>[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      let query = client.from(table).select(columns[table]);
      if (since !== null) query = query.gt("synced_at", since);
      const { data, error } = await query
        .order("synced_at")
        .order(table === "values" ? "key" : "id")
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      const page = data as unknown as Synced<Row>[];
      rows.push(...page);
      if (page.length < PAGE_SIZE) return rows;
    }
  }

  async function pushTable(table: Table, rows: readonly object[]): Promise<void> {
    for (let from = 0; from < rows.length; from += PAGE_SIZE) {
      // With no `onConflict`, PostgREST upserts on the primary key: (user_id, id)
      // or (user_id, key), with `user_id` filled in by its default.
      const { error } = await client.from(table).upsert(rows.slice(from, from + PAGE_SIZE));
      if (error) throw error;
    }
  }

  return {
    async push(changes) {
      const rows = toRows(changes);
      await pushTable("logs", rows.logs);
      await pushTable("purchases", rows.purchases);
      await pushTable("values", rows.values);
    },

    async pull(cursor) {
      const since =
        cursor === null
          ? null
          : new Date(parseTimestamp(cursor).getTime() - CURSOR_OVERLAP_MS).toISOString();
      const [logs, purchases, values] = await Promise.all([
        pullTable<LogRow>("logs", since),
        pullTable<PurchaseRow>("purchases", since),
        pullTable<ValueRow>("values", since),
      ]);
      const rows: Rows = { logs, purchases, values };
      const latest = [...logs, ...purchases, ...values].reduce<string | null>(
        (later, row) =>
          later === null || parseTimestamp(row.synced_at) > parseTimestamp(later)
            ? row.synced_at
            : later,
        cursor,
      );
      return { changes: fromRows(rows), cursor: latest };
    },
  };
}
