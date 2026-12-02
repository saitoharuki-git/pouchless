import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  adjustCurrentPlan,
  backdatedLogTime,
  buyCan,
  canPriceSetting,
  computeSnapshot,
  computeSpending,
  dayStartSetting,
  exportBackup,
  nextDayStart,
  parseBackup,
  startNewPlan,
  startPlan,
  type AdjustmentProposal,
  type AppData,
  type Clock,
  type Day,
  type DayStart,
  type Log,
  type Plan,
  type Purchase,
  type SnapshotInput,
  type PlanChoice,
  type TimeOfDay,
} from "../core";
import type { AppStore } from "../storage/storage";
import type { SyncService, SyncStatus } from "../sync/service";
import { DayDetail } from "./DayDetail";
import { History } from "./History";
import { PlanScreen } from "./PlanScreen";
import { Purchases } from "./Purchases";
import { SettingsScreen } from "./SettingsScreen";
import { Setup } from "./Setup";
import { SyncSection } from "./SyncSection";
import { Today } from "./Today";

type Loaded = {
  logs: Log[];
  plans: Plan[];
  savedDayStart: DayStart | undefined;
  purchases: Purchase[];
  savedCanPrice: number | undefined;
};

type Screen = "today" | "plan" | "history" | "settings" | "purchases" | { day: Day };

