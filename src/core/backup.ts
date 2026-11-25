import { dayOf, daysBetween, isDay, isTimeOfDay, type Day, type DayStart } from "./day";
import { dayStartSetting, type Adjustment, type Log, type Plan, type PlanHistory } from "./index";
import { isBaseline, isPace } from "./plan-fields";

/** Everything the app stores: what a backup holds. */
export type AppData = {
  logs: readonly Log[];
  plans: PlanHistory;
  /** The saved day-start time; undefined when the user hasn't chosen one. */
  savedDayStart: DayStart | undefined;
};

/** Marks a JSON file as a Pouchless backup. */
const formatName = "pouchless-backup";

/** The format version this app writes and reads. */
const formatVersion = 1;

/** All of `data` as the text of a backup file. */
export function exportBackup(data: AppData): string {
  const file = {
    format: formatName,
    version: formatVersion,
    logs: data.logs.map((log) => ({ id: log.id, timestamp: log.timestamp.toISOString() })),
    plans: data.plans,
    settings: { dayStart: data.savedDayStart ?? null },
  };
  return JSON.stringify(file, null, 2);
}

export type BackupResult = { ok: true; data: AppData } | { ok: false; errors: string[] };

/**
 * Reads the text of a backup file. Returns the app data it holds, or every
 * problem found, so a bad file never reaches storage. `now` and the IANA
 * `timeZone` decide which Logs and Plans would be in the future.
 */
export function parseBackup(text: string, now: Date, timeZone: string): BackupResult {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return {
      ok: false,
      errors: ["The file isn't valid JSON, so it may be damaged or not a backup."],
    };
  }
  if (!isRecord(file) || file.format !== formatName) {
    return { ok: false, errors: ["This file isn't a Pouchless backup."] };
  }
  if (file.version !== formatVersion) {
    return {
      ok: false,
      errors: [
        `This backup is format version ${String(file.version)}, but this app reads only version ${formatVersion}. Update the app and try again.`,
      ],
    };
  }

  const errors: string[] = [];
  const logs = readLogs(file.logs, now, errors);
  const plans = readPlans(file.plans, errors);
  const savedDayStart = readSettings(file.settings, errors);
  if (plans !== null && savedDayStart !== null) {
    const today = dayOf(now, { dayStart: dayStartSetting(savedDayStart), timeZone });
    checkPlanStartDays(plans, today, errors);
  }
  if (errors.length > 0 || logs === null || plans === null || savedDayStart === null) {
    return { ok: false, errors };
  }
  return { ok: true, data: { logs, plans, savedDayStart } };
}

/** The Logs, each with a unique id and a timestamp no later than `now`. */
function readLogs(value: unknown, now: Date, errors: string[]): Log[] | null {
  if (!Array.isArray(value)) {
    errors.push("The backup has no list of Logs.");
    return null;
  }
  const logs: Log[] = [];
  // The number of the first Log with each id.
  const firstWithId = new Map<string, number>();
  value.forEach((log: unknown, index) => {
    const name = `Log ${index + 1}`;
    if (!isRecord(log)) {
      errors.push(`${name} isn't a Log.`);
      return;
    }
    const { id, timestamp } = log;
    const moment = typeof timestamp === "string" ? new Date(timestamp) : null;
    const hasId = typeof id === "string" && id !== "";
    if (!hasId) errors.push(`${name} has no id.`);
    const sameId = hasId ? firstWithId.get(id) : undefined;
    if (sameId !== undefined) errors.push(`${name} has the same id as Log ${sameId}.`);
    else if (hasId) firstWithId.set(id, index + 1);
    if (moment === null || Number.isNaN(moment.getTime())) {
      errors.push(`${name} has no valid timestamp.`);
    } else if (moment.getTime() > now.getTime()) {
      errors.push(`${name} is in the future.`);
    } else if (hasId) {
      logs.push({ id, timestamp: moment });
    }
  });
  return logs;
}

