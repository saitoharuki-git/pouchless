import { paceInterval, type Day, type DayStart, type Pace } from "../core";

/** A Day for display, e.g. "Thu, Dec 10, 2026". */
export function formatDay(day: Day): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** The next Step's Day for display, or why there is none. */
export const formatNextStep = (nextStepDay: Day | null): string =>
  nextStepDay === null ? "None: you're at 0" : formatDay(nextStepDay);

const paceNames: Readonly<Record<Pace, string>> = {
  gentle: "Gentle",
  steady: "Steady",
  fast: "Fast",
};

/** Every Pace, slowest first. */
export const PACES: readonly Pace[] = ["gentle", "steady", "fast"];

/** A Pace for display, e.g. "Steady, every 7 Days". */
export const formatPace = (pace: Pace): string =>
  `${paceNames[pace]}, every ${paceInterval[pace]} Days`;

export const paceName = (pace: Pace): string => paceNames[pace];

/** A day-start time as a time input's value, e.g. "04:00". */
export const formatTimeInput = ({ hours, minutes }: DayStart): string =>
  `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
