import { describe, expect, it } from "vitest";
import {
  adjustCurrentPlan,
  computeSnapshot,
  previewAdjustment,
  type Adjustment,
  type AdjustmentProposal,
  type Pace,
  type Plan,
} from "./index";

const tokyo = "Asia/Tokyo";
const fourAm = { hours: 4, minutes: 0 };

/** Noon in Tokyo on the given Day, well clear of the 4am boundary. */
const noonOn = (day: string) => new Date(`${day}T12:00:00+09:00`);

const inputOn = (day: string, plan: Plan, now = noonOn(day)) => ({
  plans: [plan] as const,
  logTimestamps: [],
  dayStart: fourAm,
  timeZone: tokyo,
  now,
});

const snapshotOn = (day: string, plan: Plan) => computeSnapshot(inputOn(day, plan));

const clockOn = (now: Date) => ({ now, dayStart: fourAm, timeZone: tokyo });

/** The current Plan after making `proposal` at `now`, or null when unavailable. */
const adjustedAt = (now: Date, current: Plan, proposal: AdjustmentProposal) =>
  adjustCurrentPlan([current], proposal, clockOn(now))?.[0] ?? null;

/** A Plan starting on 2026-11-12 with the given adjustments. */
const plan = (baseline: number, pace: Pace, adjustments: Adjustment[] = []): Plan => ({
  baseline,
  initialPace: pace,
  startDay: "2026-11-12",
  adjustments,
});

describe("Repeat Step", () => {
  // Without adjustments, Baseline 4 at Steady steps on Nov 19, 26, Dec 3 and reaches 0 on Dec 10.

  it("pushes the next Step and the Quit Date back by one interval", () => {
    const repeated = plan(4, "steady", [{ kind: "repeatStep", day: "2026-11-14" }]);

    expect(snapshotOn("2026-11-14", repeated)).toMatchObject({
      dailyLimit: 4,
      nextStepDay: "2026-11-26",
      quitDate: "2026-12-17",
    });
    expect(snapshotOn("2026-11-25", repeated).dailyLimit).toBe(4);
    expect(snapshotOn("2026-11-26", repeated).dailyLimit).toBe(3);
  });

  it("pushes the first Step back when used on the start Day", () => {
    const onStartDay = plan(4, "steady", [{ kind: "repeatStep", day: "2026-11-12" }]);

    expect(snapshotOn("2026-11-12", onStartDay)).toMatchObject({
      dailyLimit: 4,
      nextStepDay: "2026-11-26",
      quitDate: "2026-12-17",
    });
  });

  it("ignores it on a Day before it was made, even one before the start Day", () => {
    const repeated = plan(4, "steady", [{ kind: "repeatStep", day: "2026-11-14" }]);

    expect(snapshotOn("2026-11-11", repeated)).toMatchObject({
      dailyLimit: 4,
      nextStepDay: "2026-11-19",
      quitDate: "2026-12-10",
    });
  });

  it("pushes the next Step back one more interval each time it is used", () => {
    const twiceOnOneDay = plan(4, "steady", [
      { kind: "repeatStep", day: "2026-11-14" },
      { kind: "repeatStep", day: "2026-11-14" },
    ]);
    expect(snapshotOn("2026-11-14", twiceOnOneDay)).toMatchObject({
      dailyLimit: 4,
      nextStepDay: "2026-12-03",
      quitDate: "2026-12-24",
    });

    const onceBeforeAndOnceAfterAStep = plan(4, "steady", [
      { kind: "repeatStep", day: "2026-11-14" },
      { kind: "repeatStep", day: "2026-11-27" },
    ]);
    expect(snapshotOn("2026-11-26", onceBeforeAndOnceAfterAStep)).toMatchObject({
      dailyLimit: 3,
      nextStepDay: "2026-12-03",
      quitDate: "2026-12-17",
    });
    expect(snapshotOn("2026-11-27", onceBeforeAndOnceAfterAStep)).toMatchObject({
      dailyLimit: 3,
      nextStepDay: "2026-12-10",
      quitDate: "2026-12-24",
    });
  });

  it("holds the Daily Limit the Step just set when used on a Step's Day", () => {
    const onStepDay = plan(4, "steady", [{ kind: "repeatStep", day: "2026-11-19" }]);

    expect(snapshotOn("2026-11-19", onStepDay)).toMatchObject({
      dailyLimit: 3,
      nextStepDay: "2026-12-03",
      quitDate: "2026-12-17",
    });
  });

  it("leaves past Days' Daily Limits unchanged", () => {
    // Steps already happened on Nov 19 and 26; Repeat Step on Nov 28.
    const late = plan(4, "steady", [{ kind: "repeatStep", day: "2026-11-28" }]);

    expect(snapshotOn("2026-11-18", late).dailyLimit).toBe(4);
    expect(snapshotOn("2026-11-19", late).dailyLimit).toBe(3);
    expect(snapshotOn("2026-11-26", late).dailyLimit).toBe(2);
    expect(snapshotOn("2026-12-03", late).dailyLimit).toBe(2);
    expect(snapshotOn("2026-12-10", late).dailyLimit).toBe(1);
  });
});

