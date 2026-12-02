import type { DayStart, PlanHistory, Stamped, SyncData } from "../core";

/** A row of `logs` as sent and read, without `user_id` and `synced_at` (see `supabase/schema.sql`). */
export type LogRow = { id: string; timestamp: string; updated_at: string; deleted: boolean };

/** A row of `purchases`; `price` is in euro cents. */
export type PurchaseRow = LogRow & { price: number };

/**
 * A row of `values`. `value` wraps the app's value, because the column is
 * `jsonb not null` and PostgREST stores a JSON null as SQL NULL, which a
 * setting reset to its default would need.
 */
export type ValueRow =
  | { key: "plans"; value: { value: PlanHistory }; updated_at: string }
  | { key: "dayStart"; value: { value: DayStart | null }; updated_at: string }
  | { key: "canPrice"; value: { value: number | null }; updated_at: string };

export type Rows = { logs: LogRow[]; purchases: PurchaseRow[]; values: ValueRow[] };

const iso = (date: Date) => date.toISOString();

/**
 * Reads a timestamp from the server. Postgres writes microseconds, which not
 * every browser parses, so the fraction is cut to milliseconds first.
 */
export function parseTimestamp(text: string): Date {
  return new Date(text.replace(/(\.\d{3})\d+/, "$1"));
}

/** `data` as rows for the server's tables. */
export function toRows(data: SyncData): Rows {
  const values: ValueRow[] = [];
  const stamp = <T>(stamped: Stamped<T>) => ({
    value: { value: stamped.value },
    updated_at: iso(stamped.updatedAt),
  });
  if (data.plans !== undefined) values.push({ key: "plans", ...stamp(data.plans) });
  if (data.dayStart !== undefined) values.push({ key: "dayStart", ...stamp(data.dayStart) });
  if (data.canPrice !== undefined) values.push({ key: "canPrice", ...stamp(data.canPrice) });
  return {
    logs: data.logs.map((log) => ({
      id: log.id,
      timestamp: iso(log.timestamp),
      updated_at: iso(log.updatedAt),
      deleted: log.deleted,
    })),
    purchases: data.purchases.map((purchase) => ({
      id: purchase.id,
      timestamp: iso(purchase.timestamp),
      price: purchase.price,
      updated_at: iso(purchase.updatedAt),
      deleted: purchase.deleted,
    })),
    values,
  };
}

/** Rows read from the server's tables as sync data. */
export function fromRows(rows: Rows): SyncData {
  const data: SyncData = {
    logs: rows.logs.map((row) => ({
      id: row.id,
      timestamp: parseTimestamp(row.timestamp),
      updatedAt: parseTimestamp(row.updated_at),
      deleted: row.deleted,
    })),
    purchases: rows.purchases.map((row) => ({
      id: row.id,
      timestamp: parseTimestamp(row.timestamp),
      price: row.price,
      updatedAt: parseTimestamp(row.updated_at),
      deleted: row.deleted,
    })),
    plans: undefined,
    dayStart: undefined,
    canPrice: undefined,
  };
  for (const row of rows.values) {
    const updatedAt = parseTimestamp(row.updated_at);
    if (row.key === "plans") data.plans = { value: row.value.value, updatedAt };
    else if (row.key === "dayStart") data.dayStart = { value: row.value.value, updatedAt };
    else data.canPrice = { value: row.value.value, updatedAt };
  }
  return data;
}
