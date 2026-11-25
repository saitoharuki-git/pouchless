import { useEffect, useMemo, useState } from "react";
import {
  adjustCurrentPlan,
  dayStartSetting,
  nextDayStart,
  startPlan,
  type AdjustmentProposal,
  type Clock,
  type DayStart,
  type Log,
  type Plan,
  type SnapshotInput,
  type PlanChoice,
} from "../core";
import type { AppStore } from "../storage/storage";
import { PlanScreen } from "./PlanScreen";
import { SettingsScreen } from "./SettingsScreen";
import { Setup } from "./Setup";
import { Today } from "./Today";

type Loaded = { logs: Log[]; plans: Plan[]; savedDayStart: DayStart | undefined };

type Screen = "today" | "plan" | "settings";

export function App({ store }: { store: AppStore }) {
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

  useEffect(() => {
    void Promise.all([store.listLogs(), store.listPlans(), store.getDayStart()]).then(
      ([logs, plans, savedDayStart]) => setData({ logs, plans, savedDayStart }),
    );
  }, [store]);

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
    return <Setup clock={clock} onStart={finishSetup} />;
  }

  async function logPouch() {
    const log: Log = { id: crypto.randomUUID(), timestamp: new Date() };
    await store.addLog(log);
    setData((current) => current && { ...current, logs: [...current.logs, log] });
    setNow(log.timestamp);
  }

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

  async function changeDayStart(next: DayStart) {
    await store.setDayStart(next);
    setData((current) => current && { ...current, savedDayStart: next });
    setNow(new Date());
  }

  function openScreen(next: Screen) {
    setNow(new Date());
    setScreen(next);
  }

  if (screen === "plan") {
    return <PlanScreen input={input} onAdjust={adjust} onBack={() => openScreen("today")} />;
  }
  if (screen === "settings") {
    return (
      <SettingsScreen
        dayStart={dayStart}
        onChangeDayStart={changeDayStart}
        onBack={() => openScreen("today")}
      />
    );
  }
  return (
    <Today
      input={input}
      onLogPouch={logPouch}
      onOpenPlan={() => openScreen("plan")}
      onOpenSettings={() => openScreen("settings")}
    />
  );
}
