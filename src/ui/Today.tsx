import { computeSnapshot, type SnapshotInput, type Spending } from "../core";
import { formatDay, formatEuro, formatNextStep } from "./format";

export function Today({
  input,
  spending,
  onLogPouch,
  onBuyCan,
  onOpenPurchases,
  onOpenPlan,
  onOpenHistory,
  onOpenSettings,
}: {
  input: SnapshotInput;
  spending: Spending;
  onLogPouch: () => Promise<void>;
  onBuyCan: () => Promise<void>;
  onOpenPurchases: () => void;
  onOpenPlan: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
}) {
  const snapshot = computeSnapshot(input);
  const over = snapshot.left < 0;

  return (
    <main className="today">
      <p className="streak">
        <span className="streak-count">{snapshot.streak}</span> Day Streak
      </p>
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
        <dd>{formatNextStep(snapshot.nextStepDay)}</dd>
        <dt>Quit Date</dt>
        <dd>{formatDay(snapshot.quitDate)}</dd>
      </dl>
      <section className="spending" aria-label="Spending on Pouches">
        <dl className="plan-facts">
          <dt>Spent</dt>
          <dd>
            {formatEuro(spending.total)} on {spending.cans} {spending.cans === 1 ? "Can" : "Cans"}
          </dd>
          <dt>This month</dt>
          <dd>{formatEuro(spending.thisMonth)}</dd>
        </dl>
        <div className="screen-links">
          <button className="open-plan" onClick={() => void onBuyCan()}>
            Bought a can
          </button>
          <button className="open-plan" onClick={onOpenPurchases}>
            Purchases
          </button>
        </div>
      </section>
      <nav className="screen-links">
        <button className="open-plan" onClick={onOpenHistory}>
          History
        </button>
        <button className="open-plan" onClick={onOpenPlan}>
          Plan
        </button>
        <button className="open-plan" onClick={onOpenSettings}>
          Settings
        </button>
      </nav>
    </main>
  );
}
