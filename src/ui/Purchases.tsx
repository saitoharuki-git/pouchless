import { useState } from "react";
import type { Spending } from "../core";
import { formatDay, formatEuro } from "./format";

type Props = {
  spending: Spending;
  onDeletePurchase: (id: string) => Promise<void>;
  onBack: () => void;
};

/** Every Purchase, newest first, so one tapped by mistake can be deleted. */
export function Purchases({ spending, onDeletePurchase, onBack }: Props) {
  const [deleting, setDeleting] = useState<string | null>(null);

  async function deletePurchase(id: string) {
    await onDeletePurchase(id);
    setDeleting(null);
  }

  return (
    <main className="screen">
      <button className="back" onClick={onBack}>
        ‹ Today
      </button>
      <h1>Purchases</h1>
      <p className="day-summary">
        {formatEuro(spending.total)} on {spending.cans} {spending.cans === 1 ? "Can" : "Cans"}
      </p>
      {spending.purchases.length === 0 ? (
        <p className="note">No Cans bought yet.</p>
      ) : (
        <ul className="logs">
          {spending.purchases.map((purchase) => (
            <li key={purchase.id}>
              <span>
                {formatDay(purchase.day)}, {formatEuro(purchase.price)}
              </span>
              {deleting === purchase.id ? (
                <span className="log-actions">
                  <button onClick={() => setDeleting(null)}>Keep</button>
                  <button className="danger" onClick={() => void deletePurchase(purchase.id)}>
                    Delete Purchase
                  </button>
                </span>
              ) : (
                <button onClick={() => setDeleting(purchase.id)}>Delete</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
