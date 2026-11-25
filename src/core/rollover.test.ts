import { describe, expect, it } from "vitest";
import { nextDayStart } from "./index";

const fourAm = { hours: 4, minutes: 0 };

describe("nextDayStart", () => {
  const tokyo = "Asia/Tokyo";

  it("is the coming day-start time when the Day began this morning", () => {
    expect(
      nextDayStart({
        now: new Date("2026-11-12T12:00:00+09:00"),
        dayStart: fourAm,
        timeZone: tokyo,
      }),
    ).toEqual(new Date("2026-11-13T04:00:00+09:00"));
  });

  it("is later the same morning just before the day-start time", () => {
    expect(
      nextDayStart({
        now: new Date("2026-11-13T03:59:00+09:00"),
        dayStart: fourAm,
        timeZone: tokyo,
      }),
    ).toEqual(new Date("2026-11-13T04:00:00+09:00"));
  });

  it("is a full Day later exactly at the day-start time", () => {
    expect(
      nextDayStart({
        now: new Date("2026-11-13T04:00:00+09:00"),
        dayStart: fourAm,
        timeZone: tokyo,
      }),
    ).toEqual(new Date("2026-11-14T04:00:00+09:00"));
  });

  describe("across daylight saving", () => {
    const newYork = "America/New_York";

    it("follows the wall clock when the clocks go forward", () => {
      expect(
        nextDayStart({
          now: new Date("2026-03-07T12:00:00-05:00"),
          dayStart: fourAm,
          timeZone: newYork,
        }),
      ).toEqual(new Date("2026-03-08T04:00:00-04:00"));
    });

    it("follows the wall clock when the clocks go back", () => {
      expect(
        nextDayStart({
          now: new Date("2026-10-31T12:00:00-04:00"),
          dayStart: fourAm,
          timeZone: newYork,
        }),
      ).toEqual(new Date("2026-11-01T04:00:00-05:00"));
    });

    it("starts the Day as the clocks jump past a day-start time they skip", () => {
      // 2:30am doesn't exist on 2026-03-08: the clocks go from 2:00 EST to 3:00 EDT.
      const halfPastTwo = { hours: 2, minutes: 30 };
      expect(
        nextDayStart({
          now: new Date("2026-03-07T12:00:00-05:00"),
          dayStart: halfPastTwo,
          timeZone: newYork,
        }),
      ).toEqual(new Date("2026-03-08T03:00:00-04:00"));
    });

    it("starts the Day at the first of two day-start times when the clocks go back", () => {
      // 1:30am happens twice on 2026-11-01: first in EDT, then again in EST.
      const halfPastOne = { hours: 1, minutes: 30 };
      expect(
        nextDayStart({
          now: new Date("2026-10-31T12:00:00-04:00"),
          dayStart: halfPastOne,
          timeZone: newYork,
        }),
      ).toEqual(new Date("2026-11-01T01:30:00-04:00"));
    });

    it("waits a full Day from inside the repeated hour once the Day has begun", () => {
      expect(
        nextDayStart({
          now: new Date("2026-11-01T01:10:00-05:00"),
          dayStart: { hours: 1, minutes: 30 },
          timeZone: newYork,
        }),
      ).toEqual(new Date("2026-11-02T01:30:00-05:00"));
    });
  });
});
