# 10: Can purchases and spending

**What to build:** On Today there's a "Bought a can" button. Tapping it records that I bought a new can of Pouches today, at the current Can Price. The app shows how much I've spent on Pouches in total and this month, and how many cans that is. The Can Price defaults to €4.90 and can be changed in Settings; a change affects only cans bought after it. A can tapped by mistake can be deleted. Spending starts from zero: no earlier purchases are assumed.

**Blocked by:** 09

**Status:** resolved

- [x] Today has a "Bought a can" button that records a Purchase (id, timestamp, price in euro cents) at now
- [x] Today shows total spent and number of cans, plus spent this month (calendar month of the Purchase's Day, using the day-start time)
- [x] A list of Purchases (newest first, Day and price) lets me delete one after confirmation; the totals update immediately
- [x] Settings lets me set the Can Price, stored on the device, default €4.90; invalid prices (not a positive amount with at most 2 decimals) are rejected
- [x] Changing the Can Price does not change earlier Purchases
- [x] Purchases are stored in IndexedDB (schema version bump with an upgrade that keeps existing data)
- [x] Backup: export includes Purchases and the Can Price under a new format version; import accepts both the new version and the previous one (treated as no Purchases, default Can Price); the parser rejects a Purchase with a future timestamp, a duplicate id, or a non-positive or non-integer price
- [x] GLOSSARY.md gains **Can** (a container of Pouches the user buys), **Purchase** (the record that one Can was bought at a moment and price) and **Can Price**; the spec's Logs/Backup format lines mention Purchases
- [x] Core tests: totals and count over several Purchases; this-month total across a month boundary that falls before the day-start time (e.g. a Purchase at 1am on the 1st counts toward the previous month); a price change applies only to later Purchases; deleting a Purchase updates totals; backup round-trip with Purchases; old-version backup still imports

## Comments

User request (2026-12-02): "one can of snus is 4.9eur. today i bought a new one so we start from the start. make one more feature where i can tap a button which means that i bought a new can. add a tracker for how much i spent on pouches." Defaults chosen by the orchestrator: price stored per Purchase, editable Can Price in Settings, delete for mis-taps, totals overall and this month. Amounts are shown in euro (e.g. "€9.80").

Closed (2026-12-02), on branch `ticket-10`, in one commit.

- The Can Price is in euro cents; `parseCanPrice` accepts "4.90", "4.9", "5" and "4,90", and also rejects prices above €9,999.99 so a typo can't store an absurd amount. A backup Purchase price must be in the same range.
- The Can Price is saved when the field loses focus (or on Enter), not on every keystroke, so a half-typed price is never saved. An invalid one shows an error and keeps the old price.
- The Purchases list is its own screen, opened from the "Purchases" button next to "Bought a can" on Today; deleting uses the same Keep / Delete Purchase confirmation as Logs.
- Backup format version is now 2 (Purchases plus `settings.canPrice`); version 1 still imports. Database version is 4 with a new `purchases` store; `docs/agents/hand-checks.md`'s seed snippet is updated to match.
- Checked by hand on port 5187 (incognito): seeded a version 3 database with a Plan and a Log, opened the app and the Plan survived the upgrade; tapped "Bought a can" twice (€9.80 on 2 Cans), reloaded, totals survived; deleted one after confirming (€4.90 on 1 Can); "0" as Can Price was rejected; set 5,50, bought again (list shows €5.50 and the earlier €4.90); exported (version 2 file with both Purchases and canPrice 550); bought a third Can, imported the export: back to €10.40 on 2 Cans and Can Price 5.50 after reload; imported a version 1 copy of that file (no purchases, no canPrice): €0.00 on 0 Cans, and the next Can cost the default €4.90.
- Checked only by reading the code: the this-month total rolling over at the day-start time on the 1st in the UI (covered by core tests, not by shifting the clock in the browser).
