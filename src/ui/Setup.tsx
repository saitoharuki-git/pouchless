import { useState, type FormEvent, type ReactNode } from "react";
import {
  computeSnapshot,
  parseBaseline,
  startPlan,
  type Clock,
  type Pace,
  type PlanChoice,
} from "../core";
import { PlanChoiceFields } from "./PlanChoiceFields";

type Props = {
  /** When the screen was last rendered; the preview's Plan starts on its Day. */
  clock: Clock;
  onStart: (choice: PlanChoice) => Promise<void>;
  /** Sign-in and sync status; null when sync is off. */
  syncSection: ReactNode;
};

export function Setup({ clock, onStart, syncSection }: Props) {
  const [baselineText, setBaselineText] = useState("");
  const [pace, setPace] = useState<Pace>("steady");
  const [showSync, setShowSync] = useState(false);

  const baseline = parseBaseline(baselineText);

  const preview =
    baseline === null
      ? null
      : computeSnapshot({
          plans: [startPlan({ baseline, pace }, clock)],
          logTimestamps: [],
          ...clock,
        });

  function start(event: FormEvent) {
    event.preventDefault();
    if (baseline !== null) void onStart({ baseline, pace });
  }

  return (
    <main className="setup">
      <h1>Set up your Plan</h1>
      <form onSubmit={start}>
        <PlanChoiceFields
          baselineText={baselineText}
          onBaselineText={setBaselineText}
          baselineValid={baseline !== null}
          pace={pace}
          onPace={setPace}
          quitDate={preview?.quitDate ?? null}
        />

        <button type="submit" className="start" disabled={baseline === null}>
          Start
        </button>
      </form>

      {syncSection &&
        (showSync ? (
          syncSection
        ) : (
          <button className="open-plan" onClick={() => setShowSync(true)}>
            Already use Pouchless? Sign in
          </button>
        ))}
    </main>
  );
}
