import { useState, type FormEvent } from "react";
import {
  computeSnapshot,
  logsOnDay,
  type Day,
  type Log,
  type SnapshotInput,
  type TimeOfDay,
} from "../core";
import { formatDay } from "./format";

type Props = {
  day: Day;
  input: SnapshotInput;
  logs: readonly Log[];
  /** Resolves to false when the time is in the future, so nothing was added. */
  onAddLog: (day: Day, time: TimeOfDay) => Promise<boolean>;
  onDeleteLog: (id: string) => Promise<void>;
  onBack: () => void;
};

export function DayDetail({ day, input, logs, onAddLog, onDeleteLog, onBack }: Props) {
  const [time, setTime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const snapshot = computeSnapshot(input);
  const record = snapshot.history.find((entry) => entry.day === day);
  const dayLogs = logsOnDay(logs, day, input);

  async function addLog(event: FormEvent) {
    event.preventDefault();
    const [hours, minutes] = time.split(":").map(Number);
    if (hours === undefined || minutes === undefined || Number.isNaN(hours + minutes)) {
      setError("Choose a time.");
      return;
    }
    if (await onAddLog(day, { hours, minutes })) {
      setTime("");
      setError(null);
    } else {
      setError("That time is in the future. A Pouch can only be added at an earlier time.");
    }
  }

  async function deleteLog(id: string) {
    await onDeleteLog(id);
    setDeleting(null);
  }

  return (
    <main className="screen">
      <button className="back" onClick={onBack}>
        ‹ History
      </button>
      <h1>{day === snapshot.today ? "Today" : formatDay(day)}</h1>
      {record !== undefined && (
        <p className={record.slip ? "day-summary slip" : "day-summary"}>
          {record.used} of {record.dailyLimit} Pouches
          {record.slip && ` (Slip: ${record.used - record.dailyLimit} over the Daily Limit)`}
        </p>
      )}

      <h2>Logs</h2>
      {dayLogs.length === 0 ? (
        <p className="note">No Pouches logged this Day.</p>
      ) : (
        <ul className="logs">
          {dayLogs.map((log) => (
            <li key={log.id}>
              <span>
                {log.timestamp.toLocaleTimeString(undefined, {
                  timeZone: input.timeZone,
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
              {deleting === log.id ? (
                <span className="log-actions">
                  <button onClick={() => setDeleting(null)}>Keep</button>
                  <button className="danger" onClick={() => void deleteLog(log.id)}>
                    Delete Log
                  </button>
                </span>
              ) : (
                <button onClick={() => setDeleting(log.id)}>Delete</button>
              )}
            </li>
          ))}
        </ul>
      )}

      <form className="add-log" onSubmit={(event) => void addLog(event)}>
        <h2>Add a forgotten Pouch</h2>
        <label className="field">
          Time
          <input
            type="time"
            required
            value={time}
            onChange={(event) => setTime(event.target.value)}
          />
        </label>
        {error !== null && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="start" type="submit">
          Add Pouch
        </button>
      </form>
    </main>
  );
}
