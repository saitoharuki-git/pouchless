import { describe, expect, it } from "vitest";
import { exportBackup, parseBackup, type AppData } from "./index";

const now = new Date("2026-11-25T12:00:00+09:00");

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
};

/** The export of `data` as a plain object, to break in one place. */
const exported = () => JSON.parse(exportBackup(data)) as Record<string, unknown>;

const errorsFor = (file: unknown) => {
  const result = parseBackup(JSON.stringify(file), now);
  return result.ok ? [] : result.errors;
};

describe("Exporting and importing a backup", () => {
  it("round-trips Logs, the Plan history and settings unchanged", () => {
    expect(parseBackup(exportBackup(data), now)).toEqual({ ok: true, data });
  });
});

describe("Rejecting a backup", () => {
  it("rejects text that isn't JSON", () => {
    expect(parseBackup('{"format": "pouchless-backup", ', now)).toEqual({
      ok: false,
      errors: ["The file isn't valid JSON, so it may be damaged or not a backup."],
    });
  });

  it("rejects a format version this app doesn't know", () => {
    expect(errorsFor({ ...exported(), version: 2 })).toEqual([
      "This backup is format version 2, but this app reads only version 1. Update the app and try again.",
    ]);
  });

  it("rejects a JSON file that isn't a Pouchless backup", () => {
    expect(errorsFor({ hello: "world" })).toEqual(["This file isn't a Pouchless backup."]);
    expect(errorsFor([1, 2])).toEqual(["This file isn't a Pouchless backup."]);
  });

  it("rejects a backup missing its Logs, Plan history or settings, naming each", () => {
    const { logs: _logs, plans: _plans, settings: _settings, ...rest } = exported();

    expect(errorsFor(rest)).toEqual([
      "The backup has no list of Logs.",
      "The backup has no Plan history.",
      "The backup has no settings.",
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
      "Plan 1, adjustment 2 is neither a Repeat Step nor a Pace change.",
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
});
