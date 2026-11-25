# 07: New Plan

**What to build:** When I've slipped back, I can choose to start a New Plan from a newly entered Baseline and Pace, starting today. It is never started automatically. My earlier Logs and history are kept, and past Days are still judged against the Plan that was in effect on them.

**Blocked by:** 04, 06

**Status:** resolved

- [x] A New Plan action asks for a Baseline and Pace (with Quit Date preview) and needs confirmation
- [x] The New Plan is appended to the Plan history; no Logs are deleted
- [x] History still shows earlier Days with their old Daily Limits
- [x] Core tests: after a New Plan, today uses the new Baseline; Days before it are judged against the old Plan (including any old adjustments); the Streak across the switch follows the per-Day rule

## Comments

Done in the commit that closes this ticket.

- Core: new entry points `startNewPlan(plans, choice, clock)`, which appends a Plan starting on the Day of `clock.now`, and `previewNewPlan(input, choice)`, the snapshot that would give (used for the Quit Date preview). Neither touches Logs. Judging each Day against the Plan in effect on it was already in place from ticket 04, so the per-Day tests passed as soon as `startNewPlan` existed.
- UI: the Plan screen has a New Plan section. "Start a New Plan" opens the Baseline and Pace fields with a live Quit Date preview. The Pace starts at the current one. Review shows a confirmation (start Day, Baseline, Pace, Next Step, Quit Date, and a note that Logs and past Days are kept). Confirm adds the Plan with `addPlan`. Cancel on the confirmation goes back to the form and keeps what was typed. The fields are now a shared `PlanChoiceFields` component, also used by Setup.
- Tests: `src/core/new-plan.test.ts` covers: appending, with the old Plan kept; the start Day at 03:59:59 against 04:00; today using the new Baseline and Pace; Pouches logged earlier on the switch Day counting toward it; Days before the switch judged against the old Plan, including its Repeat Step; a Slip on the Day before the switch ending the Streak; the Streak carried across the switch; the New Plan's first Day going over; two Plans started on the same Day (the newest wins); and the preview matching the snapshot after starting the Plan.
- History item: ticket 05 landed on `v1-planning` while this was being built and is merged into this branch. `new-plan.test.ts` checks the snapshot's `history` after a New Plan: today at the new Baseline, earlier Days at the old Plan's Daily Limits, with their Slips kept. Also checked by hand (below).
- Checked by hand in the T3 preview browser (incognito) on 2026-11-25, with a Baseline 3 Steady Plan seeded from 2026-11-12, a Repeat Step on 11-15, and 3 Pouches on 11-20:
  - The New Plan form previewed a Quit Date of Sat, Nov 28 for Baseline 1, Fast. The confirmation showed the same. Cancel went back to the form with the input kept.
  - Confirm updated the Plan screen. After a reload, IndexedDB held both Plans (the old one with its Repeat Step) and all 3 Logs.
  - Today showed a Streak of 14 (11-20 is judged against the old limit of 3) and 1 left. One +1 gave 0 left with the Streak still 14; a second gave −1 left and a Streak of 0.
  - Setup still works with the shared fields and rejects a Baseline of 0.
  - After the merge with ticket 05: seeded a Baseline 3 Steady Plan from 2026-11-12 with 3 Pouches on 11-19, then started a New Plan at Baseline 5 from the Plan screen. History showed today as 0 / 5, 11-19 to 11-24 as x / 2 (11-19 as 3 / 2, Slip), and 11-12 to 11-18 as 0 / 3.
- Checked only by reading the code: the Plan screen falling back to its actions if a pending Repeat Step or Pace change stops being available, e.g. after a Day rollover.
