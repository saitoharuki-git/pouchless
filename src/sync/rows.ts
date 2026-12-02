import {
  noSyncData,
  type DayStart,
  type PlanHistory,
  type SyncData,
  type SyncedValue,
} from "../core";

/**
 * What every row of `logs` and `purchases` has, as sent and read, without
 * `user_id` and `synced_at` (see `supabase/schema.sql`).
 */
type RecordRow = { id: string; timestamp: string; updated_at: string; deleted: boolean };

/** A row of `logs`. */
export type LogRow = RecordRow;

/** A row of `purchases`; `price` is in euro cents. */
export type PurchaseRow = RecordRow & { price: number };

/**
 * A row of `values`. `value` wraps the app's value, because the column is
 * `jsonb not null` and PostgREST stores a JSON null as SQL NULL, which a
 * setting cleared to its default would need.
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

/** A Log or Purchase as a row: its other fields, such as `price`, are kept as they are. */
function toRecordRow<T extends { timestamp: Date; updatedAt: Date; deleted: boolean }>({
  timestamp,
  updatedAt,
  ...rest
}: T) {
  return { ...rest, timestamp: iso(timestamp), updated_at: iso(updatedAt) };
}

/** A `logs` or `purchases` row as a Log or Purchase. */
function fromRecordRow<T extends RecordRow>({ timestamp, updated_at, ...rest }: T) {
  return { ...rest, timestamp: parseTimestamp(timestamp), updatedAt: parseTimestamp(updated_at) };
}

/** `data` as rows for the server's tables. */
export function toRows(data: SyncData): Rows {
  const values: ValueRow[] = [];
  const row = <T>(synced: SyncedValue<T>) => ({
    value: { value: synced.value },
    updated_at: iso(synced.updatedAt),
  });
  if (data.plans !== undefined) values.push({ key: "plans", ...row(data.plans) });
  if (data.dayStart !== undefined) values.push({ key: "dayStart", ...row(data.dayStart) });
  if (data.canPrice !== undefined) values.push({ key: "canPrice", ...row(data.canPrice) });
  return {
    logs: data.logs.map(toRecordRow),
    purchases: data.purchases.map(toRecordRow),
    values,
  };
}

/** Rows read from the server's tables as sync data. */
export function fromRows(rows: Rows): SyncData {
  const data: SyncData = {
    ...noSyncData,
    logs: rows.logs.map(fromRecordRow),
    purchases: rows.purchases.map(fromRecordRow),
  };
  for (const row of rows.values) {
    const updatedAt = parseTimestamp(row.updated_at);
    if (row.key === "plans") data.plans = { value: row.value.value, updatedAt };
    else if (row.key === "dayStart") data.dayStart = { value: row.value.value, updatedAt };
    else data.canPrice = { value: row.value.value, updatedAt };
  }
  return data;
}
