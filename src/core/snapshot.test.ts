import { describe, expect, it } from "vitest";
import { computeSnapshot } from "./index";

const tokyo = "Asia/Tokyo";
const fourAm = { hours: 4, minutes: 0 };
const plans = [
  { baseline: 10, initialPace: "steady", startDay: "2026-01-01", adjustments: [] },
] as const;

describe("Day boundary", () => {
  it("counts a Pouch logged at 1am toward the previous Day", () => {
    const snapshot = computeSnapshot({
      plans,
      logTimestamps: [new Date("2026-11-12T01:00:00+09:00")],
      dayStart: fourAm,
      timeZone: tokyo,
      now: new Date("2026-11-12T02:00:00+09:00"),
    });

    expect(snapshot.today).toBe("2026-11-11");
    expect(snapshot.usedToday).toBe(1);
  });

  it("counts a Pouch logged exactly at the day-start time toward the new Day", () => {
    const snapshot = computeSnapshot({
      plans,
      logTimestamps: [new Date("2026-11-12T03:59:59+09:00"), new Date("2026-11-12T04:00:00+09:00")],
      dayStart: fourAm,
      timeZone: tokyo,
      now: new Date("2026-11-12T04:00:00+09:00"),
    });

    expect(snapshot.today).toBe("2026-11-12");
    expect(snapshot.usedToday).toBe(1);
  });
});

describe("Day boundary across daylight saving", () => {
  const newYork = "America/New_York";

  it("starts the Day at 4am local time on the Day clocks spring forward", () => {
    // 2026-03-08: clocks jump from 2am EST to 3am EDT.
    const logTimestamps = [
      new Date("2026-03-07T04:00:00-05:00"), // first Pouch of Mar 7
      new Date("2026-03-08T03:30:00-04:00"), // late night, still Mar 7
      new Date("2026-03-08T04:00:00-04:00"), // first Pouch of Mar 8
    ];

    const lateNight = computeSnapshot({
      plans,
      logTimestamps,
      dayStart: fourAm,
      timeZone: newYork,
      now: new Date("2026-03-08T03:45:00-04:00"),
    });
    expect(lateNight.today).toBe("2026-03-07");
    expect(lateNight.usedToday).toBe(2);

    const morning = computeSnapshot({
      plans,
      logTimestamps,
      dayStart: fourAm,
      timeZone: newYork,
      now: new Date("2026-03-08T04:00:00-04:00"),
    });
    expect(morning.today).toBe("2026-03-08");
    expect(morning.usedToday).toBe(1);
  });

  it("starts the Day at 4am local time on the Day clocks fall back", () => {
    // 2026-11-01: clocks fall back from 2am EDT to 1am EST.
    const logTimestamps = [
      new Date("2026-11-01T01:30:00-04:00"), // first 1:30am, still Oct 31
      new Date("2026-11-01T01:30:00-05:00"), // repeated 1:30am, still Oct 31
      new Date("2026-11-01T03:30:00-05:00"), // late night, still Oct 31
      new Date("2026-11-01T04:00:00-05:00"), // first Pouch of Nov 1
    ];

    const lateNight = computeSnapshot({
      plans,
      logTimestamps,
      dayStart: fourAm,
      timeZone: newYork,
      now: new Date("2026-11-01T03:59:00-05:00"),
    });
    expect(lateNight.today).toBe("2026-10-31");
    expect(lateNight.usedToday).toBe(3);

    const morning = computeSnapshot({
      plans,
      logTimestamps,
      dayStart: fourAm,
      timeZone: newYork,
      now: new Date("2026-11-01T04:00:00-05:00"),
    });
    expect(morning.today).toBe("2026-11-01");
    expect(morning.usedToday).toBe(1);
  });
});
