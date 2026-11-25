import { computeSnapshot, type Day, type SnapshotInput } from "../core";
import { formatDay } from "./format";

type Props = {
  input: SnapshotInput;
  onOpenDay: (day: Day) => void;
  onBack: () => void;
};

export function History({ input, onOpenDay, onBack }: Props) {
  const { today, history } = computeSnapshot(input);

  return (
    <main className="screen">
      <button className="back" onClick={onBack}>
        ‹ Today
      </button>
      <h1>History</h1>
      <ul className="history">
        {history.map((record) => (
          <li key={record.day}>
            <button
              className={record.slip ? "history-day slip" : "history-day"}
              onClick={() => onOpenDay(record.day)}
            >
              <span>{record.day === today ? "Today" : formatDay(record.day)}</span>
              <span className="history-used">
                {record.used} / {record.dailyLimit}
                {record.slip && <span className="slip-label">Slip</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
