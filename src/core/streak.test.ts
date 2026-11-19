import { describe, expect, it } from "vitest";
import { computeSnapshot, type Plan, type PlanHistory } from "./index";

const tokyo = "Asia/Tokyo";
const fourAm = { hours: 4, minutes: 0 };

/** Noon in Tokyo on the given Day, well clear of the 4am boundary. */
const noonOn = (day: string) => new Date(`${day}T12:00:00+09:00`);

/** `count` Pouches used on `day`. */
const pouches = (day: string, count: number) => Array.from({ length: count }, () => day);

function streakOn(day: string, plans: PlanHistory, logDays: readonly string[] = []) {
  return computeSnapshot({
    plans,
    logTimestamps: logDays.map(noonOn),
    dayStart: fourAm,
    timeZone: tokyo,
    now: noonOn(day),
  }).streak;
}

// Baseline 3 at Steady, starting 2026-11-12: limit 3 until 2026-11-18,
// 2 from the Step on 2026-11-19.
const steady: Plan = {
  baseline: 3,
  initialPace: "steady",
  startDay: "2026-11-12",
  adjustments: [],
};

describe("Streak", () => {
  it("includes today while today is at or under the Daily Limit", () => {
    expect(streakOn("2026-11-12", [steady], pouches("2026-11-12", 3))).toBe(1);
    expect(streakOn("2026-11-14", [steady], pouches("2026-11-14", 2))).toBe(3);
  });

  it("is 0 the moment today goes over the Daily Limit", () => {
    expect(streakOn("2026-11-14", [steady], pouches("2026-11-14", 4))).toBe(0);
  });

  it("counts Days with no Logs as at or under the Daily Limit", () => {
    expect(streakOn("2026-11-16", [steady])).toBe(5);
  });

  it("ends the count at a past Slip", () => {
    const logs = [...pouches("2026-11-13", 4), ...pouches("2026-11-15", 1)];
    expect(streakOn("2026-11-16", [steady], logs)).toBe(3);
  });

  it("stops at the Plan's start Day, ignoring Days before it", () => {
    const logs = pouches("2026-11-11", 50);
    expect(streakOn("2026-11-12", [steady], logs)).toBe(1);
    expect(streakOn("2026-11-13", [steady], logs)).toBe(2);
  });

  it("is 0 on a Day before the Plan's start Day", () => {
    expect(streakOn("2026-11-11", [steady])).toBe(0);
  });

  it("judges each Day against its own Daily Limit around a Step", () => {
    // 3 is at the limit on the last Day before the Step, but a Slip on the Step's Day.
    expect(streakOn("2026-11-19", [steady], pouches("2026-11-18", 3))).toBe(8);
    expect(streakOn("2026-11-20", [steady], pouches("2026-11-19", 3))).toBe(1);
  });

  it("is recalculated when a back-dated Log turns a past Day into a Slip", () => {
    const logs = pouches("2026-11-14", 3);
    expect(streakOn("2026-11-16", [steady], logs)).toBe(5);
    expect(streakOn("2026-11-16", [steady], [...logs, "2026-11-14"])).toBe(2);
  });

  it("is recalculated when deleting a Log clears a past Slip", () => {
    const logs = pouches("2026-11-14", 4);
    expect(streakOn("2026-11-16", [steady], logs)).toBe(2);
    expect(streakOn("2026-11-16", [steady], logs.slice(1))).toBe(5);
  });

  describe("on a Day boundary", () => {
    const streakAt = (now: string, logs: readonly string[]) =>
      computeSnapshot({
        plans: [steady],
        logTimestamps: logs.map((log) => new Date(log)),
        dayStart: fourAm,
        timeZone: tokyo,
        now: new Date(now),
      }).streak;
    const fourPouchesLateOn13th = Array.from({ length: 4 }, () => "2026-11-14T03:00:00+09:00");

    it("still judges the earlier Day just before the day-start time", () => {
      expect(streakAt("2026-11-14T03:59:00+09:00", fourPouchesLateOn13th)).toBe(0);
    });

    it("starts a new Day exactly at the day-start time", () => {
      expect(streakAt("2026-11-14T04:00:00+09:00", fourPouchesLateOn13th)).toBe(1);
    });
  });
});

describe("Streak after the Daily Limit reaches 0", () => {
  // Baseline 1 at Fast reaches 0 on 2026-11-15.
  const fast: Plan = { baseline: 1, initialPace: "fast", startDay: "2026-11-12", adjustments: [] };

  it("counts pouch-free Days from the Day the limit reaches 0", () => {
    const logs = pouches("2026-11-14", 1);
    expect(streakOn("2026-11-15", [fast], logs)).toBe(4);
    expect(streakOn("2026-12-31", [fast], [...logs, ...pouches("2026-11-14", 1)])).toBe(47);
  });

  it("treats a single Pouch as a Slip that resets the Streak, with the limit staying 0", () => {
    const logs = pouches("2026-12-01", 1);
    const snapshot = (day: string) =>
      computeSnapshot({
        plans: [fast],
        logTimestamps: logs.map(noonOn),
        dayStart: fourAm,
        timeZone: tokyo,
        now: noonOn(day),
      });
    expect(snapshot("2026-12-01")).toMatchObject({ streak: 0, dailyLimit: 0, left: -1 });
    expect(snapshot("2026-12-02")).toMatchObject({ streak: 1, dailyLimit: 0 });
    expect(snapshot("2026-12-20")).toMatchObject({ streak: 19, dailyLimit: 0 });
  });
});

describe("Streak across a New Plan", () => {
  // A New Plan at Baseline 10 starting 2026-11-20, after the first Plan's limit dropped to 2.
  const newPlan: Plan = {
    baseline: 10,
    initialPace: "steady",
    startDay: "2026-11-20",
    adjustments: [],
  };

  it("judges earlier Days against the old Plan and today against the new one", () => {
    expect(streakOn("2026-11-20", [steady, newPlan], pouches("2026-11-20", 10))).toBe(9);
    expect(streakOn("2026-11-20", [steady, newPlan], pouches("2026-11-19", 3))).toBe(1);
  });
});
