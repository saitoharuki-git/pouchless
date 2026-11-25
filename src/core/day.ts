import { TZDate, tzOffset } from "@date-fns/tz";
import {
  addDays as addCalendarDays,
  differenceInCalendarDays,
  format,
  isValid,
  parseISO,
} from "date-fns";

/** A Day, written as the calendar date it starts on, e.g. "2026-11-12". */
export type Day = string;

/** A wall-clock time of day. */
export type TimeOfDay = { hours: number; minutes: number };

/** The wall-clock time in the user's time zone when a new Day begins. */
export type DayStart = TimeOfDay;

/** How moments are turned into Days. */
export type DayRule = {
  dayStart: DayStart;
  /** IANA time zone, e.g. "Asia/Tokyo". */
  timeZone: string;
};

const minute = 60_000;
const twentyFourHours = 24 * 60 * minute;

/**
 * The Day a moment belongs to. A Day starts at the first moment the wall clock
 * in the given time zone reaches the day-start time on its calendar date, so a
 * moment before that belongs to the previous Day.
 */
export function dayOf(moment: Date, rule: DayRule): Day {
  const calendarDate = format(new TZDate(moment.getTime(), rule.timeZone), "yyyy-MM-dd");
  return moment.getTime() >= startOfDay(calendarDate, rule)
    ? calendarDate
    : addDays(calendarDate, -1);
}

/** The moment the Day after the one `moment` is in begins. */
export function nextDayStartAfter(moment: Date, rule: DayRule): Date {
  const tomorrow = addDays(dayOf(moment, rule), 1);
  return new Date(startOfDay(tomorrow, rule));
}

/**
 * The first moment of a Day, in milliseconds: when the wall clock first reads
 * the day-start time on the Day's calendar date. When the clocks go back over
 * the day-start time, that is its first reading; when they skip it, the Day
 * begins as they jump.
 */
function startOfDay(day: Day, { dayStart, timeZone }: DayRule): number {
  const { year, monthIndex, dayOfMonth } = calendarParts(day);
  // The day-start time on the Day's calendar date, as if the time zone were UTC.
  const wallClock = Date.UTC(year, monthIndex, dayOfMonth, dayStart.hours, dayStart.minutes);
  const offsetAt = (time: number) => tzOffset(timeZone, new Date(time));
  // The offsets a full Day either side differ only when the clocks change nearby.
  const offsetBefore = offsetAt(wallClock - twentyFourHours);
  const offsetAfter = offsetAt(wallClock + twentyFourHours);
  // A moment reads as the day-start time if the offset it was worked out with holds there.
  const readings = [offsetBefore, offsetAfter]
    .map((offset) => ({ offset, time: wallClock - offset * minute }))
    .filter(({ offset, time }) => offsetAt(time) === offset)
    .map(({ time }) => time);
  if (readings.length > 0) return Math.min(...readings);

  // The clocks skipped the day-start time. Search for the first moment in the
  // new offset; `before` stays in the old one.
  let before = wallClock - offsetAfter * minute;
  let after = wallClock - offsetBefore * minute;
  while (after - before > 1) {
    const middle = Math.floor((before + after) / 2);
    if (offsetAt(middle) === offsetBefore) before = middle;
    else after = middle;
  }
  return after;
}

/**
 * The moment within `day` when the wall clock shows `time`. A time before the
 * day-start time falls after midnight, on the next calendar date. When the
 * clocks go back and the wall clock shows `time` twice, it is the first
 * reading, as for the day-start time itself. When daylight saving skips that
 * wall time, the clocks' jump decides the moment.
 */
export function momentOn(day: Day, time: TimeOfDay, { dayStart, timeZone }: DayRule): Date {
  const beforeDayStart = time.hours * 60 + time.minutes < dayStart.hours * 60 + dayStart.minutes;
  const { year, monthIndex, dayOfMonth } = calendarParts(beforeDayStart ? addDays(day, 1) : day);
  // TZDate reads a repeated wall time at its first reading.
  return new Date(
    new TZDate(year, monthIndex, dayOfMonth, time.hours, time.minutes, timeZone).getTime(),
  );
}

/** The year, zero-based month and day of the month of a Day's calendar date. */
function calendarParts(day: Day): { year: number; monthIndex: number; dayOfMonth: number } {
  const [year, month, dayOfMonth] = day.split("-").map(Number) as [number, number, number];
  return { year, monthIndex: month - 1, dayOfMonth };
}

/** The Day `count` Days after `day` (or before, when negative). */
export function addDays(day: Day, count: number): Day {
  return format(addCalendarDays(parseISO(day), count), "yyyy-MM-dd");
}

/** How many Days `to` is after `from` (negative when before). */
export function daysBetween(from: Day, to: Day): number {
  return differenceInCalendarDays(parseISO(to), parseISO(from));
}

/** Whether `value` is a Day written as its calendar date, e.g. "2026-11-12". */
export function isDay(value: unknown): value is Day {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    isValid(parseISO(value)) &&
    addDays(value, 0) === value
  );
}

/** Whether `value` is a wall-clock time: whole hours 0–23 and minutes 0–59. */
export function isTimeOfDay(value: unknown): value is TimeOfDay {
  if (typeof value !== "object" || value === null) return false;
  const { hours, minutes } = value as Record<string, unknown>;
  const isWhole = (part: unknown, below: number) =>
    Number.isInteger(part) && (part as number) >= 0 && (part as number) < below;
  return isWhole(hours, 24) && isWhole(minutes, 60);
}

/**
 * Reads a wall-clock time written as "H:MM" or "HH:MM" on a 24-hour clock, as a
 * time input gives it. Returns null when the text isn't one.
 */
export function parseTimeOfDay(text: string): TimeOfDay | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (match === null) return null;
  const time = { hours: Number(match[1]), minutes: Number(match[2]) };
  return isTimeOfDay(time) ? time : null;
}
