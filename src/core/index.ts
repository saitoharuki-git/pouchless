import { dayOf, type Day, type DayStart } from "./day";

export type { Day, DayStart };

/** The record that one Pouch was used at a particular moment. */
export type Log = { id: string; timestamp: Date };

export type SnapshotInput = {
  /** When each Log's Pouch was used. */
  logTimestamps: readonly Date[];
  dayStart: DayStart;
  /** IANA time zone, e.g. "Asia/Tokyo". */
  timeZone: string;
  now: Date;
};

export type Snapshot = {
  /** The current Day. */
  today: Day;
  /** Pouches used so far in the current Day. */
  usedToday: number;
};

export function computeSnapshot(input: SnapshotInput): Snapshot {
  const { logTimestamps, dayStart, timeZone, now } = input;
  const today = dayOf(now, dayStart, timeZone);
  const usedToday = logTimestamps.filter(
    (timestamp) => dayOf(timestamp, dayStart, timeZone) === today,
  ).length;
  return { today, usedToday };
}
