import { useEffect, useState } from "react";
import { dayOf, type DayStart, type Log, type Pace, type Plan } from "../core";
import type { AppStore } from "../storage/storage";
import { Setup } from "./Setup";
import { Today } from "./Today";

// Fixed for now; becomes a setting later.
const DAY_START: DayStart = { hours: 4, minutes: 0 };

type Loaded = { logs: Log[]; plans: Plan[] };

export function App({ store }: { store: AppStore }) {
  const [data, setData] = useState<Loaded | null>(null);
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
    async function startPlan({ baseline, pace }: { baseline: number; pace: Pace }) {
      // The Plan starts on the Day setup is finished.
      const finishedAt = new Date();
      const plan: Plan = { baseline, pace, startDay: dayOf(finishedAt, DAY_START, timeZone) };
      await store.addPlan(plan);
      setData((current) => current && { ...current, plans: [plan] });
      setNow(finishedAt);
    }
    return <Setup dayStart={DAY_START} timeZone={timeZone} now={now} onStart={startPlan} />;
  }

  async function logPouch() {
    const log: Log = { id: crypto.randomUUID(), timestamp: new Date() };
    await store.addLog(log);
    setData((current) => current && { ...current, logs: [...current.logs, log] });
    setNow(log.timestamp);
  }

  return (
    <Today
      input={{
        plans: [firstPlan, ...laterPlans],
        logTimestamps: data.logs.map((log) => log.timestamp),
        dayStart: DAY_START,
        timeZone,
        now,
      }}
      onLogPouch={logPouch}
    />
  );
}
