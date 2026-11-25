import { useState, type FormEvent } from "react";
import {
  computeSnapshot,
  paceInterval,
  parseBaseline,
  previewAdjustment,
  previewNewPlan,
  type AdjustmentProposal,
  type Pace,
  type PlanChoice,
  type SnapshotInput,
} from "../core";
import { formatDay, formatNextStep, formatPace, PACES, paceName } from "./format";
import { PlanChoiceFields } from "./PlanChoiceFields";

type Props = {
  input: SnapshotInput;
  onAdjust: (proposal: AdjustmentProposal) => Promise<void>;
  onStartNewPlan: (choice: PlanChoice) => Promise<void>;
  onBack: () => void;
};

/** What the screen shows below the Plan's facts. */
type View =
  | { kind: "actions" }
  | { kind: "confirmAdjustment"; proposal: AdjustmentProposal }
  | { kind: "newPlanForm" }
  | { kind: "confirmNewPlan"; choice: PlanChoice };

export function PlanScreen({ input, onAdjust, onStartNewPlan, onBack }: Props) {
  const [chosenView, setView] = useState<View>({ kind: "actions" });
  const snapshot = computeSnapshot(input);
  // An adjustment can stop being available while it awaits confirmation, e.g.
  // after a Day rollover; fall back to the actions then.
  const view: View =
    chosenView.kind === "confirmAdjustment" &&
    previewAdjustment(input, chosenView.proposal) === null
      ? { kind: "actions" }
      : chosenView;
  // The New Plan form keeps what was typed while the user reviews it.
  const [baselineText, setBaselineText] = useState("");
  const [newPace, setNewPace] = useState<Pace>(snapshot.pace);

  const showActions = () => setView({ kind: "actions" });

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

      {view.kind === "actions" && <Actions input={input} onChoose={setView} pace={snapshot.pace} />}
      {view.kind === "confirmAdjustment" && (
        <ConfirmAdjustment
          input={input}
          proposal={view.proposal}
          onCancel={showActions}
          onConfirm={async () => {
            await onAdjust(view.proposal);
            showActions();
          }}
        />
      )}
      {view.kind === "newPlanForm" && (
        <NewPlanForm
          input={input}
          baselineText={baselineText}
          onBaselineText={setBaselineText}
          pace={newPace}
          onPace={setNewPace}
          onCancel={showActions}
          onReview={(choice) => setView({ kind: "confirmNewPlan", choice })}
        />
      )}
      {view.kind === "confirmNewPlan" && (
        <ConfirmNewPlan
          input={input}
          choice={view.choice}
          onCancel={() => setView({ kind: "newPlanForm" })}
          onConfirm={async () => {
            await onStartNewPlan(view.choice);
            setBaselineText("");
            showActions();
          }}
        />
      )}
    </main>
  );
}

function Actions({
  input,
  pace,
  onChoose,
}: {
  input: SnapshotInput;
  pace: Pace;
  onChoose: (view: View) => void;
}) {
  const repeatStep: AdjustmentProposal = { kind: "repeatStep" };
  const canRepeatStep = previewAdjustment(input, repeatStep) !== null;
  const otherPaces = PACES.filter(
    (option) => previewAdjustment(input, { kind: "changePace", pace: option }) !== null,
  );
  const confirm = (proposal: AdjustmentProposal) =>
    onChoose({ kind: "confirmAdjustment", proposal });

  return (
    <>
      <section className="plan-action">
        <h2>Repeat Step</h2>
        <p>
          Hold your Daily Limit for {paceInterval[pace]} more Days, pushing every remaining Step
          back.
        </p>
        <button disabled={!canRepeatStep} onClick={() => confirm(repeatStep)}>
          Repeat Step
        </button>
        {!canRepeatStep && <p className="note">Not available: your Daily Limit is 0.</p>}
      </section>

      <section className="plan-action">
        <h2>Change Pace</h2>
        <p>Today's Daily Limit stays the same; the next Step comes one new interval later.</p>
        {otherPaces.map((option) => (
          <button key={option} onClick={() => confirm({ kind: "changePace", pace: option })}>
            {formatPace(option)}
          </button>
        ))}
      </section>

      <section className="plan-action">
        <h2>New Plan</h2>
        <p>
          Start a fresh Plan today from a new Baseline and Pace, replacing this one. Your Logs and
          history are kept.
        </p>
        <button onClick={() => onChoose({ kind: "newPlanForm" })}>Start a New Plan</button>
      </section>
    </>
  );
}

