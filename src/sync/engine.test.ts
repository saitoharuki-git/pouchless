import { describe, expect, it } from "vitest";
import {
  deleteRecord,
  liveRecords,
  noSyncData,
  replaceWithBackup,
  type AppData,
  type DayStart,
  type Plan,
  type SyncData,
} from "../core";
import { createSyncEngine, type Remote, type SyncEngine } from "./engine";
import { InMemoryRemote, InMemoryReplica } from "./in-memory";

const at = (time: string) => new Date(`2026-11-20T${time}:00+09:00`);

const plan: Plan = { baseline: 5, initialPace: "steady", startDay: "2026-11-01", adjustments: [] };

/** A simulated device: its own local data and clock, syncing through `remote`. */
class Device {
  readonly replica = new InMemoryReplica();
  readonly engine: SyncEngine;
  now = at("06:00");

  constructor(remote: InMemoryRemote) {
    this.engine = createSyncEngine({ replica: this.replica, remote, now: () => this.now });
  }

  /** Makes a change at `time` on this device's clock. */
  private async write(time: string, change: (current: SyncData) => SyncData) {
    this.now = at(time);
    await this.replica.update(change);
  }

  logPouch(id: string, time: string) {
    return this.write(time, () => ({
      ...noSyncData,
      logs: [{ id, timestamp: at(time), updatedAt: at(time), deleted: false }],
    }));
  }

  deleteLog(id: string, time: string) {
    return this.write(time, (current) => ({
      ...noSyncData,
      logs: current.logs.filter((log) => log.id === id).map((log) => deleteRecord(log, at(time))),
    }));
  }

  setDayStart(dayStart: DayStart, time: string) {
    return this.write(time, () => ({
      ...noSyncData,
      dayStart: { value: dayStart, updatedAt: at(time) },
    }));
  }

  startPlans(plans: readonly [Plan, ...Plan[]], time: string) {
    return this.write(time, () => ({
      ...noSyncData,
      plans: { value: plans, updatedAt: at(time) },
    }));
  }

  importBackup(backup: AppData, time: string) {
    return this.write(time, (current) => replaceWithBackup(current, backup, at(time)));
  }

  async sync(time: string) {
    this.now = at(time);
    return this.engine.sync();
  }

  async logIds() {
    const { logs } = await this.replica.read();
    return liveRecords(logs)
      .map((log) => log.id)
      .toSorted();
  }

  async plans() {
    return (await this.replica.read()).plans?.value;
  }
}

function twoDevices() {
  const remote = new InMemoryRemote();
  return { remote, phone: new Device(remote), mac: new Device(remote) };
}

describe("Syncing two devices", () => {
  it("converges after both log Pouches offline", async () => {
    const { phone, mac } = twoDevices();
    await phone.logPouch("phone-1", "07:00");
    await mac.logPouch("mac-1", "07:30");
    await phone.logPouch("phone-2", "08:00");

    await phone.sync("09:00");
    await mac.sync("09:01");
    await phone.sync("09:02");

    expect(await phone.logIds()).toEqual(["mac-1", "phone-1", "phone-2"]);
    expect(await mac.logIds()).toEqual(["mac-1", "phone-1", "phone-2"]);
  });

  it("propagates a deleted Log", async () => {
    const { phone, mac } = twoDevices();
    await phone.logPouch("a", "07:00");
    await phone.logPouch("b", "07:10");
    await phone.sync("07:20");
    await mac.sync("07:30");

    await mac.deleteLog("a", "08:00");
    await mac.sync("08:10");
    await phone.sync("08:20");

    expect(await phone.logIds()).toEqual(["b"]);
  });

  it("propagates a delete made on a device whose clock is behind", async () => {
    const { phone, mac } = twoDevices();
    await phone.logPouch("a", "10:00");
    await phone.sync("10:05");
    await mac.sync("09:00");

    // The Mac's clock reads earlier than when the phone logged the Pouch.
    await mac.deleteLog("a", "09:10");
    await mac.sync("09:15");
    await phone.sync("10:20");

    expect(await phone.logIds()).toEqual([]);
    expect(await mac.logIds()).toEqual([]);
  });

  it("replaces the Plan history on the other device after a New Plan", async () => {
    const { phone, mac } = twoDevices();
    await phone.startPlans([plan], "07:00");
    await phone.sync("07:10");
    await mac.sync("07:20");

    const newPlan: Plan = { ...plan, baseline: 3, startDay: "2026-11-20" };
    await mac.startPlans([plan, newPlan], "08:00");
    await mac.sync("08:10");
    await phone.sync("08:20");

    expect(await phone.plans()).toEqual([plan, newPlan]);
  });

  it("keeps a change whose push failed and pushes it on the next sync", async () => {
    const { remote, phone, mac } = twoDevices();
    await phone.logPouch("a", "07:00");

    remote.failNextPush();
    const failed = await phone.sync("07:10");
    await mac.sync("07:20");
    expect(failed.ok).toBe(false);
    expect(await mac.logIds()).toEqual([]);

    await phone.sync("08:00");
    await mac.sync("08:10");

    expect(await phone.logIds()).toEqual(["a"]);
    expect(await mac.logIds()).toEqual(["a"]);
  });

  it("propagates an imported backup, replacing the other device's data", async () => {
    const { phone, mac } = twoDevices();
    await phone.startPlans([plan], "07:00");
    await phone.logPouch("old", "07:00");
    await phone.sync("07:10");
    await mac.sync("07:20");

    const backupPlan: Plan = { ...plan, baseline: 8 };
    await phone.importBackup(
      {
        logs: [{ id: "from-backup", timestamp: at("06:00") }],
        plans: [backupPlan],
        savedDayStart: undefined,
        purchases: [],
        savedCanPrice: undefined,
      },
      "08:00",
    );
    await phone.sync("08:10");
    await mac.sync("08:20");

    expect(await mac.logIds()).toEqual(["from-backup"]);
    expect(await mac.plans()).toEqual([backupPlan]);
  });

  it("reports whether a sync changed the local data", async () => {
    const { phone, mac } = twoDevices();
    await phone.logPouch("a", "07:00");

    expect(await phone.sync("07:10")).toEqual({ ok: true, changedLocally: false });
    expect(await mac.sync("07:20")).toEqual({ ok: true, changedLocally: true });
    expect(await mac.sync("07:30")).toEqual({ ok: true, changedLocally: false });
  });
});

