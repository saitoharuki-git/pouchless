import { describe, expect, it } from "vitest";
import { parseBaseline, startPlan } from "./index";

const tokyo = "Asia/Tokyo";
const fourAm = { hours: 4, minutes: 0 };

describe("Baseline", () => {
  it.each(["1", "10", " 25 ", "999"])("accepts %j", (text) => {
    expect(parseBaseline(text)).toBe(Number(text));
  });

  it.each(["", "0", "-3", "2.5", "1.0", "abc", "1e3", "1000", "0x10"])("rejects %j", (text) => {
    expect(parseBaseline(text)).toBeNull();
  });
});

describe("Starting a Plan", () => {
  it("starts the Plan on the Day setup is finished, at the chosen Baseline and Pace", () => {
    const plan = startPlan(
      { baseline: 10, pace: "fast" },
      { now: new Date("2026-11-19T12:00:00+09:00"), dayStart: fourAm, timeZone: tokyo },
    );

    expect(plan).toEqual({
      baseline: 10,
      initialPace: "fast",
      startDay: "2026-11-19",
      adjustments: [],
    });
  });

  it("starts the Plan on the previous Day when setup is finished before the day-start time", () => {
    const plan = startPlan(
      { baseline: 10, pace: "steady" },
      { now: new Date("2026-11-19T01:00:00+09:00"), dayStart: fourAm, timeZone: tokyo },
    );

    expect(plan.startDay).toBe("2026-11-18");
  });
});