function ConfirmAdjustment({
  input,
  proposal,
  onCancel,
  onConfirm,
}: {
  input: SnapshotInput;
  proposal: AdjustmentProposal;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const snapshot = computeSnapshot(input);
  const preview = previewAdjustment(input, proposal);
  if (preview === null) return null;

  return (
    <section className="plan-action confirm" aria-live="polite">
      <h2>
        {proposal.kind === "repeatStep"
          ? "Repeat Step?"
          : `Change Pace to ${paceName(proposal.pace)}?`}
      </h2>
      <dl className="plan-facts">
        <dt>Next Step</dt>
        <dd>{formatNextStep(preview.nextStepDay)}</dd>
        <dt>New Quit Date</dt>
        <dd>{formatDay(preview.quitDate)}</dd>
        <dt>Was</dt>
        <dd>{formatDay(snapshot.quitDate)}</dd>
      </dl>
      <ConfirmButtons onCancel={onCancel} onConfirm={onConfirm} />
    </section>
  );
}

function NewPlanForm({
  input,
  baselineText,
  onBaselineText,
  pace,
  onPace,
  onCancel,
  onReview,
}: {
  input: SnapshotInput;
  baselineText: string;
  onBaselineText: (text: string) => void;
  pace: Pace;
  onPace: (pace: Pace) => void;
  onCancel: () => void;
  onReview: (choice: PlanChoice) => void;
}) {
  const baseline = parseBaseline(baselineText);
  const preview = baseline === null ? null : previewNewPlan(input, { baseline, pace });

  function review(event: FormEvent) {
    event.preventDefault();
    if (baseline !== null) onReview({ baseline, pace });
  }

  return (
    <section className="plan-action">
      <h2>New Plan</h2>
      <form className="new-plan" onSubmit={review}>
        <PlanChoiceFields
          baselineText={baselineText}
          onBaselineText={onBaselineText}
          baselineValid={baseline !== null}
          pace={pace}
          onPace={onPace}
          quitDate={preview?.quitDate ?? null}
        />
        <div className="confirm-buttons">
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={baseline === null}>
            Review
          </button>
        </div>
      </form>
    </section>
  );
}

function ConfirmNewPlan({
  input,
  choice,
  onCancel,
  onConfirm,
}: {
  input: SnapshotInput;
  choice: PlanChoice;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const preview = previewNewPlan(input, choice);

  return (
    <section className="plan-action confirm" aria-live="polite">
      <h2>Start a New Plan?</h2>
      <dl className="plan-facts">
        <dt>Starts</dt>
        <dd>Today, {formatDay(preview.today)}</dd>
        <dt>Baseline</dt>
        <dd>{choice.baseline}</dd>
        <dt>Pace</dt>
        <dd>{formatPace(choice.pace)}</dd>
        <dt>Next Step</dt>
        <dd>{formatNextStep(preview.nextStepDay)}</dd>
        <dt>Quit Date</dt>
        <dd>{formatDay(preview.quitDate)}</dd>
      </dl>
      <p className="note">
        This replaces your current Plan from today. Your Logs and past Days are kept, and each past
        Day is still judged against the Plan it was on.
      </p>
      <ConfirmButtons onCancel={onCancel} onConfirm={onConfirm} />
    </section>
  );
}

function ConfirmButtons({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  return (
    <div className="confirm-buttons">
      <button onClick={onCancel}>Cancel</button>
      <button className="primary" onClick={() => void onConfirm()}>
        Confirm
      </button>
    </div>
  );
}