function readPlans(value: unknown, errors: string[]): PlanHistory | null {
  if (!Array.isArray(value)) {
    errors.push("The backup has no Plan history.");
    return null;
  }
  if (value.length === 0) {
    errors.push("The backup has no Plans.");
    return null;
  }
  const plans = value.map((plan: unknown, index) => readPlan(plan, `Plan ${index + 1}`, errors));
  const [first, ...later] = plans;
  if (first === null || first === undefined || later.some((plan) => plan === null)) return null;
  return [first, ...(later as Plan[])];
}

function readPlan(value: unknown, name: string, errors: string[]): Plan | null {
  if (!isRecord(value)) {
    errors.push(`${name} isn't a Plan.`);
    return null;
  }
  const { baseline, initialPace, startDay, adjustments } = value;
  const before = errors.length;
  if (!isBaseline(baseline)) {
    errors.push(`${name} has no valid Baseline (a whole number from 1 to 999).`);
  }
  if (!isPace(initialPace)) errors.push(`${name} has no valid Pace.`);
  if (!isDay(startDay)) errors.push(`${name} has no valid start Day.`);
  if (!Array.isArray(adjustments)) {
    errors.push(`${name} has no list of Adjustments.`);
    return null;
  }
  const read = adjustments.map((adjustment: unknown, index) =>
    readAdjustment(adjustment, `${name}, Adjustment ${index + 1}`, errors),
  );
  if (errors.length > before) return null;
  checkAdjustmentDays(read as Adjustment[], startDay as Day, name, errors);
  if (errors.length > before) return null;
  return {
    baseline: baseline as number,
    initialPace: initialPace as Plan["initialPace"],
    startDay: startDay as string,
    adjustments: read as Adjustment[],
  };
}

function readAdjustment(value: unknown, name: string, errors: string[]): Adjustment | null {
  if (!isRecord(value)) {
    errors.push(`${name} isn't an Adjustment.`);
    return null;
  }
  const { kind, day, pace } = value;
  if (kind !== "repeatStep" && kind !== "changePace") {
    errors.push(`${name} is neither a Repeat Step nor a Pace change.`);
    return null;
  }
  const dayValid = isDay(day);
  if (!dayValid) errors.push(`${name} has no valid Day.`);
  if (kind === "repeatStep") return dayValid ? { kind, day } : null;
  if (!isPace(pace)) {
    errors.push(`${name} has no valid Pace.`);
    return null;
  }
  return dayValid ? { kind, pace, day } : null;
}

/** Each Adjustment is on or after its Plan's start Day and the Adjustment before it. */
function checkAdjustmentDays(
  adjustments: readonly Adjustment[],
  startDay: Day,
  name: string,
  errors: string[],
): void {
  adjustments.forEach((adjustment, index) => {
    const previous = adjustments[index - 1];
    if (daysBetween(startDay, adjustment.day) < 0) {
      errors.push(`${name}, Adjustment ${index + 1} is before the Plan's start Day.`);
    } else if (previous !== undefined && daysBetween(previous.day, adjustment.day) < 0) {
      errors.push(`${name}, Adjustment ${index + 1} is before Adjustment ${index}.`);
    }
  });
}

/** Each Plan starts on or after the Plan before it, and none after `today`. */
function checkPlanStartDays(plans: PlanHistory, today: Day, errors: string[]): void {
  plans.forEach((plan, index) => {
    const name = `Plan ${index + 1}`;
    const previous = plans[index - 1];
    if (previous !== undefined && daysBetween(previous.startDay, plan.startDay) < 0) {
      errors.push(`${name} starts before Plan ${index}.`);
    }
    if (daysBetween(today, plan.startDay) > 0) errors.push(`${name} starts in the future.`);
  });
}

/** The saved day-start time, undefined when none was saved, or null when invalid. */
function readSettings(value: unknown, errors: string[]): DayStart | undefined | null {
  if (!isRecord(value)) {
    errors.push("The backup has no settings.");
    return null;
  }
  const { dayStart } = value;
  if (dayStart === null) return undefined;
  if (!isTimeOfDay(dayStart)) {
    errors.push("The backup's day-start time isn't a valid time.");
    return null;
  }
  return { hours: dayStart.hours, minutes: dayStart.minutes };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
