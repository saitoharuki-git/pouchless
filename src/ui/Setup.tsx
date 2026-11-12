import { useState, type FormEvent } from "react";
import { computeSnapshot, dayOf, paceInterval, parseBaseline, type DayStart, type Pace } from "../core";
import { formatDay } from "./format";

const PACES: { pace: Pace; label: string }[] = [
  { pace: "gentle", label: "Gentle" },
  { pace: "steady", label: "Steady" },
  { pace: "fast", label: "Fast" },
];

type Props = {
  dayStart: DayStart;
  timeZone: string;
  now: Date;
  onStart: (choice: { baseline: number; pace: Pace }) => Promise<void>;
};

export function Setup({ dayStart, timeZone, now, onStart }: Props) {
  const [baselineText, setBaselineText] = useState("");
  const [pace, setPace] = useState<Pace>("steady");

  const baseline = parseBaseline(baselineText);
  const showError = baselineText !== "" && baseline === null;

  const preview =
    baseline === null
      ? null
      : computeSnapshot({
          plans: [{ baseline, pace, startDay: dayOf(now, dayStart, timeZone) }],
          logTimestamps: [],
          dayStart,
          timeZone,
          now,
        });

  function start(event: FormEvent) {
    event.preventDefault();
    if (baseline !== null) void onStart({ baseline, pace });
  }

  return (
    <main className="setup">
      <h1>Set up your Plan</h1>
      <form onSubmit={start}>
        <label className="field">
          <span>Baseline: how many Pouches do you use on a usual Day?</span>
          <input
            inputMode="numeric"
            pattern="[0-9]*"
            autoFocus
            value={baselineText}
            onChange={(event) => setBaselineText(event.target.value)}
            aria-invalid={showError}
          />
        </label>
        {showError && <p className="error">Enter a whole number from 1 to 999.</p>}

        <fieldset className="field">
          <legend>Pace: how often your Daily Limit drops by 1</legend>
          {PACES.map((option) => (
            <label key={option.pace} className="pace">
              <input
                type="radio"
                name="pace"
                checked={pace === option.pace}
                onChange={() => setPace(option.pace)}
              />
              <strong>{option.label}</strong> every {paceInterval[option.pace]} Days
            </label>
          ))}
        </fieldset>

        <p className="quit-preview">
          Quit Date: {preview === null ? "enter your Baseline" : formatDay(preview.quitDate)}
        </p>

        <button type="submit" className="start" disabled={baseline === null}>
          Start
        </button>
      </form>
    </main>
  );
}
