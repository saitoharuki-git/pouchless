import { useEffect, useState } from "react";
import { computeSnapshot, type DayStart, type Log } from "../core";
import type { Storage } from "../storage/storage";

// Fixed for now; becomes a setting later.
const DAY_START: DayStart = { hours: 4, minutes: 0 };

export function App({ storage }: { storage: Storage }) {
  const [logs, setLogs] = useState<Log[] | null>(null);

  useEffect(() => {
    void storage.listLogs().then(setLogs);
  }, [storage]);

  if (logs === null) return null;

  const snapshot = computeSnapshot({
    logTimestamps: logs.map((log) => log.timestamp),
    dayStart: DAY_START,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    now: new Date(),
  });

  async function logPouch() {
    const log: Log = { id: crypto.randomUUID(), timestamp: new Date() };
    await storage.addLog(log);
    setLogs((current) => [...(current ?? []), log]);
  }

  return (
    <main className="today">
      <p className="used">
        <span className="count">{snapshot.usedToday}</span> used today
      </p>
      <button className="log-pouch" onClick={() => void logPouch()}>
        +1
      </button>
    </main>
  );
}
