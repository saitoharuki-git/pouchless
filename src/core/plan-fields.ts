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
  return isBaseline(baseline) ? baseline : null;
}

/** Whether `value` is a Baseline: a whole number from 1 to 999. */
export function isBaseline(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= maxBaseline;
}

/** Whether `value` names a Pace. */
export function isPace(value: unknown): value is Pace {
  return typeof value === "string" && Object.hasOwn(paceInterval, value);
}
