import { useState } from "react";
import { parseDayStart, type DayStart } from "../core";
import { formatTimeInput } from "./format";

type Props = {
  dayStart: DayStart;
  onChangeDayStart: (dayStart: DayStart) => Promise<void>;
  onBack: () => void;
};

export function SettingsScreen({ dayStart, onChangeDayStart, onBack }: Props) {
  // What the input shows; it may be blank or half-typed while the user edits.
  const [text, setText] = useState(() => formatTimeInput(dayStart));

  function change(next: string) {
    setText(next);
    const parsed = parseDayStart(next);
    if (parsed !== null) void onChangeDayStart(parsed);
  }

  return (
    <main className="settings">
      <button className="back" onClick={onBack}>
        ‹ Today
      </button>
      <h1>Settings</h1>
      <label className="field">
        <span>Day starts at</span>
        <input type="time" required value={text} onChange={(event) => change(event.target.value)} />
      </label>
      <p className="note">
        A Pouch used before this time counts toward the previous Day. Changing it moves every Log,
        past and present, onto the new Days.
      </p>
    </main>
  );
}
