import { describe, expect, it } from "vitest";
import {
  type Plan,
  computeSnapshot,
  computeSpending,
  liveRecords,
  mergeRemote,
  noSyncData,
  planHistoryChangedAt,
  lastChangedBeforeSync,
  replaceWithBackup,
  type AppData,
  type SyncData,
  type SyncedLog,
} from "./index";

const at = (time: string) => new Date(`2026-11-20T${time}:00+09:00`);

const log = (id: string, updatedAt: string, deleted = false): SyncedLog => ({
  id,
  timestamp: at("08:00"),
  updatedAt: at(updatedAt),
  deleted,
});

const data = (part: Partial<SyncData>): SyncData => ({ ...noSyncData, ...part });

describe("Merging remote changes into local data", () => {
  it("takes a remote record newer than the local one", () => {
    const remote = log("a", "10:00", true);

    const merged = mergeRemote(data({ logs: [log("a", "09:00")] }), data({ logs: [remote] }));

    expect(merged.logs).toEqual([remote]);
  });

  it("keeps a local record newer than the remote one", () => {
    const merged = mergeRemote(
      data({ logs: [log("a", "10:00", true)] }),
      data({ logs: [log("a", "09:00")] }),
    );

    expect(merged.logs).toEqual([]);
  });

  it("lets a deleted record win a tie, whichever side it is on", () => {
    const remoteDeleted = log("a", "09:00", true);

    expect(
      mergeRemote(data({ logs: [log("a", "09:00")] }), data({ logs: [remoteDeleted] })).logs,
    ).toEqual([remoteDeleted]);
    expect(
      mergeRemote(data({ logs: [log("a", "09:00", true)] }), data({ logs: [log("a", "09:00")] }))
        .logs,
    ).toEqual([]);
  });

  it("lets the remote record win a tie when both or neither are deleted", () => {
    const remote = { ...log("a", "09:00"), timestamp: at("07:00") };

    expect(mergeRemote(data({ logs: [log("a", "09:00")] }), data({ logs: [remote] })).logs).toEqual(
      [remote],
    );
  });

  it("keeps records present on only one side", () => {
    const remoteOnly = log("r", "09:00");

    const merged = mergeRemote(data({ logs: [log("l", "09:00")] }), data({ logs: [remoteOnly] }));

    // The local-only record is left as it is; the remote-only one is added.
    expect(merged.logs).toEqual([remoteOnly]);
  });

  it("merges Purchases by the same rule", () => {
    const purchase = { id: "p", timestamp: at("08:00"), price: 490, deleted: false };
    const remote = { ...purchase, updatedAt: at("10:00"), deleted: true };

    const merged = mergeRemote(
      data({ purchases: [{ ...purchase, updatedAt: at("09:00") }] }),
      data({ purchases: [remote] }),
    );

    expect(merged.purchases).toEqual([remote]);
  });

  it("takes the Plan history and each setting as whole values, the newer one winning", () => {
    const plan: Plan = {
      baseline: 5,
      initialPace: "fast",
      startDay: "2026-11-20",
      adjustments: [],
    };
    const local = data({
      plans: { value: [plan], updatedAt: at("09:00") },
      dayStart: { value: { hours: 5, minutes: 0 }, updatedAt: at("11:00") },
      canPrice: { value: 500, updatedAt: at("09:00") },
    } as const);
    const remote = data({
      plans: { value: [plan, { ...plan, baseline: 3 }], updatedAt: at("10:00") },
      dayStart: { value: { hours: 3, minutes: 0 }, updatedAt: at("10:00") },
      canPrice: { value: null, updatedAt: at("09:00") },
    } as const);

    const merged = mergeRemote(local, remote);

    expect(merged.plans).toEqual(remote.plans);
    expect(merged.dayStart).toBeUndefined();
    // A tie goes to the remote value.
    expect(merged.canPrice).toEqual(remote.canPrice);
  });

  it("takes a remote value the local side has never saved", () => {
    const remote = data({ canPrice: { value: 525, updatedAt: at("09:00") } });

    expect(mergeRemote(data({}), remote).canPrice).toEqual(remote.canPrice);
  });
});

describe("Deleted records", () => {
  const clock = {
    now: at("12:00"),
    dayStart: { hours: 4, minutes: 0 },
    timeZone: "Asia/Tokyo",
  };

  it("never reach the snapshot", () => {
    const logs = [log("a", "08:00"), log("b", "09:00", true), log("c", "10:00")];

    const snapshot = computeSnapshot({
      plans: [{ baseline: 5, initialPace: "steady", startDay: "2026-11-20", adjustments: [] }],
      logTimestamps: liveRecords(logs).map((live) => live.timestamp),
      ...clock,
    });

    expect(snapshot.usedToday).toBe(2);
  });

  it("are left out of spending", () => {
    const purchase = { timestamp: at("08:00"), price: 490, updatedAt: at("08:00") };
    const purchases = [
      { ...purchase, id: "p", deleted: false },
      { ...purchase, id: "q", deleted: true },
    ];

    expect(computeSpending(liveRecords(purchases), clock).total).toBe(490);
  });
});

