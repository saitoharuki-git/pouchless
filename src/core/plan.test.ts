import { describe, expect, it } from "vitest";
import { computeSnapshot, type Pace, type Plan } from "./index";

const tokyo = "Asia/Tokyo";
const fourAm = { hours: 4, minutes: 0 };

/** Noon in Tokyo on the given Day, well clear of the 4am boundary. */
const noonOn = (day: string) => new Date(`${day}T12:00:00+09:00`);

function snapshotOn(day: string, plan: Plan, logDays: readonly string[] = []) {
  return computeSnapshot({
    plans: [plan],
    logTimestamps: logDays.map(noonOn),
    dayStart: fourAm,
    timeZone: tokyo,
    now: noonOn(day),
  });
}

const plan = (baseline: number, pace: Pace): Plan => ({
  baseline,
  initialPace: pace,
  startDay: "2026-11-12",
  adjustments: [],
});

describe("Plan start", () => {
  it("sets the Daily Limit to the Baseline on the start Day", () => {
    const snapshot = snapshotOn("2026-11-12", plan(10, "steady"), [
      "2026-11-12",
      "2026-11-12",
      "2026-11-12",
    ]);

    expect(snapshot.dailyLimit).toBe(10);
    expect(snapshot.usedToday).toBe(3);
    expect(snapshot.left).toBe(7);
  });
});

describe("Step timing", () => {
  it.each([
    { pace: "gentle", lastDayBefore: "2026-11-25", stepDay: "2026-11-26" },
    { pace: "steady", lastDayBefore: "2026-11-18", stepDay: "2026-11-19" },
    { pace: "fast", lastDayBefore: "2026-11-14", stepDay: "2026-11-15" },
  ] as const)(
    "takes the first $pace Step one interval after the start Day, on $stepDay",
    ({ pace, lastDayBefore, stepDay }) => {
      expect(snapshotOn("2026-11-12", plan(10, pace)).nextStepDay).toBe(stepDay);
      expect(snapshotOn(lastDayBefore, plan(10, pace)).dailyLimit).toBe(10);
      expect(snapshotOn(stepDay, plan(10, pace)).dailyLimit).toBe(9);
    },
  );
});

describe("Daily Limit over the Plan", () => {
  it("lowers the Daily Limit by 1 at each Step", () => {
    const steady = plan(5, "steady");
    expect(snapshotOn("2026-11-18", steady).dailyLimit).toBe(5);
    expect(snapshotOn("2026-11-19", steady).dailyLimit).toBe(4);
    expect(snapshotOn("2026-11-25", steady).dailyLimit).toBe(4);
    expect(snapshotOn("2026-11-26", steady).dailyLimit).toBe(3);
    expect(snapshotOn("2026-12-03", steady)).toMatchObject({
      dailyLimit: 2,
      nextStepDay: "2026-12-10",
    });
  });

  it("never lowers the Daily Limit below 0", () => {
    // Baseline 2 at Fast reaches 0 on 2026-11-18.
    const fast = plan(2, "fast");
    expect(snapshotOn("2026-11-18", fast)).toMatchObject({ dailyLimit: 0, nextStepDay: null });
    expect(snapshotOn("2027-06-01", fast)).toMatchObject({ dailyLimit: 0, nextStepDay: null });
  });

  it("shows Pouches left as negative when over the Daily Limit", () => {
    const snapshot = snapshotOn("2026-11-12", plan(1, "steady"), [
      "2026-11-12",
      "2026-11-12",
      "2026-11-12",
    ]);
    expect(snapshot.left).toBe(-2);
  });
});

describe("Quit Date", () => {
  it.each([
    { pace: "gentle", quitDate: "2027-01-07" }, // 4 × 14 Days
    { pace: "steady", quitDate: "2026-12-10" }, // 4 × 7 Days
    { pace: "fast", quitDate: "2026-11-24" }, // 4 × 3 Days
  ] as const)("is $quitDate on the start Day for Baseline 4 at $pace", ({ pace, quitDate }) => {
    expect(snapshotOn("2026-11-12", plan(4, pace)).quitDate).toBe(quitDate);
  });

  it("stays the same after Steps have happened", () => {
    expect(snapshotOn("2026-11-19", plan(4, "steady")).quitDate).toBe("2026-12-10");
    expect(snapshotOn("2026-12-09", plan(4, "steady")).quitDate).toBe("2026-12-10");
  });

  it("is the Day the Daily Limit first reached 0, once it has", () => {
    expect(snapshotOn("2026-12-10", plan(4, "steady")).quitDate).toBe("2026-12-10");
    expect(snapshotOn("2027-03-01", plan(4, "steady")).quitDate).toBe("2026-12-10");
  });
});

describe("Before the start Day", () => {
  it("holds the Daily Limit at the Baseline if the clock reads a Day before the start", () => {
    // E.g. after a clock correction or a move to a time zone further west.
    expect(snapshotOn("2026-11-11", plan(4, "steady"))).toMatchObject({
      dailyLimit: 4,
      nextStepDay: "2026-11-19",
      quitDate: "2026-12-10",
    });
  });
});