/** Wraps a Remote so a test can run another device's sync between a pull and the push after it. */
class RacingRemote implements Remote {
  beforeNextPush: (() => Promise<unknown>) | null = null;

  constructor(private readonly inner: Remote) {}

  pull(cursor: string | null) {
    return this.inner.pull(cursor);
  }

  async push(changes: SyncData) {
    const race = this.beforeNextPush;
    this.beforeNextPush = null;
    await race?.();
    return this.inner.push(changes);
  }
}

describe("Racing pushes", () => {
  it("keeps the newer change when an older one is pushed after it", async () => {
    const remote = new InMemoryRemote();
    const racing = new RacingRemote(remote);
    const replica = new InMemoryReplica();
    let now = at("07:20");
    const phone = createSyncEngine({ replica, remote: racing, now: () => now });
    const mac = new Device(remote);
    await replica.update(() => ({
      ...noSyncData,
      dayStart: { value: { hours: 5, minutes: 0 }, updatedAt: at("07:20") },
    }));
    await mac.setDayStart({ hours: 6, minutes: 0 }, "07:25");

    // The phone pulls, the Mac pushes its newer change, then the phone pushes.
    racing.beforeNextPush = () => mac.sync("07:26");
    await phone.sync();
    now = at("07:30");
    await phone.sync();
    await mac.sync("07:31");

    expect((await replica.read()).dayStart?.value).toEqual({ hours: 6, minutes: 0 });
    expect((await mac.replica.read()).dayStart?.value).toEqual({ hours: 6, minutes: 0 });
  });
});

/** Wraps a Remote so a test can hold each pull until it lets it go. */
class HeldRemote implements Remote {
  pulls = 0;
  running = 0;
  mostAtOnce = 0;
  private release: (() => void) | null = null;
  private pullStarted: (() => void) | null = null;

  constructor(private readonly inner: Remote) {}

  /** Resolves once a pull is waiting to be let go. */
  waitForPull() {
    return new Promise<void>((resolve) => (this.pullStarted = resolve));
  }

  letGo() {
    this.release?.();
  }

  push(changes: SyncData) {
    return this.inner.push(changes);
  }

  async pull(cursor: string | null) {
    this.pulls += 1;
    this.running += 1;
    this.mostAtOnce = Math.max(this.mostAtOnce, this.running);
    await new Promise<void>((resolve) => {
      this.release = resolve;
      this.pullStarted?.();
    });
    try {
      return await this.inner.pull(cursor);
    } finally {
      this.running -= 1;
    }
  }
}

describe("Overlapping syncs", () => {
  it("runs sync calls made during a sync as one follow-up, which pushes changes made meanwhile", async () => {
    const remote = new InMemoryRemote();
    const held = new HeldRemote(remote);
    const replica = new InMemoryReplica();
    let now = at("07:10");
    const engine = createSyncEngine({ replica, remote: held, now: () => now });
    const mac = new Device(remote);
    await replica.update(() => ({
      ...noSyncData,
      logs: [{ id: "a", timestamp: at("07:00"), updatedAt: at("07:00"), deleted: false }],
    }));

    const firstPulling = held.waitForPull();
    const first = engine.sync();
    await firstPulling;
    const second = engine.sync();
    const third = engine.sync();
    now = at("07:15");
    await replica.update(() => ({
      ...noSyncData,
      logs: [{ id: "b", timestamp: at("07:15"), updatedAt: at("07:15"), deleted: false }],
    }));

    const followUpPulling = held.waitForPull();
    held.letGo();
    await followUpPulling;
    held.letGo();
    const results = await Promise.all([first, second, third]);

    expect(results.map((result) => result.ok)).toEqual([true, true, true]);
    expect(held.pulls).toBe(2);
    expect(held.mostAtOnce).toBe(1);
    await mac.sync("07:30");
    expect(await mac.logIds()).toEqual(["a", "b"]);
  });
});
