import { describe, expect, it } from "vitest";
import { exportBackup, parseBackup, type AppData } from "./index";

const now = new Date("2026-11-25T12:00:00+09:00");
const tokyo = "Asia/Tokyo";

// Baseline 10 at Steady from 2026-11-01, with a Repeat Step and a Pace change,
// then a New Plan at Baseline 4, Fast, from 2026-11-20.
const data: AppData = {
  logs: [
    { id: "a", timestamp: new Date("2026-11-01T08:30:00+09:00") },
    { id: "b", timestamp: new Date("2026-11-21T01:15:42.123+09:00") },
    { id: "c", timestamp: now },
  ],
  plans: [
    {
      baseline: 10,
      initialPace: "steady",
      startDay: "2026-11-01",
      adjustments: [
        { kind: "repeatStep", day: "2026-11-08" },
        { kind: "changePace", pace: "gentle", day: "2026-11-10" },
      ],
    },
    { baseline: 4, initialPace: "fast", startDay: "2026-11-20", adjustments: [] },
  ],
  savedDayStart: { hours: 5, minutes: 30 },
  purchases: [
    { id: "p1", timestamp: new Date("2026-11-20T18:00:00+09:00"), price: 490 },
    { id: "p2", timestamp: now, price: 525 },
  ],
  savedCanPrice: 525,
};

/** The export of `data` as a plain object, to break in one place. */
const exported = () => JSON.parse(exportBackup(data)) as Record<string, unknown>;

const errorsFor = (file: unknown) => {
  const result = parseBackup(JSON.stringify(file), now, tokyo);
  return result.ok ? [] : result.errors;
};

describe("Exporting and importing a backup", () => {
  it("round-trips Logs, the Plan history, Purchases and settings unchanged", () => {
    expect(parseBackup(exportBackup(data), now, tokyo)).toEqual({ ok: true, data });
  });

  it("round-trips no Purchases and no saved Can Price", () => {
    const none: AppData = { ...data, purchases: [], savedCanPrice: undefined };

    expect(parseBackup(exportBackup(none), now, tokyo)).toEqual({ ok: true, data: none });
  });

  it("imports a version 1 backup, from before Purchases, as no Purchases and the default Can Price", () => {
    const { purchases: _purchases, settings, ...rest } = exported();
    const { canPrice: _canPrice, ...settingsWithoutCanPrice } = settings as Record<string, unknown>;
    const versionOne = { ...rest, version: 1, settings: settingsWithoutCanPrice };

    expect(parseBackup(JSON.stringify(versionOne), now, tokyo)).toEqual({
      ok: true,
      data: { ...data, purchases: [], savedCanPrice: undefined },
    });
  });
});

