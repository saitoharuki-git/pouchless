import { computeSnapshot, type SnapshotInput } from "../core";
import { formatDay } from "./format";

export function Today({
  input,
  onLogPouch,
}: {
  input: SnapshotInput;
  onLogPouch: () => Promise<void>;
}) {
  const snapshot = computeSnapshot(input);
  const over = snapshot.left < 0;

  return (
    <main className="today">
      <p className={over ? "left over" : "left"}>
        <span className="count">{snapshot.left}</span> left today
        {over && ` (${-snapshot.left} over the Daily Limit)`}
      </p>
      <button className="log-pouch" onClick={() => void onLogPouch()}>
        +1
      </button>
      <dl className="plan-facts">
        <dt>Used</dt>
        <dd>{snapshot.usedToday}</dd>
        <dt>Daily Limit</dt>
        <dd>{snapshot.dailyLimit}</dd>
        <dt>Next Step</dt>
        <dd>
          {snapshot.nextStepDay === null ? "None: you're at 0" : formatDay(snapshot.nextStepDay)}
        </dd>
        <dt>Quit Date</dt>
        <dd>{formatDay(snapshot.quitDate)}</dd>
      </dl>
    </main>
  );
}
