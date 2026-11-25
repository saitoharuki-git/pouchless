import { useState, type FormEvent } from "react";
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
};

export function Setup({ clock, onStart }: Props) {
  const [baselineText, setBaselineText] = useState("");
  const [pace, setPace] = useState<Pace>("steady");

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
    </main>
  );
}