describe("Pace change", () => {
  // Without adjustments, Baseline 4 at Steady steps on Nov 19 and next on Nov 26.

  it("keeps today's Daily Limit and puts the next Step one new interval later", () => {
    const faster = plan(4, "steady", [{ kind: "changePace", pace: "fast", day: "2026-11-22" }]);

    expect(snapshotOn("2026-11-22", faster)).toMatchObject({
      dailyLimit: 3,
      pace: "fast",
      nextStepDay: "2026-11-25",
      quitDate: "2026-12-01",
    });
    expect(snapshotOn("2026-11-24", faster).dailyLimit).toBe(3);
    expect(snapshotOn("2026-11-25", faster).dailyLimit).toBe(2);
    expect(snapshotOn("2026-11-28", faster).dailyLimit).toBe(1);
    expect(snapshotOn("2026-12-01", faster)).toMatchObject({
      dailyLimit: 0,
      nextStepDay: null,
      quitDate: "2026-12-01",
    });
  });

  it("leaves past Days' Daily Limits unchanged", () => {
    const slower = plan(4, "steady", [{ kind: "changePace", pace: "gentle", day: "2026-11-22" }]);

    expect(snapshotOn("2026-11-18", slower)).toMatchObject({ dailyLimit: 4, pace: "steady" });
    expect(snapshotOn("2026-11-21", slower)).toMatchObject({ dailyLimit: 3, pace: "steady" });
    expect(snapshotOn("2026-11-26", slower).dailyLimit).toBe(3);
    expect(snapshotOn("2026-12-05", slower).dailyLimit).toBe(3);
    expect(snapshotOn("2026-12-06", slower).dailyLimit).toBe(2);
  });

  it("keeps the Daily Limit the Step just set when made on a Step's Day", () => {
    const slower = plan(4, "steady", [{ kind: "changePace", pace: "gentle", day: "2026-11-19" }]);

    expect(snapshotOn("2026-11-19", slower)).toMatchObject({
      dailyLimit: 3,
      nextStepDay: "2026-12-03",
      quitDate: "2026-12-31",
    });
  });

  it("keeps the Quit Date when made after the Daily Limit reached 0", () => {
    const slowerAfterZero = plan(4, "steady", [
      { kind: "changePace", pace: "gentle", day: "2027-01-01" },
    ]);

    expect(snapshotOn("2027-06-01", slowerAfterZero)).toMatchObject({
      dailyLimit: 0,
      pace: "gentle",
      nextStepDay: null,
      quitDate: "2026-12-10",
    });
  });

  it("makes a later Repeat Step hold for one interval of the new Pace", () => {
    const fasterThenRepeated = plan(4, "steady", [
      { kind: "changePace", pace: "fast", day: "2026-11-22" },
      { kind: "repeatStep", day: "2026-11-23" },
    ]);

    expect(snapshotOn("2026-11-23", fasterThenRepeated)).toMatchObject({
      dailyLimit: 3,
      nextStepDay: "2026-11-28",
      quitDate: "2026-12-04",
    });
  });
});

