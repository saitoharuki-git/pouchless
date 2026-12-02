import { dayOf, daysBetween, isDay, isTimeOfDay, type Day, type DayStart } from "./day";
import { dayStartSetting, type Adjustment, type Log, type Plan, type PlanHistory } from "./index";
import { isBaseline, isPace } from "./plan-fields";
import { isPrice, type Purchase } from "./spending";

/** Everything the app stores: what a backup holds. */
export type AppData = {
  logs: readonly Log[];
  plans: PlanHistory;
  /** The saved day-start time; undefined when the user hasn't chosen one. */
  savedDayStart: DayStart | undefined;
  purchases: readonly Purchase[];
  /** The saved Can Price in euro cents; undefined when the user hasn't chosen one. */
  savedCanPrice: number | undefined;
};

/** Marks a JSON file as a Pouchless backup. */
const formatName = "pouchless-backup";

/** The format version this app writes. */
const formatVersion = 2;

/**
 * Version 1 is from before Purchases (ticket 10): it has no Purchases and no
 * Can Price, so it reads as none bought and the default Can Price.
 */
const purchasesSince = 2;

/** All of `data` as the text of a backup file. */
export function exportBackup(data: AppData): string {
  const file = {
    format: formatName,
    version: formatVersion,
    logs: data.logs.map((log) => ({ id: log.id, timestamp: log.timestamp.toISOString() })),
    plans: data.plans,
    settings: { dayStart: data.savedDayStart ?? null, canPrice: data.savedCanPrice ?? null },
    purchases: data.purchases.map((purchase) => ({
      id: purchase.id,
      timestamp: purchase.timestamp.toISOString(),
      price: purchase.price,
    })),
  };
  return JSON.stringify(file, null, 2);
}

export type BackupResult = { ok: true; data: AppData } | { ok: false; errors: string[] };

/**
 * Reads the text of a backup file. Returns the app data it holds, or every
 * problem found, so a bad file never reaches storage. `now` and the IANA
 * `timeZone` decide which Logs, Plans and Purchases would be in the future.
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
  if (file.version !== 1 && file.version !== formatVersion) {
    return {
      ok: false,
      errors: [
        `This backup is format version ${String(file.version)}, but this app reads only versions 1 and ${formatVersion}. Update the app and try again.`,
      ],
    };
  }
  const hasPurchases = file.version >= purchasesSince;

  const errors: string[] = [];
  const logs = readTimed(file.logs, "Log", now, errors, (log) => log);
  const plans = readPlans(file.plans, errors);
  const settings = readSettings(file.settings, hasPurchases, errors);
  const purchases = hasPurchases
    ? readTimed(file.purchases, "Purchase", now, errors, readPrice)
    : [];
  if (plans !== null && settings !== null) {
    const today = dayOf(now, { dayStart: dayStartSetting(settings.dayStart), timeZone });
    checkPlanStartDays(plans, today, errors);
  }
  if (
    errors.length > 0 ||
    logs === null ||
    plans === null ||
    settings === null ||
    purchases === null
  ) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    data: {
      logs,
      plans,
      savedDayStart: settings.dayStart,
      purchases,
      savedCanPrice: settings.canPrice,
    },
  };
}

/** A record read with its id and moment, before its own fields are added. */
type Timed = { id: string; timestamp: Date };

/**
 * The Logs or Purchases (`noun`), each with a unique id and a timestamp no
 * later than `now`. `finish` reads the record's other fields, pushing an error
 * and returning null when they are invalid.
 */
function readTimed<T>(
  value: unknown,
  noun: "Log" | "Purchase",
  now: Date,
  errors: string[],
  finish: (
    timed: Timed,
    record: Record<string, unknown>,
    name: string,
    errors: string[],
  ) => T | null,
): T[] | null {
  if (!Array.isArray(value)) {
    errors.push(`The backup has no list of ${noun}s.`);
    return null;
  }
  const read: T[] = [];
  // The number of the first record with each id.
  const firstWithId = new Map<string, number>();
  value.forEach((record: unknown, index) => {
    const name = `${noun} ${index + 1}`;
    if (!isRecord(record)) {
      errors.push(`${name} isn't a ${noun}.`);
      return;
    }
    const { id, timestamp } = record;
    const moment = typeof timestamp === "string" ? new Date(timestamp) : null;
    const hasId = typeof id === "string" && id !== "";
    if (!hasId) errors.push(`${name} has no id.`);
    const sameId = hasId ? firstWithId.get(id) : undefined;
    if (sameId !== undefined) errors.push(`${name} has the same id as ${noun} ${sameId}.`);
    else if (hasId) firstWithId.set(id, index + 1);
    let valid = hasId;
    if (moment === null || Number.isNaN(moment.getTime())) {
      errors.push(`${name} has no valid timestamp.`);
      valid = false;
    } else if (moment.getTime() > now.getTime()) {
      errors.push(`${name} is in the future.`);
      valid = false;
    }
    const finished = valid
      ? finish({ id: id as string, timestamp: moment as Date }, record, name, errors)
      : null;
    if (finished !== null) read.push(finished);
  });
  return read;
}

/** A Purchase's price in euro cents. */
function readPrice(
  timed: Timed,
  record: Record<string, unknown>,
  name: string,
  errors: string[],
): Purchase | null {
  if (!isPrice(record.price)) {
    errors.push(`${name} has no valid price (a whole number of euro cents, from 1 to 999999).`);
    return null;
  }
  return { ...timed, price: record.price };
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

/** The saved settings; each is undefined when none was saved. */
type Settings = { dayStart: DayStart | undefined; canPrice: number | undefined };

/**
 * The saved settings, or null when any is invalid. A backup from before
 * Purchases (`hasCanPrice` false) has no Can Price.
 */
function readSettings(value: unknown, hasCanPrice: boolean, errors: string[]): Settings | null {
  if (!isRecord(value)) {
    errors.push("The backup has no settings.");
    return null;
  }
  const { dayStart, canPrice } = value;
  const before = errors.length;
  if (dayStart !== null && !isTimeOfDay(dayStart)) {
    errors.push("The backup's day-start time isn't a valid time.");
  }
  if (hasCanPrice && canPrice !== null && !isPrice(canPrice)) {
    errors.push("The backup's Can Price isn't a valid price.");
  }
  if (errors.length > before) return null;
  return {
    dayStart: isTimeOfDay(dayStart)
      ? { hours: dayStart.hours, minutes: dayStart.minutes }
      : undefined,
    canPrice: hasCanPrice && isPrice(canPrice) ? canPrice : undefined,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
