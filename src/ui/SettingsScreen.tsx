import { useState, type ChangeEvent, type ReactNode } from "react";
import {
  parseCanPrice,
  parseTimeOfDay,
  type AppData,
  type BackupResult,
  type DayStart,
} from "../core";
import { formatEuro, formatPriceInput, formatTimeInput } from "./format";

type Props = {
  dayStart: DayStart;
  onChangeDayStart: (dayStart: DayStart) => Promise<void>;
  /** The Can Price in effect, in euro cents. */
  canPrice: number;
  onChangeCanPrice: (canPrice: number) => Promise<void>;
  /** The backup file to save: its name and text. */
  onExport: () => { fileName: string; text: string };
  /** Reads a chosen backup file's text with the core's backup parser. */
  onReadBackup: (text: string) => BackupResult;
  /** Replaces everything in the app with an imported backup. */
  onImport: (data: AppData) => Promise<void>;
  /** Sign-in and sync status; null when sync is off. */
  syncSection: ReactNode;
  onBack: () => void;
};

/** Where an import has got to. */
type Import =
  | { step: "idle" }
  | { step: "rejected"; fileName: string; errors: string[] }
  | { step: "confirm"; fileName: string; data: AppData }
  | { step: "failed"; message: string };

export function SettingsScreen({
  dayStart,
  onChangeDayStart,
  canPrice,
  onChangeCanPrice,
  onExport,
  onReadBackup,
  onImport,
  syncSection,
  onBack,
}: Props) {
  // What the input shows; it may be blank or half-typed while the user edits.
  const [text, setText] = useState(() => formatTimeInput(dayStart));
  const [importing, setImporting] = useState<Import>({ step: "idle" });
  const [priceText, setPriceText] = useState(() => formatPriceInput(canPrice));
  const [priceError, setPriceError] = useState(false);

  function change(next: string) {
    setText(next);
    const parsed = parseTimeOfDay(next);
    if (parsed !== null) void onChangeDayStart(parsed);
  }

  /** Saves the typed Can Price once the user leaves the field, so a half-typed one isn't saved. */
  function savePrice() {
    const parsed = parseCanPrice(priceText);
    setPriceError(parsed === null);
    if (parsed !== null && parsed !== canPrice) void onChangeCanPrice(parsed);
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Clear the input so choosing the same file again still fires a change.
    input.value = "";
    if (file === undefined) return;
    const result = onReadBackup(await file.text());
    setImporting(
      result.ok
        ? { step: "confirm", fileName: file.name, data: result.data }
        : { step: "rejected", fileName: file.name, errors: result.errors },
    );
  }

  async function confirmImport(data: AppData) {
    try {
      await onImport(data);
    } catch {
      setImporting({
        step: "failed",
        message: "The backup couldn't be saved, so nothing was changed. Try again.",
      });
    }
  }

  return (
    <main className="screen">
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

      <label className="field">
        <span>Can Price (€)</span>
        <input
          type="text"
          inputMode="decimal"
          value={priceText}
          aria-invalid={priceError}
          enterKeyHint="done"
          onChange={(event) => setPriceText(event.target.value)}
          onBlur={savePrice}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </label>
      {priceError && (
        <p className="error" role="alert">
          Enter a price above 0 with at most 2 decimals, e.g. 4.90. The Can Price is still{" "}
          {formatEuro(canPrice)}.
        </p>
      )}
      <p className="note">
        What a Can of Pouches costs. A change applies only to Cans bought after it.
      </p>

      {syncSection}

      <section className="plan-action">
        <h2>Backup</h2>
        <p className="note">
          Save all your Logs, Plans, Purchases and settings as a file, and import it again on a new
          phone or after losing data.
        </p>
        <button onClick={() => void saveBackup(onExport())}>Export backup</button>
        <label className="file-button">
          Import backup…
          <input type="file" accept=".json,application/json" onChange={chooseFile} />
        </label>
        {importing.step === "rejected" && (
          <div className="import-errors" role="alert">
            <p className="error">{importing.fileName} can't be imported, so nothing was changed:</p>
            <ul>
              {importing.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        )}
        {importing.step === "failed" && (
          <p className="error" role="alert">
            {importing.message}
          </p>
        )}
      </section>

      {importing.step === "confirm" && (
        <section className="plan-action confirm" aria-live="polite">
          <h2>Replace everything?</h2>
          <dl className="plan-facts">
            <dt>File</dt>
            <dd>{importing.fileName}</dd>
            <dt>Logs</dt>
            <dd>{importing.data.logs.length}</dd>
            <dt>Plans</dt>
            <dd>{importing.data.plans.length}</dd>
            <dt>Purchases</dt>
            <dd>{importing.data.purchases.length}</dd>
          </dl>
          <p className="note">
            Every Log, Plan, Purchase and setting now in the app is replaced by this backup. This
            can't be undone, so export a backup first if you might want them back.
          </p>
          <div className="confirm-buttons">
            <button onClick={() => setImporting({ step: "idle" })}>Cancel</button>
            <button className="primary" onClick={() => void confirmImport(importing.data)}>
              Replace
            </button>
          </div>
        </section>
      )}
    </main>
  );
}

/**
 * Offers the backup through the share sheet where the browser can share files
 * (iOS), and downloads it otherwise.
 */
async function saveBackup({ fileName, text }: { fileName: string; text: string }) {
  const file = new File([text], fileName, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      // The user closed the share sheet: nothing to do.
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // Safari may still be reading the file just after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
