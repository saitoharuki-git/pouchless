import { describe, expect, it } from "vitest";
import { computeSnapshot, logsOnDay, type Log, type Plan, type PlanHistory } from "./index";

const tokyo = "Asia/Tokyo";
const fourAm = { hours: 4, minutes: 0 };

/** Noon in Tokyo on the given Day, well clear of the 4am boundary. */
const noonOn = (day: string) => new Date(`${day}T12:00:00+09:00`);

/** `count` Pouches used on `day`. */
const pouches = (day: string, count: number) => Array.from({ length: count }, () => day);

function snapshotOn(day: string, plans: PlanHistory, logDays: readonly string[] = []) {
  return computeSnapshot({
    plans,
    logTimestamps: logDays.map(noonOn),
    dayStart: fourAm,
    timeZone: tokyo,
    now: noonOn(day),
  });
}

// Baseline 3 at Steady, starting 2026-11-12: limit 3 until 2026-11-18,
// 2 from the Step on 2026-11-19.
const steady: Plan = {
  baseline: 3,
  initialPace: "steady",
  startDay: "2026-11-12",
  adjustments: [],
};

describe("History", () => {
  it("lists every Day from the first Plan's start Day to today, newest first", () => {
    const { history } = snapshotOn("2026-11-14", [steady], pouches("2026-11-13", 2));
    expect(history).toEqual([
      { day: "2026-11-14", used: 0, dailyLimit: 3, slip: false, over: 0 },
      { day: "2026-11-13", used: 2, dailyLimit: 3, slip: false, over: 0 },
      { day: "2026-11-12", used: 0, dailyLimit: 3, slip: false, over: 0 },
    ]);
  });

  it("is only the start Day on the start Day", () => {
    expect(snapshotOn("2026-11-12", [steady]).history.map((day) => day.day)).toEqual([
      "2026-11-12",
    ]);
  });

  it("is empty on a Day before the Plan's start Day", () => {
    expect(snapshotOn("2026-11-11", [steady]).history).toEqual([]);
  });

  it("leaves out Logs before the first Plan's start Day", () => {
    const { history } = snapshotOn("2026-11-12", [steady], pouches("2026-11-11", 5));
    expect(history).toEqual([{ day: "2026-11-12", used: 0, dailyLimit: 3, slip: false, over: 0 }]);
  });

  it("marks a Day over its own Daily Limit as a Slip, around a Step", () => {
    const logs = [...pouches("2026-11-18", 3), ...pouches("2026-11-19", 3)];
    const { history } = snapshotOn("2026-11-20", [steady], logs);
    expect(history.slice(0, 3)).toEqual([
      { day: "2026-11-20", used: 0, dailyLimit: 2, slip: false, over: 0 },
      { day: "2026-11-19", used: 3, dailyLimit: 2, slip: true, over: 1 },
      { day: "2026-11-18", used: 3, dailyLimit: 3, slip: false, over: 0 },
    ]);
  });

  it("marks today a Slip while today is over its Daily Limit", () => {
    const { history } = snapshotOn("2026-11-12", [steady], pouches("2026-11-12", 4));
    expect(history).toEqual([{ day: "2026-11-12", used: 4, dailyLimit: 3, slip: true, over: 1 }]);
  });

  it("judges each Day against the Plan in effect on it across a New Plan", () => {
    const newPlan: Plan = {
      baseline: 10,
      initialPace: "steady",
      startDay: "2026-11-20",
      adjustments: [],
    };
    const logs = [...pouches("2026-11-19", 3), ...pouches("2026-11-20", 5)];
    const { history } = snapshotOn("2026-11-20", [steady, newPlan], logs);
    expect(history.slice(0, 2)).toEqual([
      { day: "2026-11-20", used: 5, dailyLimit: 10, slip: false, over: 0 },
      { day: "2026-11-19", used: 3, dailyLimit: 2, slip: true, over: 1 },
    ]);
    expect(history).toHaveLength(9);
  });

  it("shows a Daily Limit of 0 from the Day it reaches 0, with one Pouch a Slip", () => {
    // Steps on 2026-11-19 (2), 2026-11-26 (1) and 2026-12-03 (0).
    const { history } = snapshotOn("2026-12-03", [steady], pouches("2026-12-03", 1));
    expect(history.slice(0, 2)).toEqual([
      { day: "2026-12-03", used: 1, dailyLimit: 0, slip: true, over: 1 },
      { day: "2026-12-02", used: 0, dailyLimit: 1, slip: false, over: 0 },
    ]);
  });

  it("keeps the Daily Limit at 0 on a Day well after it reached 0", () => {
    const logs = pouches("2027-03-01", 2);
    const { history } = snapshotOn("2027-03-01", [steady], logs);
    expect(history.slice(0, 2)).toEqual([
      { day: "2027-03-01", used: 2, dailyLimit: 0, slip: true, over: 2 },
      { day: "2027-02-28", used: 0, dailyLimit: 0, slip: false, over: 0 },
    ]);
    expect(history.every((record) => record.dailyLimit >= 0)).toBe(true);
  });

  it("puts a Log just before the day-start time on the earlier Day", () => {
    const { history } = computeSnapshot({
      plans: [steady],
      logTimestamps: [new Date("2026-11-14T03:59:00+09:00"), new Date("2026-11-14T04:00:00+09:00")],
      dayStart: fourAm,
      timeZone: tokyo,
      now: noonOn("2026-11-14"),
    });
    expect(history.slice(0, 2).map(({ day, used }) => ({ day, used }))).toEqual([
      { day: "2026-11-14", used: 1 },
      { day: "2026-11-13", used: 1 },
    ]);
  });
});

describe("logsOnDay", () => {
  const at = (id: string, moment: string): Log => ({ id, timestamp: new Date(moment) });
  const logs = [
    at("late", "2026-11-14T01:30:00+09:00"),
    at("next-day", "2026-11-14T04:00:00+09:00"),
    at("noon", "2026-11-13T12:00:00+09:00"),
    at("early", "2026-11-13T04:00:00+09:00"),
    at("previous-day", "2026-11-13T03:59:00+09:00"),
  ];

  it("lists the Day's Logs from the day-start time up to the next one, earliest first", () => {
    const ids = logsOnDay(logs, "2026-11-13", { dayStart: fourAm, timeZone: tokyo }).map(
      (log) => log.id,
    );
    expect(ids).toEqual(["early", "noon", "late"]);
  });

  it("is empty for a Day with no Logs", () => {
    expect(logsOnDay(logs, "2026-11-20", { dayStart: fourAm, timeZone: tokyo })).toEqual([]);
  });
});