describe("Rejecting a backup", () => {
  it("rejects text that isn't JSON", () => {
    expect(parseBackup('{"format": "pouchless-backup", ', now, tokyo)).toEqual({
      ok: false,
      errors: ["The file isn't valid JSON, so it may be damaged or not a backup."],
    });
  });

  it("rejects a format version this app doesn't know", () => {
    expect(errorsFor({ ...exported(), version: 3 })).toEqual([
      "This backup is format version 3, but this app reads only versions 1 and 2. Update the app and try again.",
    ]);
  });

  it("rejects a JSON file that isn't a Pouchless backup", () => {
    expect(errorsFor({ hello: "world" })).toEqual(["This file isn't a Pouchless backup."]);
    expect(errorsFor([1, 2])).toEqual(["This file isn't a Pouchless backup."]);
  });

  it("rejects a backup missing its Logs, Plan history, Purchases or settings, naming each", () => {
    const {
      logs: _logs,
      plans: _plans,
      settings: _settings,
      purchases: _purchases,
      ...rest
    } = exported();

    expect(errorsFor(rest)).toEqual([
      "The backup has no list of Logs.",
      "The backup has no Plan history.",
      "The backup has no settings.",
      "The backup has no list of Purchases.",
    ]);
  });

  it("rejects a Purchase later than now, and accepts one exactly at now", () => {
    const file = exported();
    const purchases = file.purchases as Record<string, unknown>[];
    const oneSecondLater = new Date(now.getTime() + 1000).toISOString();

    expect(errorsFor(file)).toEqual([]);
    expect(
      errorsFor({
        ...file,
        purchases: [...purchases, { id: "p3", timestamp: oneSecondLater, price: 490 }],
      }),
    ).toEqual(["Purchase 3 is in the future."]);
  });

  it("rejects Purchases that share an id", () => {
    const file = exported();
    const purchases = file.purchases as Record<string, unknown>[];

    expect(errorsFor({ ...file, purchases: [...purchases, { ...purchases[0] }] })).toEqual([
      "Purchase 3 has the same id as Purchase 1.",
    ]);
  });

  it.each([0, -490, 4.9, "490", null])("rejects a Purchase with price %j", (price) => {
    const file = exported();
    const [first, ...later] = file.purchases as Record<string, unknown>[];

    expect(errorsFor({ ...file, purchases: [{ ...first, price }, ...later] })).toEqual([
      "Purchase 1 has no valid price (a whole number of euro cents, from 1 to 999999).",
    ]);
  });

  it("rejects a Purchase with no id or timestamp", () => {
    const file = exported();

    expect(errorsFor({ ...file, purchases: [{ price: 490 }, "a Can"] })).toEqual([
      "Purchase 1 has no id.",
      "Purchase 1 has no valid timestamp.",
      "Purchase 2 isn't a Purchase.",
    ]);
  });

  it.each([0, 4.9, "490"])("rejects a saved Can Price of %j", (canPrice) => {
    const file = exported();

    expect(errorsFor({ ...file, settings: { ...(file.settings as object), canPrice } })).toEqual([
      "The backup's Can Price isn't a valid price.",
    ]);
  });

  it("rejects a Log or Plan missing a field, naming which one", () => {
    const file = exported();
    const [firstLog, ...laterLogs] = file.logs as Record<string, unknown>[];
    const [firstPlan, laterPlan] = file.plans as Record<string, unknown>[];
    const { timestamp: _timestamp, ...logWithoutTimestamp } = firstLog!;
    const { baseline: _baseline, ...planWithoutBaseline } = laterPlan!;
    const { kind: _kind, ...adjustmentWithoutKind } = (
      firstPlan!.adjustments as Record<string, unknown>[]
    )[1]!;

    const errors = errorsFor({
      ...file,
      logs: [logWithoutTimestamp, ...laterLogs],
      plans: [
        {
          ...firstPlan,
          adjustments: [{ kind: "repeatStep", day: "2026-11-08" }, adjustmentWithoutKind],
        },
        planWithoutBaseline,
      ],
    });

    expect(errors).toEqual([
      "Log 1 has no valid timestamp.",
      "Plan 1, Adjustment 2 is neither a Repeat Step nor a Pace change.",
      "Plan 2 has no valid Baseline (a whole number from 1 to 999).",
    ]);
  });

  it("rejects an empty Plan history", () => {
    expect(errorsFor({ ...exported(), plans: [] })).toEqual(["The backup has no Plans."]);
  });

  it("rejects a Log later than now, and accepts one exactly at now", () => {
    const file = exported();
    const logs = file.logs as Record<string, unknown>[];
    const oneSecondLater = new Date(now.getTime() + 1000).toISOString();

    expect(errorsFor(file)).toEqual([]);
    expect(errorsFor({ ...file, logs: [...logs, { id: "d", timestamp: oneSecondLater }] })).toEqual(
      ["Log 4 is in the future."],
    );
  });

  it("rejects Logs that share an id", () => {
    const file = exported();
    const logs = file.logs as Record<string, unknown>[];

    expect(errorsFor({ ...file, logs: [...logs, { ...logs[0], id: "b" }] })).toEqual([
      "Log 4 has the same id as Log 2.",
    ]);
  });

  /** The export with Plan history `plans`, written as plain objects. */
  const withPlans = (plans: readonly Record<string, unknown>[]) => ({ ...exported(), plans });
  const plan = (startDay: string, adjustments: readonly Record<string, unknown>[] = []) => ({
    baseline: 5,
    initialPace: "steady",
    startDay,
    adjustments,
  });

  it("rejects Plans whose start Days are out of order, and accepts two on the same Day", () => {
    expect(errorsFor(withPlans([plan("2026-11-10"), plan("2026-11-09")]))).toEqual([
      "Plan 2 starts before Plan 1.",
    ]);
    expect(errorsFor(withPlans([plan("2026-11-10"), plan("2026-11-10")]))).toEqual([]);
  });

  it("rejects a Plan that starts after today, and accepts one that starts today", () => {
    // Settings put the day-start time at 5:30am, so at noon in Tokyo today is 2026-11-25.
    expect(errorsFor(withPlans([plan("2026-11-26")]))).toEqual(["Plan 1 starts in the future."]);
    expect(errorsFor(withPlans([plan("2026-11-25")]))).toEqual([]);
  });

  it("judges which Day is today by the backup's own day-start time", () => {
    // 3am in Tokyo on 2026-11-25 is still 2026-11-24 with a 5:30am day-start time.
    const earlyNow = new Date("2026-11-25T03:00:00+09:00");
    const file = { ...withPlans([plan("2026-11-25")]), logs: [], purchases: [] };
    const result = parseBackup(JSON.stringify(file), earlyNow, tokyo);
    expect(result.ok ? [] : result.errors).toEqual(["Plan 1 starts in the future."]);
  });

  it("rejects an Adjustment made before its Plan's start Day", () => {
    const early = plan("2026-11-10", [{ kind: "repeatStep", day: "2026-11-09" }]);
    expect(errorsFor(withPlans([early]))).toEqual([
      "Plan 1, Adjustment 1 is before the Plan's start Day.",
    ]);
  });

  it("rejects Adjustments out of order, and accepts two on the same Day", () => {
    const outOfOrder = plan("2026-11-10", [
      { kind: "repeatStep", day: "2026-11-12" },
      { kind: "changePace", pace: "fast", day: "2026-11-11" },
    ]);
    const sameDay = plan("2026-11-10", [
      { kind: "repeatStep", day: "2026-11-12" },
      { kind: "repeatStep", day: "2026-11-12" },
    ]);
    expect(errorsFor(withPlans([outOfOrder]))).toEqual([
      "Plan 1, Adjustment 2 is before Adjustment 1.",
    ]);
    expect(errorsFor(withPlans([sameDay]))).toEqual([]);
  });
});
