import { describe, expect, it } from "vitest";
import type { Plan, SyncData } from "../core";
import { fromRows, toRows } from "./rows";

const plan: Plan = {
  baseline: 5,
  initialPace: "steady",
  startDay: "2026-11-01",
  adjustments: [{ kind: "repeatStep", day: "2026-11-08" }],
};

const data: SyncData = {
  logs: [
    {
      id: "log-1",
      timestamp: new Date("2026-11-20T06:00:00.123Z"),
      updatedAt: new Date("2026-11-20T06:05:00.456Z"),
      deleted: true,
    },
  ],
  purchases: [
    {
      id: "can-1",
      timestamp: new Date("2026-11-20T07:00:00Z"),
      price: 490,
      updatedAt: new Date("2026-11-20T07:00:00Z"),
      deleted: false,
    },
  ],
  plans: { value: [plan], updatedAt: new Date("2026-11-01T05:00:00Z") },
  dayStart: { value: null, updatedAt: new Date("2026-11-02T05:00:00Z") },
  canPrice: { value: 520, updatedAt: new Date("2026-11-03T05:00:00Z") },
};

describe("Server rows", () => {
  it("turn back into the same records and values", () => {
    const rows = toRows(data);
    const asStored = JSON.parse(JSON.stringify(rows)) as typeof rows;

    expect(fromRows(asStored)).toEqual(data);
  });

  it("never send a null value, since the server column can't hold one", () => {
    const { values } = toRows(data);

    expect(values.find((row) => row.key === "dayStart")?.value).toEqual({ value: null });
  });

  it("read timestamps the server writes with microseconds", () => {
    const { logs } = fromRows({
      logs: [
        {
          id: "log-1",
          timestamp: "2026-11-20T06:00:00.123456+00:00",
          updated_at: "2026-11-20T15:05:00.456789+09:00",
          deleted: false,
        },
      ],
      purchases: [],
      values: [],
    });

    expect(logs[0]?.timestamp).toEqual(new Date("2026-11-20T06:00:00.123Z"));
    expect(logs[0]?.updatedAt).toEqual(new Date("2026-11-20T06:05:00.456Z"));
  });
});
