import {
  addDays,
  dayOf,
  daysBetween,
  momentOn,
  nextDayStartAfter,
  type Day,
  type DayStart,
  type TimeOfDay,
} from "./day";

export type { Day, DayStart, TimeOfDay };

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

/** A change the user asks for, before it is given a Day. */
export type AdjustmentProposal = { kind: "repeatStep" } | { kind: "changePace"; pace: Pace };

/** A change to a running Plan, made on a Day. */
export type Adjustment = AdjustmentProposal & { day: Day };

/** A schedule that lowers the Daily Limit from the Baseline to zero. */
export type Plan = {
  /** Pouches per Day before starting: a whole number of at least 1. */
  baseline: number;
  /** The Pace the Plan started at; Pace changes are in `adjustments`. */
  initialPace: Pace;
  /** The Day the Plan starts, at the Baseline. */
  startDay: Day;
  /** Repeat Steps and Pace changes, in the order they were made. */
  adjustments: readonly Adjustment[];
};

/** Every Plan so far, oldest first; the last one is current. */
export type PlanHistory = readonly [Plan, ...Plan[]];

/** What the user chooses at setup. */
export type PlanChoice = { baseline: number; pace: Pace };

/** The moment to judge, and how to turn it into a Day. */
export type Clock = {
  now: Date;
  dayStart: DayStart;
  /** IANA time zone, e.g. "Asia/Tokyo". */
  timeZone: string;
};

/** The day-start time when the user hasn't chosen one. */
const defaultDayStart: DayStart = { hours: 4, minutes: 0 };

/** The day-start time in effect: the saved one, or 4am when none is saved. */
export function dayStartSetting(saved: DayStart | undefined): DayStart {
  return saved ?? defaultDayStart;
}

/**
 * Reads a day-start time written as "H:MM" or "HH:MM" on a 24-hour clock, as a
 * time input gives it. Returns null when the text isn't one.
 */
export function parseDayStart(text: string): DayStart | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (match === null) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? { hours, minutes } : null;
}

/** How moments are turned into Days, without a particular moment. */
export type DayRule = Omit<Clock, "now">;

