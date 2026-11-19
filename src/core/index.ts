import { addDays, dayOf, daysBetween, type Day, type DayStart } from "./day";

export type { Day, DayStart };

/** The record that one Pouch was used at a particular moment. */
export type Log = { id: string; timestamp: Date };

/** How often a Step happens. */
export type Pace = "gentle" | "steady" | "fast";

/** Days between Steps for each Pace. */
export const paceInterval: Readonly<Record<Pace, number>> = { gentle: 14, steady: 7, fast: 3 };

/** The largest Baseline accepted; far above any real use, it keeps Quit Dates sane. */
const maxBaseline = 999;

/**
 * Reads a Baseline typed by the user: a whole number from 1 to 999.
 * Returns null when the text isn't one.
 */
export function parseBaseline(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,4}$/.test(trimmed)) return null;
  const baseline = Number(trimmed);
  return baseline >= 1 && baseline <= maxBaseline ? baseline : null;
}

/** A schedule that lowers the Daily Limit from the Baseline to zero. */
export type Plan = {
  /** Pouches per Day before starting: a whole number of at least 1. */
  baseline: number;
  pace: Pace;
  /** The Day the Plan starts, at the Baseline. */
  startDay: Day;
};

/** What the user chooses at setup. */
export type PlanChoice = { baseline: number; pace: Pace };

/** The moment to judge, and how to turn it into a Day. */
export type Clock = {
  now: Date;
  dayStart: DayStart;
  /** IANA time zone, e.g. "Asia/Tokyo". */
  timeZone: string;
};

/** A Plan that starts on the Day of `clock.now`, at the chosen Baseline and Pace. */
export function startPlan(choice: PlanChoice, clock: Clock): Plan {
  return {
    baseline: choice.baseline,
    pace: choice.pace,
    startDay: dayOf(clock.now, clock.dayStart, clock.timeZone),
  };
}

export type SnapshotInput = {
  /** Every Plan so far, oldest first; the last one is current. */
  plans: readonly [Plan, ...Plan[]];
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
  /** The most Pouches the Plan allows today. */
  dailyLimit: number;
  /** Pouches used so far in the current Day. */
  usedToday: number;
  /** Pouches left today; negative when over the Daily Limit. */
  left: number;
  /** The Day of the next Step, or null once the Daily Limit is 0. */
  nextStepDay: Day | null;
  /** The projected Day the Daily Limit reaches 0, or the Day it did. */
  quitDate: Day;
};

export function computeSnapshot(input: SnapshotInput): Snapshot {
  const { plans, logTimestamps, dayStart, timeZone, now } = input;
  const plan = plans[plans.length - 1]!;
  const today = dayOf(now, dayStart, timeZone);
  const usedToday = logTimestamps.filter(
    (timestamp) => dayOf(timestamp, dayStart, timeZone) === today,
  ).length;
  const interval = paceInterval[plan.pace];
  const stepsTaken = Math.min(
    plan.baseline,
    Math.max(0, Math.floor(daysBetween(plan.startDay, today) / interval)),
  );
  const dailyLimit = plan.baseline - stepsTaken;
  const nextStepDay = dailyLimit > 0 ? addDays(plan.startDay, (stepsTaken + 1) * interval) : null;
  const quitDate =
    nextStepDay === null
      ? addDays(plan.startDay, plan.baseline * interval)
      : addDays(nextStepDay, (dailyLimit - 1) * interval);
  return {
    today,
    dailyLimit,
    usedToday,
    left: dailyLimit - usedToday,
    nextStepDay,
    quitDate,
  };
}
