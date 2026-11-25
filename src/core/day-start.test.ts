import { describe, expect, it } from "vitest";
import { computeSnapshot, dayStartSetting, parseTimeOfDay } from "./index";

const tokyo = "Asia/Tokyo";
const fourAm = { hours: 4, minutes: 0 };
const plans = [
  { baseline: 3, initialPace: "steady", startDay: "2026-11-01", adjustments: [] },
] as const;

describe("The day-start time setting", () => {
  it("is 4am when unset", () => {
    expect(dayStartSetting(undefined)).toEqual(fourAm);
  });

  it("is the saved time when set", () => {
    expect(dayStartSetting({ hours: 2, minutes: 30 })).toEqual({ hours: 2, minutes: 30 });
  });
});

describe("Reading a wall-clock time from a time input", () => {
  it.each([
    ["04:00", { hours: 4, minutes: 0 }],
    ["00:00", { hours: 0, minutes: 0 }],
    ["23:59", { hours: 23, minutes: 59 }],
    ["2:30", { hours: 2, minutes: 30 }],
  ])("accepts %j", (text, time) => {
    expect(parseTimeOfDay(text)).toEqual(time);
  });

  it.each(["", "4", "24:00", "12:60", "4am", "04:00:00", "-1:00"])("rejects %j", (text) => {
    expect(parseTimeOfDay(text)).toBeNull();
  });
});

describe("Changing the day-start time", () => {
  // A Pouch at 2:30am Tokyo time on 2026-11-12.
  const halfPastTwo = new Date("2026-11-12T02:30:00+09:00");
  const lateMorning = new Date("2026-11-12T11:00:00+09:00");

  it("counts a 2:30am Pouch toward the previous Day with a 4am day-start time", () => {
    const snapshot = computeSnapshot({
      plans,
      logTimestamps: [halfPastTwo],
      dayStart: fourAm,
      timeZone: tokyo,
      now: lateMorning,
    });

    expect(snapshot.today).toBe("2026-11-12");
    expect(snapshot.usedToday).toBe(0);
  });

  it("moves the same Pouch onto the new Day with a 2am day-start time", () => {
    const snapshot = computeSnapshot({
      plans,
      logTimestamps: [halfPastTwo],
      dayStart: { hours: 2, minutes: 0 },
      timeZone: tokyo,
      now: lateMorning,
    });

    expect(snapshot.today).toBe("2026-11-12");
    expect(snapshot.usedToday).toBe(1);
  });

  it("starts the Day exactly at a non-default day-start time, not a moment before", () => {
    const sixThirty = { hours: 6, minutes: 30 };
    const input = {
      plans,
      logTimestamps: [new Date("2026-11-12T06:29:59+09:00"), new Date("2026-11-12T06:30:00+09:00")],
      dayStart: sixThirty,
      timeZone: tokyo,
    };

    const justBefore = computeSnapshot({ ...input, now: new Date("2026-11-12T06:29:59+09:00") });
    expect(justBefore.today).toBe("2026-11-11");
    expect(justBefore.usedToday).toBe(1);

    const atStart = computeSnapshot({ ...input, now: new Date("2026-11-12T06:30:00+09:00") });
    expect(atStart.today).toBe("2026-11-12");
    expect(atStart.usedToday).toBe(1);
  });

  it("judges the Streak on the new Day boundaries", () => {
    // Daily Limit 3 from 2026-11-01 to 2026-11-07. Four Pouches late on the
    // evening of 2026-11-05 and one just after midnight.
    const logTimestamps = [
      new Date("2026-11-05T21:00:00+09:00"),
      new Date("2026-11-05T22:00:00+09:00"),
      new Date("2026-11-05T23:00:00+09:00"),
      new Date("2026-11-06T00:30:00+09:00"),
    ];
    const now = new Date("2026-11-06T12:00:00+09:00");

    // With 4am, all four are on 2026-11-05: a Slip, so the Streak is today only.
    expect(
      computeSnapshot({ plans, logTimestamps, dayStart: fourAm, timeZone: tokyo, now }).streak,
    ).toBe(1);

    // With midnight, the 12:30am Pouch moves to 2026-11-06: no Slip.
    const midnight = { hours: 0, minutes: 0 };
    const snapshot = computeSnapshot({
      plans,
      logTimestamps,
      dayStart: midnight,
      timeZone: tokyo,
      now,
    });
    expect(snapshot.streak).toBe(6);
    expect(snapshot.usedToday).toBe(1);
  });
});

describe("A non-default day-start time across daylight saving", () => {
  const newYork = "America/New_York";

  it("starts the Day as the clocks jump past a day-start time they skip", () => {
    // 2026-03-08: clocks jump from 2am EST to 3am EDT, skipping 2:30am.
    const halfPastTwo = { hours: 2, minutes: 30 };
    const logTimestamps = [
      new Date("2026-03-08T01:59:00-05:00"), // still Mar 7
      new Date("2026-03-08T03:00:00-04:00"), // first moment of Mar 8
    ];

    const lateNight = computeSnapshot({
      plans,
      logTimestamps,
      dayStart: halfPastTwo,
      timeZone: newYork,
      now: new Date("2026-03-08T01:59:30-05:00"),
    });
    expect(lateNight.today).toBe("2026-03-07");
    expect(lateNight.usedToday).toBe(1);

    const afterJump = computeSnapshot({
      plans,
      logTimestamps,
      dayStart: halfPastTwo,
      timeZone: newYork,
      now: new Date("2026-03-08T03:00:00-04:00"),
    });
    expect(afterJump.today).toBe("2026-03-08");
    expect(afterJump.usedToday).toBe(1);
  });

  it("starts the Day at the first of two 1:30ams when the clocks go back", () => {
    // 2026-11-01: clocks go back from 2am EDT to 1am EST, so 1:30am happens twice.
    const halfPastOne = { hours: 1, minutes: 30 };
    const logTimestamps = [
      new Date("2026-11-01T01:29:00-04:00"), // still Oct 31
      new Date("2026-11-01T01:30:00-04:00"), // first moment of Nov 1
      new Date("2026-11-01T01:10:00-05:00"), // the repeated hour, still Nov 1
    ];

    const justBefore = computeSnapshot({
      plans,
      logTimestamps,
      dayStart: halfPastOne,
      timeZone: newYork,
      now: new Date("2026-11-01T01:29:59-04:00"),
    });
    expect(justBefore.today).toBe("2026-10-31");
    expect(justBefore.usedToday).toBe(1);

    const repeatedHour = computeSnapshot({
      plans,
      logTimestamps,
      dayStart: halfPastOne,
      timeZone: newYork,
      now: new Date("2026-11-01T01:20:00-05:00"),
    });
    expect(repeatedHour.today).toBe("2026-11-01");
    expect(repeatedHour.usedToday).toBe(2);
  });
});
