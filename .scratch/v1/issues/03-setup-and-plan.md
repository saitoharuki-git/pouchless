# 03: Setup and the Plan

**What to build:** On first launch I go through setup: enter my Baseline (a whole number of at least 1), pick a Pace (Gentle, Steady or Fast, with Steady preselected), and see the projected Quit Date update as I choose. The Plan starts on the Day I finish setup. The Today screen then shows today's Daily Limit, Pouches left (negative when over), the Day of the next Step and the Quit Date. See spec: Step rule, Quit Date; ADR-0001.

**Blocked by:** 01

**Status:** resolved

- [x] Setup appears only when no Plan exists, and stores the Plan
- [x] Baseline below 1 or non-integer is rejected
- [x] The Quit Date preview updates live with the Pace
- [x] Today shows the Daily Limit, used, left (negative when over), next Step Day and Quit Date
- [x] Core tests: limit equals the Baseline on the start Day; the first Step lands one Pace interval after the start for each of Gentle, Steady and Fast; each Step lowers the limit by 1; the limit never goes below 0; the Quit Date is correct before and after Steps and once the limit reaches 0

## Comments

Done in the commit that closes this ticket.

- The core tests in `src/core/plan.test.ts` cover the Plan rules: limit = Baseline on the start Day, the first Step per Pace, −1 per Step, the floor at 0, the Quit Date before/after Steps and at 0, plus a clock reading before the start Day (holds at Baseline). The suite also passed with the host `TZ` set to New York, Auckland, London and UTC, and Day arithmetic was checked across DST changes in New York, London, Lord Howe and Santiago with a throwaway test.
- Checked by hand in the T3 preview browser on 2026-11-12:
  - Setup appears with no Plan, with Steady preselected.
  - 2.5, 0, −3, abc, 1.0 and 1000 are rejected with Start disabled.
  - The Quit Date preview follows the Pace (Baseline 10: Gentle Apr 1, Steady Jan 21, Fast Dec 12).
  - After Start, Today shows the limit, used, left going to −1 at 11 Pouches, the next Step and the Quit Date, and all of it survives a reload.
  - A version 1 database from ticket 01 upgrades with its Log kept.
- Checked only by reading the code:
  - Baseline validation (`parseBaseline` in the core, capped at 999 so Quit Dates stay sane) has no automated test, because the agreed seams are the snapshot function and the backup parser. Ticket 09's parser should reuse it.
- Notes for later tickets:
  - **Ticket 06:** the stored `Plan` has no adjustments list yet and stores `pace` as its Pace. Ticket 06 must add adjustments (reading a missing field as `[]`) and replace the closed-form Step count with a walk through the adjustments.
  - **Ticket 04 (rollover):** the Setup preview uses the `now` from when the app loaded. If setup is left open across the day-start time, the preview can be one Day off from the saved Plan; the rollover work in ticket 04 should fix this.