describe("Importing a backup", () => {
  const plan = {
    baseline: 4,
    initialPace: "gentle",
    startDay: "2026-11-01",
    adjustments: [],
  } as const;
  const imported: AppData = {
    logs: [
      { id: "kept", timestamp: at("07:00") },
      { id: "new", timestamp: at("07:30") },
    ],
    plans: [plan],
    savedDayStart: undefined,
    purchases: [{ id: "p", timestamp: at("07:00"), price: 500 }],
    savedCanPrice: 500,
  };
  const now = at("12:00");

  it("marks every existing record deleted and writes the imported ones, all at `now`", () => {
    const current = data({
      logs: [log("gone", "08:00"), log("kept", "08:00"), log("old tombstone", "08:00", true)],
      purchases: [
        { id: "q", timestamp: at("08:00"), price: 490, updatedAt: at("08:00"), deleted: false },
      ],
    });

    const written = replaceWithBackup(current, imported, now);

    expect(written.logs).toEqual([
      { ...log("gone", "12:00", true) },
      { id: "kept", timestamp: at("07:00"), updatedAt: now, deleted: false },
      { id: "new", timestamp: at("07:30"), updatedAt: now, deleted: false },
    ]);
    expect(written.purchases).toEqual([
      { id: "q", timestamp: at("08:00"), price: 490, updatedAt: now, deleted: true },
      { id: "p", timestamp: at("07:00"), price: 500, updatedAt: now, deleted: false },
    ]);
  });

  it("replaces the Plan history and every setting, an unsaved one cleared to its default", () => {
    const current = data({
      plans: { value: [{ ...plan, baseline: 9 }], updatedAt: at("08:00") },
      dayStart: { value: { hours: 6, minutes: 0 }, updatedAt: at("08:00") },
    });

    const written = replaceWithBackup(current, imported, now);

    expect(written.plans).toEqual({ value: [plan], updatedAt: now });
    expect(written.dayStart).toEqual({ value: null, updatedAt: now });
    expect(written.canPrice).toEqual({ value: 500, updatedAt: now });
  });
});

describe("Dating a Plan history saved before sync", () => {
  const rule = { dayStart: { hours: 4, minutes: 0 }, timeZone: "Asia/Tokyo" };
  const plan: Plan = {
    baseline: 5,
    initialPace: "steady",
    startDay: "2026-10-01",
    adjustments: [],
  };

  it("dates it at the start of the Day of its latest Plan start or Adjustment", () => {
    const history = [
      plan,
      {
        ...plan,
        startDay: "2026-11-01",
        adjustments: [
          { kind: "repeatStep", day: "2026-11-15" },
          { kind: "changePace", pace: "fast", day: "2026-11-10" },
        ],
      },
    ] as const;

    expect(planHistoryChangedAt(history, rule)).toEqual(new Date("2026-11-15T04:00:00+09:00"));
  });

  it("lets an active Plan win over an older one, whichever device upgraded later", () => {
    const active: Plan = { ...plan, startDay: "2026-11-15" };
    // The phone upgraded first; the Mac, with its stale Plan, a week later.
    const phone = data({
      plans: { value: [active], updatedAt: planHistoryChangedAt([active], rule) },
    });
    const mac = data({ plans: { value: [plan], updatedAt: planHistoryChangedAt([plan], rule) } });

    expect(mergeRemote(mac, phone).plans?.value).toEqual([active]);
    expect(mergeRemote(phone, mac).plans).toBeUndefined();
  });
});

describe("Dating settings saved before sync", () => {
  const rule = { dayStart: { hours: 4, minutes: 0 }, timeZone: "Asia/Tokyo" };
  const plans = [
    { baseline: 5, initialPace: "steady", startDay: "2026-11-01", adjustments: [] },
  ] as const;

  it("dates them at the device's latest Log, Purchase or Plan change", () => {
    expect(
      lastChangedBeforeSync(
        {
          logs: [{ timestamp: at("08:00") }],
          purchases: [{ timestamp: at("09:30") }],
          plans,
        },
        rule,
      ),
    ).toEqual(at("09:30"));
    expect(lastChangedBeforeSync({ logs: [], purchases: [], plans }, rule)).toEqual(
      new Date("2026-11-01T04:00:00+09:00"),
    );
  });

  it("dates them at the earliest moment when the device has nothing else", () => {
    expect(lastChangedBeforeSync({ logs: [], purchases: [], plans: undefined }, rule)).toEqual(
      new Date(0),
    );
  });
});
