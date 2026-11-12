import { TZDate } from "@date-fns/tz";
import { format, subDays } from "date-fns";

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
