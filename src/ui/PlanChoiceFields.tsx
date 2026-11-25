import { paceInterval, type Day, type Pace } from "../core";
import { formatDay, PACES, paceName } from "./format";

type Props = {
  baselineText: string;
  onBaselineText: (text: string) => void;
  /** Whether `baselineText` is a valid Baseline, from the core's `parseBaseline`. */
  baselineValid: boolean;
  pace: Pace;
  onPace: (pace: Pace) => void;
  /** The Quit Date the choice would give, or null until the Baseline is valid. */
  quitDate: Day | null;
};

/** The Baseline and Pace fields, with a Quit Date preview, for setup and a New Plan. */
export function PlanChoiceFields(props: Props) {
  const { baselineText, onBaselineText, baselineValid, pace, onPace, quitDate } = props;
  const showError = baselineText !== "" && !baselineValid;

  return (
    <>
      <label className="field">
        <span>Baseline: how many Pouches do you use on a usual Day?</span>
        <input
          inputMode="numeric"
          pattern="[0-9]*"
          autoFocus
          value={baselineText}
          onChange={(event) => onBaselineText(event.target.value)}
          aria-invalid={showError}
        />
      </label>
      {showError && <p className="error">Enter a whole number from 1 to 999.</p>}

      <fieldset className="field">
        <legend>Pace: how often your Daily Limit drops by 1</legend>
        {PACES.map((option) => (
          <label key={option} className="pace">
            <input
              type="radio"
              name="pace"
              checked={pace === option}
              onChange={() => onPace(option)}
            />
            <strong>{paceName(option)}</strong> every {paceInterval[option]} Days
          </label>
        ))}
      </fieldset>

      <p className="quit-preview">
        Quit Date: {quitDate === null ? "enter your Baseline" : formatDay(quitDate)}
      </p>
    </>
  );
}
