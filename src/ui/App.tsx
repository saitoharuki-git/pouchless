import { useEffect, useState } from "react";
import {
  adjustCurrentPlan,
  startPlan,
  type AdjustmentProposal,
  type DayStart,
  type Log,
  type Plan,
  type SnapshotInput,
  type PlanChoice,
} from "../core";
import type { AppStore } from "../storage/storage";
import { PlanScreen } from "./PlanScreen";
import { Setup } from "./Setup";
import { Today } from "./Today";

// Fixed for now; becomes a setting later.
const DAY_START: DayStart = { hours: 4, minutes: 0 };

type Loaded = { logs: Log[]; plans: Plan[] };

type Screen = "today" | "plan";

export function App({ store }: { store: AppStore }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [screen, setScreen] = useState<Screen>("today");
  // App is the only place that reads the clock: once into state here, and in its own
  // async handlers (e.g. logPouch). Screens get `now` as a prop. oxlint's react(purity)
  // rule rejects `new Date()` in a handler that a screen declares and passes straight
  // to an event prop.
  const [now, setNow] = useState(() => new Date());
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    void Promise.all([store.listLogs(), store.listPlans()]).then(([logs, plans]) =>
      setData({ logs, plans }),
    );
  }, [store]);

  if (data === null) return null;

  const [firstPlan, ...laterPlans] = data.plans;
  if (firstPlan === undefined) {
    async function finishSetup(choice: PlanChoice) {
      const finishedAt = new Date();
      const plan = startPlan(choice, { now: finishedAt, dayStart: DAY_START, timeZone });
      await store.addPlan(plan);
      setData((current) => current && { ...current, plans: [plan] });
      setNow(finishedAt);
    }
    return <Setup clock={{ now, dayStart: DAY_START, timeZone }} onStart={finishSetup} />;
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
    dayStart: DAY_START,
    timeZone,
    now,
  };

  async function adjust(proposal: AdjustmentProposal) {
    // Make the adjustment at the same `now` the Plan screen previewed, so what
    // is saved is exactly what the user confirmed.
    const plans = adjustCurrentPlan(input.plans, proposal, input);
    if (plans === null) return;
    await store.replaceCurrentPlan(plans[plans.length - 1]!);
    setData((current) => current && { ...current, plans: [...plans] });
  }

  function openScreen(next: Screen) {
    setNow(new Date());
    setScreen(next);
  }

  if (screen === "plan") {
    return <PlanScreen input={input} onAdjust={adjust} onBack={() => openScreen("today")} />;
  }
  return <Today input={input} onLogPouch={logPouch} onOpenPlan={() => openScreen("plan")} />;
}