/** The Logs that belong to `day`, earliest first. */
export function logsOnDay(logs: readonly Log[], day: Day, rule: DayRule): Log[] {
  return logs
    .filter((log) => dayOf(log.timestamp, rule.dayStart, rule.timeZone) === day)
    .toSorted((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
}

/**
 * When a forgotten Pouch, used at `time` on `day`, is logged: a time before
 * the day-start time is after midnight, still in `day`. Returns null when that
 * moment is after `clock.now` (a Log is never in the future) or `time` isn't a
 * wall-clock time.
 */
export function backdatedLogTime(day: Day, time: TimeOfDay, clock: Clock): Date | null {
  const isWhole = (value: number, below: number) =>
    Number.isInteger(value) && value >= 0 && value < below;
  if (!isWhole(time.hours, 24) || !isWhole(time.minutes, 60)) return null;
  const moment = momentOn(day, time, clock.dayStart, clock.timeZone);
  if (moment.getTime() > clock.now.getTime()) return null;
  // A daylight-saving jump over the day-start time can move it to another Day.
  return dayOf(moment, clock.dayStart, clock.timeZone) === day ? moment : null;
}

/** A Plan that starts on the Day of `clock.now`, at the chosen Baseline and Pace. */
export function startPlan(choice: PlanChoice, clock: Clock): Plan {
  return {
    baseline: choice.baseline,
    initialPace: choice.pace,
    startDay: dayOf(clock.now, clock.dayStart, clock.timeZone),
    adjustments: [],
  };
}

/**
 * The Plan history with a New Plan appended, starting on the Day of `clock.now`
 * at the chosen Baseline and Pace. Earlier Plans are kept, so earlier Days are
 * still judged against the Plan in effect on them.
 */
export function startNewPlan(plans: PlanHistory, choice: PlanChoice, clock: Clock): PlanHistory {
  return [...plans, startPlan(choice, clock)];
}

/**
 * The moment the next Day begins after `clock.now`, so a screen left open can
 * roll over to it.
 */
export function nextDayStart(clock: Clock): Date {
  return nextDayStartAfter(clock.now, clock.dayStart, clock.timeZone);
}

export type SnapshotInput = {
  plans: PlanHistory;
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
  /** The Pace in effect today. */
  pace: Pace;
  /** The Day of the next Step, or null once the Daily Limit is 0. */
  nextStepDay: Day | null;
  /** The projected Day the Daily Limit reaches 0, or the Day it did. */
  quitDate: Day;
  /**
   * Consecutive Days at or under their Daily Limit, counting back from today;
   * 0 while today is over (a Slip).
   */
  streak: number;
  /**
   * Every Day from the first Plan's start Day to today, newest first, each
   * judged against the Plan in effect on it. Empty before the first Plan starts.
   */
  history: DayRecord[];
};

/** How a Day went: Pouches used against that Day's Daily Limit. */
export type DayRecord = {
  day: Day;
  used: number;
  dailyLimit: number;
  /** Whether more Pouches were used than the Daily Limit. */
  slip: boolean;
};

export function computeSnapshot(input: SnapshotInput): Snapshot {
  const { plans, logTimestamps, dayStart, timeZone, now } = input;
  const plan = plans[plans.length - 1]!;
  const today = dayOf(now, dayStart, timeZone);
  const usedByDay = new Map<Day, number>();
  for (const timestamp of logTimestamps) {
    const day = dayOf(timestamp, dayStart, timeZone);
    usedByDay.set(day, (usedByDay.get(day) ?? 0) + 1);
  }
  const usedToday = usedByDay.get(today) ?? 0;
  const { dailyLimit, pace, nextStepDay, quitDate } = planStateOn(plan, today);
  return {
    today,
    dailyLimit,
    usedToday,
    left: dailyLimit - usedToday,
    pace,
    nextStepDay,
    quitDate,
    streak: streakOn(today, plans, usedByDay),
    history: historyTo(today, plans, usedByDay),
  };
}

/** Each Day from the first Plan's start Day to `day`, newest first. */
function historyTo(day: Day, plans: PlanHistory, usedByDay: ReadonlyMap<Day, number>): DayRecord[] {
  const history: DayRecord[] = [];
  for (let current = day; ; current = addDays(current, -1)) {
    const plan = planInEffectOn(plans, current);
    if (plan === undefined) return history;
    const used = usedByDay.get(current) ?? 0;
    const { dailyLimit } = planStateOn(plan, current);
    history.push({ day: current, used, dailyLimit, slip: used > dailyLimit });
  }
}

/**
 * Counts back from `day` over consecutive Days at or under their Daily Limit,
 * each judged against the Plan in effect on it. A Day before the first Plan's
 * start Day ends the count.
 */
function streakOn(day: Day, plans: PlanHistory, usedByDay: ReadonlyMap<Day, number>): number {
  let streak = 0;
  for (let current = day; ; current = addDays(current, -1)) {
    const plan = planInEffectOn(plans, current);
    if (plan === undefined) return streak;
    if ((usedByDay.get(current) ?? 0) > planStateOn(plan, current).dailyLimit) return streak;
    streak += 1;
  }
}

/** The latest Plan started on or before `day`; undefined before the first Plan. */
function planInEffectOn(plans: PlanHistory, day: Day): Plan | undefined {
  return plans.findLast((plan) => daysBetween(plan.startDay, day) >= 0);
}

/** Where a Plan stands on a Day. */
type PlanState = {
  dailyLimit: number;
  pace: Pace;
  nextStepDay: Day | null;
  quitDate: Day;
};

/**
 * Walks a Plan from its start Day to `day`, taking each Step and applying each
 * adjustment made on or before `day`. Steps due on a Day happen as the Day begins,
 * so an adjustment made that Day comes after them.
 */
function planStateOn(plan: Plan, day: Day): PlanState {
  let dailyLimit = plan.baseline;
  let pace = plan.initialPace;
  let nextStep = addDays(plan.startDay, paceInterval[pace]);
  // The Day the limit reached 0; set once it has.
  let zeroDay: Day | null = null;
  const isOnOrBefore = (a: Day, b: Day) => daysBetween(a, b) >= 0;

  let index = 0;
  for (;;) {
    const adjustment = plan.adjustments[index];
    const stepDue =
      zeroDay === null &&
      isOnOrBefore(nextStep, day) &&
      (adjustment === undefined || isOnOrBefore(nextStep, adjustment.day));
    if (stepDue) {
      dailyLimit -= 1;
      if (dailyLimit === 0) zeroDay = nextStep;
      else nextStep = addDays(nextStep, paceInterval[pace]);
    } else if (adjustment !== undefined && isOnOrBefore(adjustment.day, day)) {
      if (adjustment.kind === "changePace") {
        pace = adjustment.pace;
        if (zeroDay === null) nextStep = addDays(adjustment.day, paceInterval[pace]);
      } else if (zeroDay === null) {
        nextStep = addDays(nextStep, paceInterval[pace]);
      }
      index += 1;
    } else {
      break;
    }
  }

  if (zeroDay !== null) return { dailyLimit, pace, nextStepDay: null, quitDate: zeroDay };
  return {
    dailyLimit,
    pace,
    nextStepDay: nextStep,
    quitDate: addDays(nextStep, (dailyLimit - 1) * paceInterval[pace]),
  };
}

/**
 * The Plan history with a Repeat Step or Pace change made to the current Plan
 * on the Day of `clock.now`. Returns null when the adjustment isn't available
 * that Day: Repeat Step once the Daily Limit is 0, or a change to the Pace
 * already in effect.
 */
export function adjustCurrentPlan(
  plans: PlanHistory,
  proposal: AdjustmentProposal,
  clock: Clock,
): PlanHistory | null {
  const [first, ...later] = plans;
  const current = later.at(-1) ?? first;
  const day = dayOf(clock.now, clock.dayStart, clock.timeZone);
  const { dailyLimit, pace } = planStateOn(current, day);
  if (proposal.kind === "repeatStep" && dailyLimit === 0) return null;
  if (proposal.kind === "changePace" && proposal.pace === pace) return null;
  const adjusted = { ...current, adjustments: [...current.adjustments, { ...proposal, day }] };
  return later.length === 0 ? [adjusted] : [first, ...later.slice(0, -1), adjusted];
}

/**
 * The snapshot that starting a New Plan from `choice` would give, so its Quit
 * Date can be shown before confirming.
 */
export function previewNewPlan(input: SnapshotInput, choice: PlanChoice): Snapshot {
  return computeSnapshot({ ...input, plans: startNewPlan(input.plans, choice, input) });
}

/**
 * The snapshot that making `proposal` would give, so the new Quit Date can be
 * shown before confirming. Null when the adjustment isn't available.
 */
export function previewAdjustment(
  input: SnapshotInput,
  proposal: AdjustmentProposal,
): Snapshot | null {
  const plans = adjustCurrentPlan(input.plans, proposal, input);
  return plans === null ? null : computeSnapshot({ ...input, plans });
}