export function App({ store, sync }: { store: AppStore; sync: SyncService | null }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [screen, setScreen] = useState<Screen>("today");
  // App is the only place that reads the clock: into state here, in its own async
  // handlers (e.g. logPouch), and in the foreground and rollover effects below.
  // Screens get `now` as a prop. oxlint's react(purity)
  // rule rejects `new Date()` in a handler that a screen declares and passes straight
  // to an event prop.
  const [now, setNow] = useState(() => new Date());
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dayStart = dayStartSetting(data?.savedDayStart);
  // One Clock per render, for every screen and the rollover timer.
  const clock: Clock = useMemo(() => ({ now, dayStart, timeZone }), [now, dayStart, timeZone]);

  const load = useCallback(
    () =>
      Promise.all([
        store.listLogs(),
        store.listPlans(),
        store.getDayStart(),
        store.listPurchases(),
        store.getCanPrice(),
      ]).then(([logs, plans, savedDayStart, purchases, savedCanPrice]) =>
        setData({ logs, plans, savedDayStart, purchases, savedCanPrice }),
      ),
    [store],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Sync in the background, and show what another device changed.
  useEffect(() => sync?.start(load), [sync, load]);
  const syncStatus = useSyncStatus(sync);
  const syncSection = sync && <SyncSection sync={sync} status={syncStatus} />;

  // Refresh `now` when the app comes back to the foreground, so no screen shows
  // a stale Day or count. `pageshow` covers a restore from the back-forward
  // cache, which may not fire `visibilitychange`.
  useEffect(() => {
    function refreshIfVisible() {
      if (document.visibilityState === "visible") setNow(new Date());
    }
    document.addEventListener("visibilitychange", refreshIfVisible);
    window.addEventListener("pageshow", refreshIfVisible);
    return () => {
      document.removeEventListener("visibilitychange", refreshIfVisible);
      window.removeEventListener("pageshow", refreshIfVisible);
    };
  }, []);

  // Roll every screen over to the new Day at the day-start time, even if the
  // app is left open. A timer that fires early only reschedules itself, and a
  // new day-start time reschedules it.
  useEffect(() => {
    const rollover = nextDayStart(clock);
    const timer = setTimeout(() => setNow(new Date()), rollover.getTime() - Date.now());
    return () => clearTimeout(timer);
  }, [clock]);

  if (data === null) return null;

  const [firstPlan, ...laterPlans] = data.plans;
  if (firstPlan === undefined) {
    async function finishSetup(choice: PlanChoice) {
      const finishedAt = new Date();
      const plan = startPlan(choice, { ...clock, now: finishedAt });
      await store.addPlan(plan);
      setData((current) => current && { ...current, plans: [plan] });
      setNow(finishedAt);
    }
    return <Setup clock={clock} onStart={finishSetup} syncSection={syncSection} />;
  }

  async function logPouch() {
    const log: Log = { id: crypto.randomUUID(), timestamp: new Date() };
    await store.addLog(log);
    setData((current) => current && { ...current, logs: [...current.logs, log] });
    setNow(log.timestamp);
  }

  const { logs, savedDayStart, purchases, savedCanPrice } = data;
  const canPrice = canPriceSetting(savedCanPrice);
  const spending = computeSpending(purchases, clock);
  const input: SnapshotInput = {
    plans: [firstPlan, ...laterPlans],
    logTimestamps: data.logs.map((log) => log.timestamp),
    ...clock,
  };

  async function adjust(proposal: AdjustmentProposal) {
    // Make the adjustment at the same `now` the Plan screen previewed, so what
    // is saved is exactly what the user confirmed.
    const plans = adjustCurrentPlan(input.plans, proposal, input);
    if (plans === null) return;
    await store.replaceCurrentPlan(plans[plans.length - 1]!);
    setData((current) => current && { ...current, plans: [...plans] });
  }

  async function newPlan(choice: PlanChoice) {
    // Start it at the same `now` the Plan screen previewed, like `adjust`.
    const plans = startNewPlan(input.plans, choice, input);
    await store.addPlan(plans[plans.length - 1]!);
    setData((current) => current && { ...current, plans: [...plans] });
  }

  /** Adds a forgotten Pouch; false when the time is in the future. */
  async function addLogAt(day: Day, time: TimeOfDay): Promise<boolean> {
    const addedAt = new Date();
    const timestamp = backdatedLogTime(day, time, { ...clock, now: addedAt });
    if (timestamp === null) return false;
    const log: Log = { id: crypto.randomUUID(), timestamp };
    await store.addLog(log);
    setData((current) => current && { ...current, logs: [...current.logs, log] });
    setNow(addedAt);
    return true;
  }

  async function deleteLog(id: string) {
    await store.deleteLog(id);
    setData(
      (current) => current && { ...current, logs: current.logs.filter((log) => log.id !== id) },
    );
    setNow(new Date());
  }

  async function buy() {
    const purchase = buyCan(crypto.randomUUID(), canPrice, { now: new Date() });
    await store.addPurchase(purchase);
    setData((current) => current && { ...current, purchases: [...current.purchases, purchase] });
    setNow(purchase.timestamp);
  }

  async function deletePurchase(id: string) {
    await store.deletePurchase(id);
    setData(
      (current) =>
        current && {
          ...current,
          purchases: current.purchases.filter((purchase) => purchase.id !== id),
        },
    );
    setNow(new Date());
  }

  async function changeCanPrice(next: number) {
    await store.setCanPrice(next);
    setData((current) => current && { ...current, savedCanPrice: next });
  }

  async function changeDayStart(next: DayStart) {
    await store.setDayStart(next);
    setData((current) => current && { ...current, savedDayStart: next });
    setNow(new Date());
  }

  function exportFile() {
    const exportedAt = new Date();
    const text = exportBackup({
      logs,
      plans: input.plans,
      savedDayStart,
      purchases,
      savedCanPrice,
    });
    const { today } = computeSnapshot({ ...input, now: exportedAt });
    return { fileName: `pouchless-backup-${today}.json`, text };
  }

  async function importBackup(imported: AppData) {
    // Pull first, so the replacement also deletes records this device has
    // only just heard of from the others.
    await sync?.syncNow();
    await store.replaceAll(imported);
    setData({
      logs: [...imported.logs],
      plans: [...imported.plans],
      savedDayStart: imported.savedDayStart,
      purchases: [...imported.purchases],
      savedCanPrice: imported.savedCanPrice,
    });
    openScreen("today");
  }

  function openScreen(next: Screen) {
    setNow(new Date());
    setScreen(next);
  }

  if (screen === "history") {
    return (
      <History
        input={input}
        onOpenDay={(day) => openScreen({ day })}
        onBack={() => openScreen("today")}
      />
    );
  }
  if (typeof screen === "object") {
    return (
      <DayDetail
        day={screen.day}
        input={input}
        logs={data.logs}
        onAddLog={addLogAt}
        onDeleteLog={deleteLog}
        onBack={() => openScreen("history")}
      />
    );
  }
  if (screen === "plan") {
    return (
      <PlanScreen
        input={input}
        onAdjust={adjust}
        onStartNewPlan={newPlan}
        onBack={() => openScreen("today")}
      />
    );
  }
  if (screen === "purchases") {
    return (
      <Purchases
        spending={spending}
        onDeletePurchase={deletePurchase}
        onBack={() => openScreen("today")}
      />
    );
  }
  if (screen === "settings") {
    return (
      <SettingsScreen
        dayStart={dayStart}
        onChangeDayStart={changeDayStart}
        canPrice={canPrice}
        onChangeCanPrice={changeCanPrice}
        onExport={exportFile}
        onReadBackup={(text) => parseBackup(text, new Date(), timeZone)}
        onImport={importBackup}
        syncSection={syncSection}
        onBack={() => openScreen("today")}
      />
    );
  }
  return (
    <Today
      input={input}
      spending={spending}
      onLogPouch={logPouch}
      onBuyCan={buy}
      onOpenPurchases={() => openScreen("purchases")}
      onOpenPlan={() => openScreen("plan")}
      onOpenHistory={() => openScreen("history")}
      onOpenSettings={() => openScreen("settings")}
    />
  );
}

const signedOut: SyncStatus = { kind: "signedOut" };
const noChanges = () => () => {};

/** The sync status, kept current; signed out when sync is off. */
function useSyncStatus(sync: SyncService | null): SyncStatus {
  return useSyncExternalStore(sync?.subscribe ?? noChanges, sync?.getStatus ?? (() => signedOut));
}
