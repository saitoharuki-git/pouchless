import { describe, expect, it } from "vitest";
import { backdatedLogTime, computeSnapshot, type Clock, type Plan } from "./index";

const tokyo = "Asia/Tokyo";
const fourAm = { hours: 4, minutes: 0 };
const clockAt = (now: string, timeZone = tokyo): Clock => ({
  now: new Date(now),
  dayStart: fourAm,
  timeZone,
});

describe("backdatedLogTime", () => {
  const clock = clockAt("2026-11-14T12:00:00+09:00");

  it("puts a time on a past Day at that wall-clock time", () => {
    expect(backdatedLogTime("2026-11-12", { hours: 18, minutes: 30 }, clock)).toEqual(
      new Date("2026-11-12T18:30:00+09:00"),
    );
  });

  it("starts the Day exactly at the day-start time", () => {
    expect(backdatedLogTime("2026-11-12", { hours: 4, minutes: 0 }, clock)).toEqual(
      new Date("2026-11-12T04:00:00+09:00"),
    );
  });

  it("puts a time before the day-start time after midnight, still in that Day", () => {
    expect(backdatedLogTime("2026-11-12", { hours: 3, minutes: 59 }, clock)).toEqual(
      new Date("2026-11-13T03:59:00+09:00"),
    );
  });

  it("accepts an earlier time today and exactly now", () => {
    expect(backdatedLogTime("2026-11-14", { hours: 9, minutes: 15 }, clock)).toEqual(
      new Date("2026-11-14T09:15:00+09:00"),
    );
    expect(backdatedLogTime("2026-11-14", { hours: 12, minutes: 0 }, clock)).toEqual(
      new Date("2026-11-14T12:00:00+09:00"),
    );
  });

  it("rejects a time later today, or on a later Day", () => {
    expect(backdatedLogTime("2026-11-14", { hours: 12, minutes: 1 }, clock)).toBeNull();
    expect(backdatedLogTime("2026-11-14", { hours: 1, minutes: 0 }, clock)).toBeNull();
    expect(backdatedLogTime("2026-11-15", { hours: 5, minutes: 0 }, clock)).toBeNull();
  });

  it("rejects a time that isn't on a clock", () => {
    expect(backdatedLogTime("2026-11-12", { hours: 24, minutes: 0 }, clock)).toBeNull();
    expect(backdatedLogTime("2026-11-12", { hours: 10, minutes: 60 }, clock)).toBeNull();
    expect(backdatedLogTime("2026-11-12", { hours: 1.5, minutes: 0 }, clock)).toBeNull();
  });

  it("uses the wall clock across daylight saving", () => {
    // New York falls back at 2am on 2026-11-01, so that Day is 25 hours long.
    const newYork = clockAt("2026-11-03T12:00:00-05:00", "America/New_York");
    expect(backdatedLogTime("2026-11-01", { hours: 22, minutes: 0 }, newYork)).toEqual(
      new Date("2026-11-01T22:00:00-05:00"),
    );
    expect(backdatedLogTime("2026-10-31", { hours: 3, minutes: 30 }, newYork)).toEqual(
      new Date("2026-11-01T03:30:00-05:00"),
    );
  });

  // New York's clocks go back from 2am to 1am on 2026-11-01, so the wall clock
  // reads 1:30 twice: first at 1:30 EDT (-04:00), then at 1:30 EST (-05:00).
  it("takes the first time the wall clock reads a time the clocks going back repeat", () => {
    const newYork = clockAt("2026-11-03T12:00:00-05:00", "America/New_York");
    expect(backdatedLogTime("2026-10-31", { hours: 1, minutes: 30 }, newYork)).toEqual(
      new Date("2026-11-01T01:30:00-04:00"),
    );
  });

  it("keeps a repeated time in the Day when the next Day starts between its two readings", () => {
    // With a 1:45am day-start time, 2026-11-01 begins at the first 1:45 (EDT),
    // so only the first 1:30 still belongs to 2026-10-31.
    const newYork = {
      ...clockAt("2026-11-03T12:00:00-05:00", "America/New_York"),
      dayStart: { hours: 1, minutes: 45 },
    };
    expect(backdatedLogTime("2026-10-31", { hours: 1, minutes: 30 }, newYork)).toEqual(
      new Date("2026-11-01T01:30:00-04:00"),
    );
  });
});

describe("Fixing Logs on a past Day", () => {
  // Baseline 3 at Steady from 2026-11-12: limit 3 through 2026-11-18.
  const steady: Plan = {
    baseline: 3,
    initialPace: "steady",
    startDay: "2026-11-12",
    adjustments: [],
  };
  const clock = clockAt("2026-11-16T12:00:00+09:00");
  const snapshot = (logTimestamps: readonly Date[]) =>
    computeSnapshot({ plans: [steady], logTimestamps, ...clock });
  const threeOn14th = ["09", "12", "15"].map(
    (hours) => new Date(`2026-11-14T${hours}:00:00+09:00`),
  );
  const slipOn14th = (history: ReturnType<typeof snapshot>["history"]) =>
    history.find((day) => day.day === "2026-11-14");

  it("turns the Day into a Slip and resets the Streak when a back-dated Log takes it over", () => {
    const forgotten = backdatedLogTime("2026-11-14", { hours: 1, minutes: 0 }, clock)!;
    expect(snapshot(threeOn14th).streak).toBe(5);
    const after = snapshot([...threeOn14th, forgotten]);
    expect(slipOn14th(after.history)).toEqual({
      day: "2026-11-14",
      used: 4,
      dailyLimit: 3,
      slip: true,
      over: 1,
    });
    expect(after.streak).toBe(2);
  });

  it("clears the Slip and restores the Streak when the Log that caused it is deleted", () => {
    const fourOn14th = [...threeOn14th, new Date("2026-11-14T20:00:00+09:00")];
    expect(snapshot(fourOn14th).streak).toBe(2);
    const after = snapshot(fourOn14th.slice(0, -1));
    expect(slipOn14th(after.history)?.slip).toBe(false);
    expect(after.streak).toBe(5);
  });
});
