# 10: Can purchases and spending

**What to build:** On Today there's a "Bought a can" button. Tapping it records that I bought a new can of Pouches today, at the current Can Price. The app shows how much I've spent on Pouches in total and this month, and how many cans that is. The Can Price defaults to €4.90 and can be changed in Settings; a change affects only cans bought after it. A can tapped by mistake can be deleted. Spending starts from zero: no earlier purchases are assumed.

**Blocked by:** 09

**Status:** ready-for-agent

- [ ] Today has a "Bought a can" button that records a Purchase (id, timestamp, price in euro cents) at now
- [ ] Today shows total spent and number of cans, plus spent this month (calendar month of the Purchase's Day, using the day-start time)
- [ ] A list of Purchases (newest first, Day and price) lets me delete one after confirmation; the totals update immediately
- [ ] Settings lets me set the Can Price, stored on the device, default €4.90; invalid prices (not a positive amount with at most 2 decimals) are rejected
- [ ] Changing the Can Price does not change earlier Purchases
- [ ] Purchases are stored in IndexedDB (schema version bump with an upgrade that keeps existing data)
- [ ] Backup: export includes Purchases and the Can Price under a new format version; import accepts both the new version and the previous one (treated as no Purchases, default Can Price); the parser rejects a Purchase with a future timestamp, a duplicate id, or a non-positive or non-integer price
- [ ] GLOSSARY.md gains **Can** (a container of Pouches the user buys), **Purchase** (the record that one Can was bought at a moment and price) and **Can Price**; the spec's Logs/Backup format lines mention Purchases
- [ ] Core tests: totals and count over several Purchases; this-month total across a month boundary that falls before the day-start time (e.g. a Purchase at 1am on the 1st counts toward the previous month); a price change applies only to later Purchases; deleting a Purchase updates totals; backup round-trip with Purchases; old-version backup still imports

## Comments

User request (2026-12-02): "one can of snus is 4.9eur. today i bought a new one so we start from the start. make one more feature where i can tap a button which means that i bought a new can. add a tracker for how much i spent on pouches." Defaults chosen by the orchestrator: price stored per Purchase, editable Can Price in Settings, delete for mis-taps, totals overall and this month. Amounts are shown in euro (e.g. "€9.80").