describe("Making an adjustment", () => {
  it("records a Repeat Step on the current Day", () => {
    const adjusted = adjustedAt(noonOn("2026-11-14"), plan(4, "steady"), { kind: "repeatStep" });

    expect(adjusted?.adjustments).toEqual([{ kind: "repeatStep", day: "2026-11-14" }]);
  });

  it("records an adjustment made just before the day-start time on the previous Day", () => {
    const adjusted = adjustedAt(new Date("2026-11-15T03:59:00+09:00"), plan(4, "steady"), {
      kind: "changePace",
      pace: "fast",
    });

    expect(adjusted?.adjustments).toEqual([
      { kind: "changePace", pace: "fast", day: "2026-11-14" },
    ]);
  });

  it("records an adjustment made exactly at the day-start time on the new Day", () => {
    const adjusted = adjustedAt(new Date("2026-11-15T04:00:00+09:00"), plan(4, "steady"), {
      kind: "repeatStep",
    });

    expect(adjusted?.adjustments).toEqual([{ kind: "repeatStep", day: "2026-11-15" }]);
  });

  it("keeps earlier adjustments", () => {
    const once = plan(4, "steady", [{ kind: "repeatStep", day: "2026-11-14" }]);
    const twice = adjustedAt(noonOn("2026-11-20"), once, { kind: "repeatStep" });

    expect(twice?.adjustments).toEqual([
      { kind: "repeatStep", day: "2026-11-14" },
      { kind: "repeatStep", day: "2026-11-20" },
    ]);
  });

  it("adjusts only the current Plan, leaving earlier Plans alone", () => {
    const earlier: Plan = { ...plan(10, "fast"), startDay: "2026-10-01" };
    const plans = adjustCurrentPlan(
      [earlier, plan(4, "steady")],
      { kind: "repeatStep" },
      clockOn(noonOn("2026-11-14")),
    );

    expect(plans).toEqual([
      earlier,
      plan(4, "steady", [{ kind: "repeatStep", day: "2026-11-14" }]),
    ]);
  });

  it.each([
    { when: "on the Day the Daily Limit reaches 0", day: "2026-12-10" },
    { when: "well after the Daily Limit reached 0", day: "2027-06-01" },
  ])("makes Repeat Step unavailable $when", ({ day }) => {
    const repeat = { kind: "repeatStep" } as const;

    expect(adjustedAt(noonOn(day), plan(4, "steady"), repeat)).toBeNull();
    expect(previewAdjustment(inputOn(day, plan(4, "steady")), repeat)).toBeNull();
  });

  it("keeps Repeat Step available on the last Day before the limit reaches 0", () => {
    expect(
      adjustedAt(noonOn("2026-12-09"), plan(4, "steady"), { kind: "repeatStep" }),
    ).not.toBeNull();
  });

  it("does not offer a change to the Pace already in effect", () => {
    const faster = plan(4, "steady", [{ kind: "changePace", pace: "fast", day: "2026-11-14" }]);
    const toFast = { kind: "changePace", pace: "fast" } as const;

    expect(adjustedAt(noonOn("2026-11-20"), faster, toFast)).toBeNull();
    expect(previewAdjustment(inputOn("2026-11-20", faster), toFast)).toBeNull();
    expect(
      previewAdjustment(inputOn("2026-11-20", faster), { kind: "changePace", pace: "steady" }),
    ).not.toBeNull();
  });
});

describe("Previewing an adjustment", () => {
  const twoPlans = [
    { ...plan(10, "fast"), startDay: "2026-10-01" },
    plan(4, "steady", [{ kind: "repeatStep", day: "2026-11-14" }]),
  ] as const;

  it.each<{ proposal: AdjustmentProposal; quitDate: string }>([
    { proposal: { kind: "repeatStep" }, quitDate: "2026-12-24" },
    { proposal: { kind: "changePace", pace: "gentle" }, quitDate: "2027-01-07" },
    { proposal: { kind: "changePace", pace: "fast" }, quitDate: "2026-12-05" },
  ])("matches the snapshot after making $proposal", ({ proposal, quitDate }) => {
    // Nov 26: the delayed first Step has just taken the limit to 3.
    const now = new Date("2026-11-26T20:00:00+09:00");
    const input = { ...inputOn("2026-11-26", twoPlans[1]), plans: twoPlans, logTimestamps: [now] };

    const preview = previewAdjustment(input, proposal);
    const plans = adjustCurrentPlan(twoPlans, proposal, clockOn(now))!;
    const applied = computeSnapshot({ ...input, plans });

    expect(preview).toEqual(applied);
    expect(preview?.quitDate).toBe(quitDate);
  });
});
