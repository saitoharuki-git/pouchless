import { useState } from "react";
import {
  computeSnapshot,
  paceInterval,
  previewAdjustment,
  type AdjustmentProposal,
  type SnapshotInput,
} from "../core";
import { formatDay, formatNextStep, formatPace, PACES, paceName } from "./format";

type Props = {
  input: SnapshotInput;
  onAdjust: (proposal: AdjustmentProposal) => Promise<void>;
  onBack: () => void;
};

export function PlanScreen({ input, onAdjust, onBack }: Props) {
  const [pending, setPending] = useState<AdjustmentProposal | null>(null);
  const snapshot = computeSnapshot(input);
  const repeatStep: AdjustmentProposal = { kind: "repeatStep" };
  const canRepeatStep = previewAdjustment(input, repeatStep) !== null;
  const otherPaces = PACES.filter(
    (option) => previewAdjustment(input, { kind: "changePace", pace: option }) !== null,
  );
  const preview = pending === null ? null : previewAdjustment(input, pending);

  async function confirm() {
    if (pending === null) return;
    await onAdjust(pending);
    setPending(null);
  }

  return (
    <main className="plan">
      <button className="back" onClick={onBack}>
        ‹ Today
      </button>
      <h1>Your Plan</h1>
      <dl className="plan-facts">
        <dt>Daily Limit</dt>
        <dd>{snapshot.dailyLimit}</dd>
        <dt>Pace</dt>
        <dd>{formatPace(snapshot.pace)}</dd>
        <dt>Next Step</dt>
        <dd>{formatNextStep(snapshot.nextStepDay)}</dd>
        <dt>Quit Date</dt>
        <dd>{formatDay(snapshot.quitDate)}</dd>
      </dl>

      {pending === null || preview === null ? (
        <>
          <section className="plan-action">
            <h2>Repeat Step</h2>
            <p>
              Hold your Daily Limit for {paceInterval[snapshot.pace]} more Days, pushing every
              remaining Step back.
            </p>
            <button disabled={!canRepeatStep} onClick={() => setPending(repeatStep)}>
              Repeat Step
            </button>
            {!canRepeatStep && <p className="note">Not available: your Daily Limit is 0.</p>}
          </section>

          <section className="plan-action">
            <h2>Change Pace</h2>
            <p>Today's Daily Limit stays the same; the next Step comes one new interval later.</p>
            {otherPaces.map((option) => (
              <button key={option} onClick={() => setPending({ kind: "changePace", pace: option })}>
                {formatPace(option)}
              </button>
            ))}
          </section>
        </>
      ) : (
        <section className="plan-action confirm" aria-live="polite">
          <h2>
            {pending.kind === "repeatStep"
              ? "Repeat Step?"
              : `Change Pace to ${paceName(pending.pace)}?`}
          </h2>
          <dl className="plan-facts">
            <dt>Next Step</dt>
            <dd>{formatNextStep(preview.nextStepDay)}</dd>
            <dt>New Quit Date</dt>
            <dd>{formatDay(preview.quitDate)}</dd>
            <dt>Was</dt>
            <dd>{formatDay(snapshot.quitDate)}</dd>
          </dl>
          <div className="confirm-buttons">
            <button onClick={() => setPending(null)}>Cancel</button>
            <button className="primary" onClick={() => void confirm()}>
              Confirm
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
