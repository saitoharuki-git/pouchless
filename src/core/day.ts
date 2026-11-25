import { TZDate } from "@date-fns/tz";
import {
  addDays as addCalendarDays,
  differenceInCalendarDays,
  format,
  parseISO,
  subDays,
} from "date-fns";

/** A Day, written as the calendar date it starts on, e.g. "2026-11-12". */
export type Day = string;

/** The wall-clock time in the user's time zone when a new Day begins. */
export type DayStart = { hours: number; minutes: number };

/**
 * The Day a moment belongs to: the calendar date of (moment minus the
 * day-start time) in the given time zone. Uses wall-clock calendar
 * arithmetic, not 24-hour durations, so daylight-saving changes are handled.
 */
export function dayOf(moment: Date, dayStart: DayStart, timeZone: string): Day {
  const local = new TZDate(moment.getTime(), timeZone);
  const minutesSinceMidnight = local.getHours() * 60 + local.getMinutes();
  const dayStartMinutes = dayStart.hours * 60 + dayStart.minutes;
  const date = minutesSinceMidnight < dayStartMinutes ? subDays(local, 1) : local;
  return format(date, "yyyy-MM-dd");
}

/**
 * The moment the Day after the one `moment` is in begins. Normally that is
 * the day-start time on the wall clock; when daylight saving skips over the
 * day-start time, the Day begins as the clocks jump.
 */
export function nextDayStartAfter(moment: Date, dayStart: DayStart, timeZone: string): Date {
  const today = dayOf(moment, dayStart, timeZone);
  const [year, month, dayOfMonth] = addDays(today, 1).split("-").map(Number) as [
    number,
    number,
    number,
  ];
  // At or after the start: a skipped wall time resolves to a later one.
  let after = new TZDate(
    year,
    month - 1,
    dayOfMonth,
    dayStart.hours,
    dayStart.minutes,
    timeZone,
  ).getTime();
  // Search back to the first millisecond in the new Day; `before` stays in today.
  let before = moment.getTime();
  while (after - before > 1) {
    const middle = Math.floor((before + after) / 2);
    if (dayOf(new Date(middle), dayStart, timeZone) === today) before = middle;
    else after = middle;
  }
  return new Date(after);
}

/** A wall-clock time of day. */
export type TimeOfDay = { hours: number; minutes: number };

/**
 * The moment within `day` when the wall clock shows `time`. A time before the
 * day-start time falls after midnight, on the next calendar date. When
 * daylight saving skips that wall time, the clocks' jump decides the moment.
 */
export function momentOn(day: Day, time: TimeOfDay, dayStart: DayStart, timeZone: string): Date {
  const beforeDayStart = time.hours * 60 + time.minutes < dayStart.hours * 60 + dayStart.minutes;
  const calendarDate = beforeDayStart ? addDays(day, 1) : day;
  const [year, month, dayOfMonth] = calendarDate.split("-").map(Number) as [number, number, number];
  return new Date(
    new TZDate(year, month - 1, dayOfMonth, time.hours, time.minutes, timeZone).getTime(),
  );
}

/** The Day `count` Days after `day` (or before, when negative). */
export function addDays(day: Day, count: number): Day {
  return format(addCalendarDays(parseISO(day), count), "yyyy-MM-dd");
}

/** How many Days `to` is after `from` (negative when before). */
export function daysBetween(from: Day, to: Day): number {
  return differenceInCalendarDays(parseISO(to), parseISO(from));
}
