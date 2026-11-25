import { describe, expect, it } from "vitest";
import {
  computeSnapshot,
  previewNewPlan,
  startNewPlan,
  type Plan,
  type PlanChoice,
  type PlanHistory,
} from "./index";

const tokyo = "Asia/Tokyo";
const fourAm = { hours: 4, minutes: 0 };

/** Noon in Tokyo on the given Day, well clear of the 4am boundary. */
const noonOn = (day: string) => new Date(`${day}T12:00:00+09:00`);

const clockAt = (now: Date) => ({ now, dayStart: fourAm, timeZone: tokyo });

/** `count` Pouches used at noon on `day`. */
const pouches = (day: string, count: number) => Array.from({ length: count }, () => noonOn(day));

const snapshotAt = (now: Date, plans: PlanHistory, logTimestamps: readonly Date[] = []) =>
  computeSnapshot({ plans, logTimestamps, dayStart: fourAm, timeZone: tokyo, now });

// Baseline 3 at Steady from 2026-11-12: limit 3 until 2026-11-18, 2 from 2026-11-19.
const old: Plan = { baseline: 3, initialPace: "steady", startDay: "2026-11-12", adjustments: [] };

// The same Plan with a Repeat Step on 2026-11-15: limit 3 until 2026-11-25.
const oldRepeated: Plan = { ...old, adjustments: [{ kind: "repeatStep", day: "2026-11-15" }] };

const fresh: PlanChoice = { baseline: 1, pace: "fast" };

/** The history after starting `fresh` at noon on 2026-11-21. */
const afterNewPlan = (current: Plan) =>
  startNewPlan([current], fresh, clockAt(noonOn("2026-11-21")));

describe("Starting a New Plan", () => {
  it("appends a Plan starting today at the new Baseline and Pace, keeping the old one", () => {
    const plans = startNewPlan([old], { baseline: 8, pace: "fast" }, clockAt(noonOn("2026-11-20")));

    expect(plans).toEqual([
      old,
      { baseline: 8, initialPace: "fast", startDay: "2026-11-20", adjustments: [] },
    ]);
  });

  it("starts on the previous Day just before the day-start time, and on the new Day exactly at it", () => {
    const before = startNewPlan([old], fresh, clockAt(new Date("2026-11-21T03:59:59+09:00")));
    const at = startNewPlan([old], fresh, clockAt(new Date("2026-11-21T04:00:00+09:00")));

    expect(before.at(-1)?.startDay).toBe("2026-11-20");
    expect(at.at(-1)?.startDay).toBe("2026-11-21");
  });
});

describe("After a New Plan", () => {
  it("judges today against the new Baseline and Pace", () => {
    const today = snapshotAt(noonOn("2026-11-21"), afterNewPlan(old));

    expect(today.dailyLimit).toBe(1);
    expect(today.pace).toBe("fast");
    expect(today.nextStepDay).toBe("2026-11-24");
    expect(today.quitDate).toBe("2026-11-24");
  });

  it("counts Pouches logged earlier on the Day the New Plan started", () => {
    const logs = [new Date("2026-11-21T08:00:00+09:00")];
    const today = snapshotAt(noonOn("2026-11-21"), afterNewPlan(old), logs);

    expect(today.usedToday).toBe(1);
    expect(today.left).toBe(0);
  });

  it("keeps each earlier Day's old Daily Limit and Slip in History", () => {
    const logs = [...pouches("2026-11-19", 3), ...pouches("2026-11-21", 1)];
    const { history } = snapshotAt(noonOn("2026-11-21"), afterNewPlan(old), logs);

    expect(history.slice(0, 4)).toEqual([
      { day: "2026-11-21", used: 1, dailyLimit: 1, slip: false, over: 0 },
      { day: "2026-11-20", used: 0, dailyLimit: 2, slip: false, over: 0 },
      { day: "2026-11-19", used: 3, dailyLimit: 2, slip: true, over: 1 },
      { day: "2026-11-18", used: 0, dailyLimit: 3, slip: false, over: 0 },
    ]);
    expect(history.at(-1)).toEqual({
      day: "2026-11-12",
      used: 0,
      dailyLimit: 3,
      slip: false,
      over: 0,
    });
  });

  it("judges the Days before it against the old Plan, including its Repeat Steps", () => {
    // 3 used on 2026-11-19 and 2026-11-20: at the old limit of 3 (held by the
    // Repeat Step), though over the New Plan's Baseline of 1.
    const logs = [...pouches("2026-11-19", 3), ...pouches("2026-11-20", 3)];

    expect(snapshotAt(noonOn("2026-11-21"), afterNewPlan(oldRepeated), logs).streak).toBe(10);
  });

  it("ends the Streak at a Slip against the old Plan on the Day before the switch", () => {
    // Without the Repeat Step the old limit is 2 from 2026-11-19, so 3 is a Slip.
    const logs = pouches("2026-11-20", 3);

    expect(snapshotAt(noonOn("2026-11-21"), afterNewPlan(old), logs).streak).toBe(1);
  });

  it("carries the Streak across the switch while each Day stays at or under its own limit", () => {
    const plans = afterNewPlan(old);
    const logs = [...pouches("2026-11-20", 2), ...pouches("2026-11-21", 1)];

    expect(snapshotAt(noonOn("2026-11-21"), plans, logs).streak).toBe(10);
    expect(snapshotAt(noonOn("2026-11-22"), plans, logs).streak).toBe(11);
  });

  it("makes the Streak 0 when the New Plan's first Day goes over the new Baseline", () => {
    const logs = pouches("2026-11-21", 2);

    expect(snapshotAt(noonOn("2026-11-21"), afterNewPlan(old), logs).streak).toBe(0);
  });

  it("uses the newest Plan when two are started on the same Day", () => {
    const plans = startNewPlan(
      afterNewPlan(old),
      { baseline: 6, pace: "gentle" },
      clockAt(new Date("2026-11-21T18:00:00+09:00")),
    );
    const logs = [...pouches("2026-11-20", 2), ...pouches("2026-11-21", 5)];
    const today = snapshotAt(new Date("2026-11-21T19:00:00+09:00"), plans, logs);

    expect(today.dailyLimit).toBe(6);
    expect(today.streak).toBe(10);
  });
});

describe("Previewing a New Plan", () => {
  it("matches the snapshot after actually starting it", () => {
    const now = noonOn("2026-11-21");
    const logs = pouches("2026-11-20", 2);
    const input = {
      plans: [oldRepeated] as const,
      logTimestamps: logs,
      dayStart: fourAm,
      timeZone: tokyo,
      now,
    };
    const plans = startNewPlan(input.plans, { baseline: 12, pace: "gentle" }, input);

    expect(previewNewPlan(input, { baseline: 12, pace: "gentle" })).toEqual(
      snapshotAt(now, plans, logs),
    );
    expect(previewNewPlan(input, { baseline: 12, pace: "gentle" }).quitDate).toBe("2027-05-08");
  });
});
